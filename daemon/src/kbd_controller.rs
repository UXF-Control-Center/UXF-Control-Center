use std::collections::VecDeque;
use std::fs::{self, File, OpenOptions};
use std::io::Read;
use std::os::fd::AsRawFd;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex, Weak};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use crate::animation::{
    breathing_color, mono_now_ms, rainbow_rgb, smooth_fade_value, KeyboardDaemonSnapshot,
    KeyboardEffect, FADE_DURATION_MS,
};
use crate::state::UserState;

const WORKER_ACTIVE_TICK: Duration = Duration::from_millis(20);
const TRANSIENT_COLOR_MIN_INTERVAL_MS: u64 = 40;
const TRANSIENT_COLOR_WATCHDOG_TIMEOUT_MS: u64 = 2_000;
const SELF_ECHO_TTL_MS: u64 = 1_500;
const SAVE_DEBOUNCE_MS: u64 = 400;
const WAKE_IDLE_THRESHOLD_MS: u64 = 450;

/// Abstracts physical sysfs + UPower + state persistence for deterministic unit testing.
pub trait KeyboardPlatformIo: Send + Sync {
    fn read_brightness_sysfs(&self) -> Result<u8, String>;
    fn write_brightness_synced(&self, value: u8) -> Result<(), String>;
    fn write_brightness_transient(&self, value: u8) -> Result<(), String>;
    fn write_color(&self, r: u8, g: u8, b: u8) -> Result<(), String>;
    fn save_user_state(&self, state: UserState) -> Result<(), String>;
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FadeKind {
    DimOut,
    WakeIn,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct FadeState {
    from: u8,
    to: u8,
    start_mono_ms: u64,
    duration_ms: u32,
    kind: FadeKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct TransientColorState {
    pending_color: (u8, u8, u8),
    last_frame_mono_ms: u64,
}

struct KbdInner {
    brightness_target: u8,
    brightness_effective: u8,
    color: (u8, u8, u8),
    last_written_color: Option<(u8, u8, u8)>,
    last_hw_color_write_mono_ms: Option<u64>,
    transient_color: Option<TransientColorState>,
    needs_static_restore: bool,
    color_write_gen: u64,
    wake_seq: u64,
    effect: KeyboardEffect,
    anim_epoch_ms: u64,
    sleep_timer_enabled: bool,
    sleep_timer_seconds: u32,
    idle_dimmed: bool,
    fade: Option<FadeState>,
    expected_upower_echoes: VecDeque<(u8, u64)>,
    dirty_save: bool,
    last_save_mono_ms: u64,
}

/// Daemon-resident controller owning RGB animations, smooth fade, inactivity sleep timer, and UPower sync.
pub struct KeyboardController {
    io: Arc<dyn KeyboardPlatformIo>,
    io_write_lock: Mutex<()>,
    inner: Mutex<KbdInner>,
    wake_cvar: Condvar,
    stop: Arc<AtomicBool>,
    last_input_mono_ms: Arc<AtomicU64>,
    idle_dimmed_flag: Arc<AtomicBool>,
    state_notify: tokio::sync::watch::Sender<u64>,
    state_seq: AtomicU64,
    worker_handle: Mutex<Option<JoinHandle<()>>>,
    input_handle: Mutex<Option<JoinHandle<()>>>,
}

impl KeyboardController {
    pub fn new(
        io: Arc<dyn KeyboardPlatformIo>,
        initial_state: UserState,
        live_input_monitor: bool,
    ) -> Arc<Self> {
        Self::build(io, initial_state, true, live_input_monitor)
    }

    #[cfg(test)]
    fn new_for_test(io: Arc<dyn KeyboardPlatformIo>, initial_state: UserState) -> Arc<Self> {
        Self::build(io, initial_state, false, false)
    }

    fn build(
        io: Arc<dyn KeyboardPlatformIo>,
        initial_state: UserState,
        start_worker: bool,
        live_input_monitor: bool,
    ) -> Arc<Self> {
        let now = mono_now_ms();
        let initial_effect = if initial_state.rainbow {
            KeyboardEffect::Rainbow
        } else if initial_state.breathing && initial_state.brightness > 0 {
            KeyboardEffect::Breathing
        } else {
            KeyboardEffect::Static
        };

        let (state_notify, _rx) = tokio::sync::watch::channel(0_u64);

        let controller = Arc::new(Self {
            io,
            io_write_lock: Mutex::new(()),
            inner: Mutex::new(KbdInner {
                brightness_target: initial_state.brightness,
                brightness_effective: initial_state.brightness,
                color: (initial_state.r, initial_state.g, initial_state.b),
                last_written_color: None,
                last_hw_color_write_mono_ms: None,
                transient_color: None,
                needs_static_restore: false,
                color_write_gen: 0,
                wake_seq: 0,
                effect: initial_effect,
                anim_epoch_ms: now,
                sleep_timer_enabled: false,
                sleep_timer_seconds: 5,
                idle_dimmed: false,
                fade: None,
                expected_upower_echoes: VecDeque::new(),
                dirty_save: false,
                last_save_mono_ms: now,
            }),
            wake_cvar: Condvar::new(),
            stop: Arc::new(AtomicBool::new(false)),
            last_input_mono_ms: Arc::new(AtomicU64::new(now)),
            idle_dimmed_flag: Arc::new(AtomicBool::new(false)),
            state_notify,
            state_seq: AtomicU64::new(0),
            worker_handle: Mutex::new(None),
            input_handle: Mutex::new(None),
        });

        if start_worker {
            controller.spawn_worker();
        }
        if live_input_monitor {
            controller.spawn_input_monitor();
        }
        controller
    }

    pub fn subscribe(&self) -> tokio::sync::watch::Receiver<u64> {
        self.state_notify.subscribe()
    }

    fn bump_wake_locked(guard: &mut KbdInner) {
        guard.wake_seq = guard.wake_seq.wrapping_add(1);
    }

    fn write_color_serialized(
        &self,
        r: u8,
        g: u8,
        b: u8,
        expected_gen: Option<u64>,
        now_ms: Option<u64>,
    ) -> Result<(), String> {
        let _io_guard = self.io_write_lock.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(write_gen) = expected_gen {
            let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            if guard.color_write_gen != write_gen {
                return Ok(());
            }
        }
        let res = self.io.write_color(r, g, b);
        if let Some(ts) = now_ms {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            guard.last_hw_color_write_mono_ms = Some(ts);
        }
        res
    }

    /// Explicitly stops owned background threads and restores persisted colour if transient was active.
    pub fn shutdown(&self) {
        self.stop.store(true, Ordering::SeqCst);
        {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            Self::bump_wake_locked(&mut guard);
        }
        self.wake_cvar.notify_all();

        let self_tid = thread::current().id();
        if let Ok(mut guard) = self.worker_handle.lock() {
            if let Some(handle) = guard.take() {
                if handle.thread().id() != self_tid {
                    let _ = handle.join();
                }
            }
        }
        if let Ok(mut guard) = self.input_handle.lock() {
            if let Some(handle) = guard.take() {
                if handle.thread().id() != self_tid {
                    let _ = handle.join();
                }
            }
        }

        let restore = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            let had_transient = guard.transient_color.take().is_some();
            let pending_restore = guard.needs_static_restore;
            guard.needs_static_restore = false;
            if guard.effect == KeyboardEffect::Static
                && guard.brightness_effective > 0
                && (had_transient || pending_restore)
                && guard.last_written_color != Some(guard.color)
            {
                guard.last_written_color = Some(guard.color);
                guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
                Some((guard.color, guard.color_write_gen))
            } else {
                None
            }
        };

        if let Some(((r, g, b), write_gen)) = restore {
            let _ = self.write_color_serialized(r, g, b, Some(write_gen), None);
        }
    }

    fn emit_change(&self) {
        let next = self.state_seq.fetch_add(1, Ordering::Relaxed).wrapping_add(1);
        let _ = self.state_notify.send(next);
    }

    fn persist_state_locked(&self, guard: &mut KbdInner, now: u64, force: bool) {
        if !force && now.saturating_sub(guard.last_save_mono_ms) < SAVE_DEBOUNCE_MS {
            guard.dirty_save = true;
            return;
        }
        guard.dirty_save = false;
        guard.last_save_mono_ms = now;
        let st = UserState {
            r: guard.color.0,
            g: guard.color.1,
            b: guard.color.2,
            brightness: guard.brightness_target,
            fan_max: false,
            breathing: guard.effect == KeyboardEffect::Breathing,
            rainbow: guard.effect == KeyboardEffect::Rainbow,
        };
        let _ = self.io.save_user_state(st);
    }

    fn push_self_echo(guard: &mut KbdInner, value: u8, now: u64) {
        while let Some(&(_, ts)) = guard.expected_upower_echoes.front() {
            if now.saturating_sub(ts) > SELF_ECHO_TTL_MS {
                guard.expected_upower_echoes.pop_front();
            } else {
                break;
            }
        }
        if guard.expected_upower_echoes.len() >= 16 {
            guard.expected_upower_echoes.pop_front();
        }
        guard.expected_upower_echoes.push_back((value, now));
    }

    pub fn snapshot(&self) -> KeyboardDaemonSnapshot {
        let now = mono_now_ms();
        let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        let (fade_from, fade_to, fade_start_mono_ms, fade_duration_ms) = match guard.fade {
            Some(f) => (f.from, f.to, f.start_mono_ms, f.duration_ms),
            None => (
                guard.brightness_effective,
                guard.brightness_effective,
                0,
                0,
            ),
        };
        KeyboardDaemonSnapshot {
            available: true,
            brightness_target: guard.brightness_target,
            brightness_effective: guard.brightness_effective,
            r: guard.color.0,
            g: guard.color.1,
            b: guard.color.2,
            effect: guard.effect.as_str().into(),
            sleep_timer_enabled: guard.sleep_timer_enabled,
            sleep_timer_seconds: guard.sleep_timer_seconds,
            idle_dimmed: guard.idle_dimmed,
            fade_from,
            fade_to,
            fade_start_mono_ms,
            fade_duration_ms,
            anim_epoch_ms: guard.anim_epoch_ms,
            mono_now_ms: now,
        }
    }

    /// Reads authoritative brightness (querying live hardware/sysfs if static and un-faded).
    pub fn get_brightness(&self) -> Result<u8, String> {
        let (idle_dimmed, fading) = {
            let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            (guard.idle_dimmed, guard.fade.is_some())
        };
        if !idle_dimmed && !fading {
            if let Ok(actual) = self.io.read_brightness_sysfs() {
                if let Ok(mut guard) = self.inner.lock() {
                    if !guard.idle_dimmed && guard.fade.is_none() && guard.brightness_effective != actual
                    {
                        guard.brightness_effective = actual;
                        guard.brightness_target = actual;
                    }
                }
                return Ok(actual);
            }
        }
        let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        Ok(guard.brightness_effective)
    }

    pub fn get_color(&self) -> Result<(u8, u8, u8), String> {
        let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        Ok(guard.color)
    }

    pub fn breathing_selected(&self) -> bool {
        self.inner
            .lock()
            .map(|g| g.effect == KeyboardEffect::Breathing)
            .unwrap_or(false)
    }

    pub fn rainbow_selected(&self) -> bool {
        self.inner
            .lock()
            .map(|g| g.effect == KeyboardEffect::Rainbow)
            .unwrap_or(false)
    }

    pub fn set_brightness(&self, value: u8, commit: bool) -> Result<(), String> {
        let now = mono_now_ms();
        self.last_input_mono_ms.store(now, Ordering::Relaxed);
        self.idle_dimmed_flag.store(false, Ordering::Relaxed);

        let (color_to_apply, apply_color, write_gen) = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            guard.fade = None;
            guard.idle_dimmed = false;
            guard.brightness_target = value;
            guard.brightness_effective = value;

            if value == 0 {
                // Explicit OFF takes priority: cancel pending timer, animations, and transient mode.
                guard.sleep_timer_enabled = false;
                guard.effect = KeyboardEffect::Static;
                guard.transient_color = None;
                guard.needs_static_restore = false;
                guard.last_written_color = None;
            }
            if commit {
                Self::push_self_echo(&mut guard, value, now);
                self.persist_state_locked(&mut guard, now, true);
            } else {
                self.persist_state_locked(&mut guard, now, false);
            }
            let c = guard.color;
            let static_mode = guard.effect == KeyboardEffect::Static && guard.transient_color.is_none();
            let should_apply = static_mode && value > 0;
            if should_apply {
                guard.last_written_color = Some(c);
                guard.needs_static_restore = false;
                guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
            } else if value > 0 && guard.effect == KeyboardEffect::Static && guard.needs_static_restore {
                guard.needs_static_restore = false;
                guard.last_written_color = Some(c);
                guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
            }
            Self::bump_wake_locked(&mut guard);
            (c, should_apply, guard.color_write_gen)
        };

        if apply_color {
            let _ = self.write_color_serialized(
                color_to_apply.0,
                color_to_apply.1,
                color_to_apply.2,
                Some(write_gen),
                Some(now),
            );
        }

        let res = if commit {
            self.io.write_brightness_synced(value)
        } else {
            self.io.write_brightness_transient(value)
        };

        self.wake_cvar.notify_all();
        self.emit_change();
        res
    }

    pub fn set_brightness_transient(&self, value: u8) -> Result<(), String> {
        self.io.write_brightness_transient(value)
    }

    pub fn set_color(&self, r: u8, g: u8, b: u8, commit: bool) -> Result<(), String> {
        let now = mono_now_ms();
        let (write_direct, write_gen) = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            guard.transient_color = None;
            guard.needs_static_restore = false;
            guard.color = (r, g, b);
            if guard.effect == KeyboardEffect::Rainbow {
                guard.effect = KeyboardEffect::Static;
            }
            self.persist_state_locked(&mut guard, now, commit);
            let is_static = guard.effect == KeyboardEffect::Static;
            if is_static {
                guard.last_written_color = Some((r, g, b));
                guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
            }
            Self::bump_wake_locked(&mut guard);
            (is_static, guard.color_write_gen)
        };

        let res = if write_direct {
            self.write_color_serialized(r, g, b, Some(write_gen), Some(now))
        } else {
            Ok(())
        };

        self.wake_cvar.notify_all();
        self.emit_change();
        res
    }

    /// Marks transient state ended and schedules restoration on the worker so 40ms pacing & I/O ordering hold.
    fn clear_transient_and_schedule_restore_locked(guard: &mut KbdInner) -> bool {
        if guard.transient_color.take().is_none() {
            return false;
        }
        guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
        match guard.effect {
            KeyboardEffect::Static => {
                if guard.last_written_color != Some(guard.color) {
                    guard.needs_static_restore = true;
                    if guard.brightness_effective == 0 {
                        guard.last_written_color = None;
                    }
                } else {
                    guard.needs_static_restore = false;
                }
            }
            KeyboardEffect::Breathing | KeyboardEffect::Rainbow => {
                guard.needs_static_restore = false;
                guard.last_written_color = None;
            }
        }
        true
    }

    /// Queues a non-persisted transient RGB colour update (rate-capped globally at 25 Hz on worker thread).
    pub fn set_color_transient(&self, r: u8, g: u8, b: u8) -> Result<(), String> {
        self.set_color_transient_at(r, g, b, mono_now_ms())
    }

    pub(crate) fn set_color_transient_at(
        &self,
        r: u8,
        g: u8,
        b: u8,
        now: u64,
    ) -> Result<(), String> {
        let should_wake = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            let fade_waking_on = guard
                .fade
                .is_some_and(|f| f.kind == FadeKind::WakeIn && f.to > 0);
            if guard.brightness_effective == 0 && !fade_waking_on {
                // Reject and do not retain transient colours while hardware is effectively OFF.
                guard.transient_color = None;
                false
            } else {
                guard.needs_static_restore = false;
                match &mut guard.transient_color {
                    Some(tr) => {
                        tr.pending_color = (r, g, b);
                        tr.last_frame_mono_ms = now;
                    }
                    None => {
                        guard.transient_color = Some(TransientColorState {
                            pending_color: (r, g, b),
                            last_frame_mono_ms: now,
                        });
                    }
                }
                guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
                Self::bump_wake_locked(&mut guard);
                true
            }
        };
        if should_wake {
            self.wake_cvar.notify_all();
        }
        Ok(())
    }

    /// Ends transient RGB mode and schedules worker-serialized colour restoration under the 25 Hz limiter.
    pub fn end_color_transient(&self) -> Result<(), String> {
        let changed = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            let cleared = Self::clear_transient_and_schedule_restore_locked(&mut guard);
            if cleared {
                Self::bump_wake_locked(&mut guard);
            }
            cleared
        };
        if changed {
            self.wake_cvar.notify_all();
        }
        Ok(())
    }

    pub fn start_breathing(&self) -> Result<(), String> {
        self.start_effect(KeyboardEffect::Breathing)
    }

    pub fn start_rainbow(&self) -> Result<(), String> {
        self.start_effect(KeyboardEffect::Rainbow)
    }

    fn start_effect(&self, effect: KeyboardEffect) -> Result<(), String> {
        let now = mono_now_ms();
        self.last_input_mono_ms.store(now, Ordering::Relaxed);
        self.idle_dimmed_flag.store(false, Ordering::Relaxed);

        let needs_wake_brightness = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            let mut turn_on = false;
            if guard.brightness_target == 0 {
                guard.brightness_target = 255;
                turn_on = true;
            }
            if guard.idle_dimmed || turn_on {
                guard.brightness_effective = guard.brightness_target;
                turn_on = true;
            }
            guard.fade = None;
            guard.idle_dimmed = false;
            guard.transient_color = None;
            guard.needs_static_restore = false;
            guard.effect = effect;
            guard.anim_epoch_ms = now;
            guard.last_written_color = None;
            guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
            Self::bump_wake_locked(&mut guard);
            let target_b = guard.brightness_target;
            if turn_on {
                Self::push_self_echo(&mut guard, target_b, now);
            }
            self.persist_state_locked(&mut guard, now, true);
            if turn_on {
                Some(guard.brightness_target)
            } else {
                None
            }
        };

        if let Some(val) = needs_wake_brightness {
            self.io.write_brightness_synced(val)?;
        }

        self.wake_cvar.notify_all();
        self.emit_change();
        Ok(())
    }

    pub fn stop_animation(&self) -> Result<(), String> {
        let now = mono_now_ms();
        let (color, write_gen) = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            guard.transient_color = None;
            guard.needs_static_restore = false;
            guard.effect = KeyboardEffect::Static;
            guard.last_written_color = Some(guard.color);
            guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
            Self::bump_wake_locked(&mut guard);
            self.persist_state_locked(&mut guard, now, true);
            (guard.color, guard.color_write_gen)
        };

        let res = self.write_color_serialized(color.0, color.1, color.2, Some(write_gen), Some(now));
        self.wake_cvar.notify_all();
        self.emit_change();
        res
    }

    pub fn set_sleep_timer(&self, enabled: bool, seconds: u32) -> Result<(), String> {
        let now = mono_now_ms();
        let clamped_secs = seconds.clamp(1, 86_400);
        self.last_input_mono_ms.store(now, Ordering::Relaxed);

        let restore_fade_needed = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            guard.sleep_timer_seconds = clamped_secs;
            guard.sleep_timer_enabled = enabled;

            if !enabled {
                let was_dimmed_or_fading = guard.idle_dimmed
                    || guard.fade.is_some_and(|f| f.kind == FadeKind::DimOut);
                guard.idle_dimmed = false;
                self.idle_dimmed_flag.store(false, Ordering::Relaxed);
                if was_dimmed_or_fading && guard.brightness_target > 0 {
                    guard.fade = Some(FadeState {
                        from: guard.brightness_effective,
                        to: guard.brightness_target,
                        start_mono_ms: now,
                        duration_ms: FADE_DURATION_MS,
                        kind: FadeKind::WakeIn,
                    });
                    true
                } else {
                    guard.fade = None;
                    false
                }
            } else {
                // New timer replaces any previous idle/dim cycle with a fresh deadline from now.
                guard.idle_dimmed = false;
                self.idle_dimmed_flag.store(false, Ordering::Relaxed);
                if guard.brightness_effective != guard.brightness_target && guard.brightness_target > 0 {
                    guard.fade = Some(FadeState {
                        from: guard.brightness_effective,
                        to: guard.brightness_target,
                        start_mono_ms: now,
                        duration_ms: FADE_DURATION_MS,
                        kind: FadeKind::WakeIn,
                    });
                } else {
                    guard.fade = None;
                }
                false
            }
        };

        {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            Self::bump_wake_locked(&mut guard);
        }
        let _ = restore_fade_needed;
        self.wake_cvar.notify_all();
        self.emit_change();
        Ok(())
    }

    /// Invoked by UPower watcher when external brightness change arrives on System D-Bus.
    pub fn on_upower_brightness_changed(&self, ext_raw: u8) {
        let now = mono_now_ms();
        let (accepted, restore_color) = {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());

            // Consume matching self-triggered UPower write echo if present.
            let mut matched_idx = None;
            for (idx, &(val, ts)) in guard.expected_upower_echoes.iter().enumerate() {
                if val == ext_raw && now.saturating_sub(ts) <= SELF_ECHO_TTL_MS {
                    matched_idx = Some(idx);
                    break;
                }
            }
            if let Some(idx) = matched_idx {
                guard.expected_upower_echoes.remove(idx);
                (false, None)
            } else {
                Self::apply_external_brightness_locked(
                    &self.io,
                    &self.last_input_mono_ms,
                    &self.idle_dimmed_flag,
                    &mut guard,
                    ext_raw,
                    now,
                );
                let col = if guard.effect == KeyboardEffect::Static && ext_raw > 0 {
                    guard.last_written_color = Some(guard.color);
                    guard.needs_static_restore = false;
                    guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
                    Some((guard.color, guard.color_write_gen))
                } else {
                    None
                };
                Self::bump_wake_locked(&mut guard);
                (true, col)
            }
        };

        if accepted {
            if let Some(((r, g, b), write_gen)) = restore_color {
                let _ = self.write_color_serialized(r, g, b, Some(write_gen), Some(now));
            }
            self.wake_cvar.notify_all();
            self.emit_change();
        }
    }

    /// Invoked when GNOME Quick Settings explicitly switches keyboard backlight OFF (`0%`).
    pub fn notify_external_off(&self) -> Result<(), String> {
        let now = mono_now_ms();
        {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            Self::apply_external_brightness_locked(
                &self.io,
                &self.last_input_mono_ms,
                &self.idle_dimmed_flag,
                &mut guard,
                0,
                now,
            );
            Self::push_self_echo(&mut guard, 0, now);
            Self::bump_wake_locked(&mut guard);
        }
        let _ = self.io.write_brightness_synced(0);
        self.wake_cvar.notify_all();
        self.emit_change();
        Ok(())
    }

    fn apply_external_brightness_locked(
        io: &Arc<dyn KeyboardPlatformIo>,
        last_input: &AtomicU64,
        idle_dimmed_flag: &AtomicBool,
        guard: &mut KbdInner,
        ext_raw: u8,
        now: u64,
    ) {
        last_input.store(now, Ordering::Relaxed);
        idle_dimmed_flag.store(false, Ordering::Relaxed);
        guard.fade = None;
        guard.idle_dimmed = false;
        guard.brightness_target = ext_raw;
        guard.brightness_effective = ext_raw;

        if ext_raw == 0 {
            // Priority rule: External OFF cancels pending sleep timer, transient mode & animations so backlight never auto-restores.
            guard.sleep_timer_enabled = false;
            guard.effect = KeyboardEffect::Static;
            guard.transient_color = None;
            guard.needs_static_restore = false;
            guard.last_written_color = None;
            guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
        }

        guard.dirty_save = false;
        guard.last_save_mono_ms = now;
        let _ = io.save_user_state(UserState {
            r: guard.color.0,
            g: guard.color.1,
            b: guard.color.2,
            brightness: ext_raw,
            fan_max: false,
            breathing: guard.effect == KeyboardEffect::Breathing,
            rainbow: guard.effect == KeyboardEffect::Rainbow,
        });
    }

    /// Injects synthetic user activity timestamp for deterministic testing or fallback.
    pub fn record_user_activity_at(&self, mono_ms: u64) {
        self.last_input_mono_ms.store(mono_ms, Ordering::Relaxed);
        if self.idle_dimmed_flag.load(Ordering::Relaxed) {
            {
                let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
                Self::bump_wake_locked(&mut guard);
            }
            self.wake_cvar.notify_all();
        }
    }

    /// Advances one worker evaluation tick at explicit monotonic timestamp (shared by live loop & tests).
    #[cfg(test)]
    pub fn step_at(&self, now: u64) -> Duration {
        self.step_at_with_seq(now).0
    }

    fn step_at_with_seq(&self, now: u64) -> (Duration, u64) {
        let mut emit_signal = false;
        let mut sysfs_transient_brightness: Option<u8> = None;
        let mut sysfs_color: Option<((u8, u8, u8), u64, bool)> = None;
        let mut next_wait = Duration::from_secs(60);
        let seq_seen;

        {
            let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            seq_seen = guard.wake_seq;

            // 1. Flush debounced disk persistence when idle after slider drags.
            if guard.dirty_save && now.saturating_sub(guard.last_save_mono_ms) >= SAVE_DEBOUNCE_MS {
                self.persist_state_locked(&mut guard, now, true);
            }

            // 2. Evaluate inactivity sleep timer transitions.
            if guard.sleep_timer_enabled && guard.brightness_target > 0 {
                let last_act = self.last_input_mono_ms.load(Ordering::Relaxed);
                let idle_ms = now.saturating_sub(last_act);
                let timeout_ms = (guard.sleep_timer_seconds as u64).saturating_mul(1000);

                if !guard.idle_dimmed
                    && guard.fade.is_none()
                    && idle_ms >= timeout_ms
                {
                    guard.idle_dimmed = true;
                    self.idle_dimmed_flag.store(true, Ordering::Relaxed);
                    guard.fade = Some(FadeState {
                        from: guard.brightness_effective,
                        to: 0,
                        start_mono_ms: now,
                        duration_ms: FADE_DURATION_MS,
                        kind: FadeKind::DimOut,
                    });
                    emit_signal = true;
                } else if (guard.idle_dimmed
                    || guard.fade.is_some_and(|f| f.kind == FadeKind::DimOut))
                    && idle_ms < WAKE_IDLE_THRESHOLD_MS
                {
                    guard.idle_dimmed = false;
                    self.idle_dimmed_flag.store(false, Ordering::Relaxed);
                    guard.fade = Some(FadeState {
                        from: guard.brightness_effective,
                        to: guard.brightness_target,
                        start_mono_ms: now,
                        duration_ms: FADE_DURATION_MS,
                        kind: FadeKind::WakeIn,
                    });
                    emit_signal = true;
                } else if !guard.idle_dimmed && guard.fade.is_none() {
                    let remain = timeout_ms.saturating_sub(idle_ms).max(20);
                    next_wait = next_wait.min(Duration::from_millis(remain));
                }
            } else if !guard.sleep_timer_enabled && guard.idle_dimmed {
                guard.idle_dimmed = false;
                self.idle_dimmed_flag.store(false, Ordering::Relaxed);
            }

            // 3. Advance smooth cosine fade if active.
            if let Some(fade) = guard.fade {
                let elapsed = now.saturating_sub(fade.start_mono_ms);
                let next_val = smooth_fade_value(fade.from, fade.to, elapsed, fade.duration_ms);
                if next_val != guard.brightness_effective {
                    guard.brightness_effective = next_val;
                    if elapsed < fade.duration_ms as u64 {
                        sysfs_transient_brightness = Some(next_val);
                    }
                }
                if elapsed >= fade.duration_ms as u64 {
                    guard.brightness_effective = fade.to;
                    guard.fade = None;
                    // Inactivity fade uses transient sysfs writes so UPower retains the user's logical level
                    // and any UPower BrightnessChanged(0) signal is unambiguously an explicit OFF.
                    sysfs_transient_brightness = Some(fade.to);
                    if fade.to == 0 {
                        // Do not retain stale transient colours once dimmed completely to zero.
                        if guard.transient_color.take().is_some()
                            && guard.effect == KeyboardEffect::Static
                        {
                            guard.needs_static_restore = true;
                        }
                        if guard.effect == KeyboardEffect::Static && guard.needs_static_restore {
                            guard.last_written_color = None;
                        }
                    }
                    emit_signal = true;
                } else {
                    next_wait = next_wait.min(WORKER_ACTIVE_TICK);
                }
            }

            // Helper closure for global 25 Hz (40 ms) rate check across Set, End, and Watchdog boundaries.
            let hw_write_ready = |guard: &KbdInner| -> Result<(), Duration> {
                match guard.last_hw_color_write_mono_ms {
                    Some(last) => {
                        let elapsed = now.saturating_sub(last);
                        if elapsed >= TRANSIENT_COLOR_MIN_INTERVAL_MS {
                            Ok(())
                        } else {
                            let remain = TRANSIENT_COLOR_MIN_INTERVAL_MS
                                .saturating_sub(elapsed)
                                .max(1);
                            Err(Duration::from_millis(remain))
                        }
                    }
                    None => Ok(()),
                }
            };

            // 4. Advance transient RGB (rate-capped globally <= 25 Hz) or color animations strictly when visibly lit.
            if let Some(tr) = guard.transient_color {
                let since_last_frame = now.saturating_sub(tr.last_frame_mono_ms);
                if since_last_frame >= TRANSIENT_COLOR_WATCHDOG_TIMEOUT_MS {
                    Self::clear_transient_and_schedule_restore_locked(&mut guard);
                } else {
                    let watchdog_remain = TRANSIENT_COLOR_WATCHDOG_TIMEOUT_MS
                        .saturating_sub(since_last_frame)
                        .max(1);
                    next_wait = next_wait.min(Duration::from_millis(watchdog_remain));

                    if guard.brightness_effective > 0 {
                        let target_rgb = tr.pending_color;
                        if guard.last_written_color != Some(target_rgb) {
                            match hw_write_ready(&guard) {
                                Ok(()) => {
                                    guard.last_written_color = Some(target_rgb);
                                    guard.last_hw_color_write_mono_ms = Some(now);
                                    guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
                                    sysfs_color = Some((target_rgb, guard.color_write_gen, true));
                                }
                                Err(wait_remain) => {
                                    next_wait = next_wait.min(wait_remain);
                                }
                            }
                        }
                    }
                }
            }

            if guard.brightness_effective > 0 && guard.transient_color.is_none() {
                if guard.effect != KeyboardEffect::Static {
                    guard.needs_static_restore = false;
                    let anim_elapsed = now.saturating_sub(guard.anim_epoch_ms);
                    let target_rgb = match guard.effect {
                        KeyboardEffect::Rainbow => rainbow_rgb(anim_elapsed),
                        KeyboardEffect::Breathing => breathing_color(guard.color, anim_elapsed),
                        KeyboardEffect::Static => guard.color,
                    };
                    if guard.last_written_color != Some(target_rgb) {
                        guard.last_written_color = Some(target_rgb);
                        guard.last_hw_color_write_mono_ms = Some(now);
                        guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
                        sysfs_color = Some((target_rgb, guard.color_write_gen, false));
                    }
                    next_wait = next_wait.min(WORKER_ACTIVE_TICK);
                } else if guard.needs_static_restore {
                    if guard.last_written_color == Some(guard.color) {
                        guard.needs_static_restore = false;
                    } else {
                        match hw_write_ready(&guard) {
                            Ok(()) => {
                                guard.needs_static_restore = false;
                                guard.last_written_color = Some(guard.color);
                                guard.last_hw_color_write_mono_ms = Some(now);
                                guard.color_write_gen = guard.color_write_gen.wrapping_add(1);
                                sysfs_color = Some((guard.color, guard.color_write_gen, true));
                            }
                            Err(wait_remain) => {
                                next_wait = next_wait.min(wait_remain);
                            }
                        }
                    }
                }
            }
        }

        // Perform serialized I/O cleanly outside the mutex lock.
        if let Some(((r, g, b), write_gen, _rate_tracked)) = sysfs_color {
            let _ = self.write_color_serialized(r, g, b, Some(write_gen), None);
        }
        if let Some(val) = sysfs_transient_brightness {
            let _ = self.io.write_brightness_transient(val);
        }
        if emit_signal {
            self.emit_change();
        }

        (next_wait, seq_seen)
    }

    fn spawn_worker(self: &Arc<Self>) {
        let weak = Arc::downgrade(self);
        let handle = thread::Builder::new()
            .name("uxf-daemon-kbd".into())
            .spawn(move || {
                loop {
                    let Some(ctrl) = weak.upgrade() else {
                        break;
                    };
                    if ctrl.stop.load(Ordering::Relaxed) {
                        break;
                    }
                    let (wait, seq_seen) = ctrl.step_at_with_seq(mono_now_ms());
                    let guard = ctrl.inner.lock().unwrap_or_else(|e| e.into_inner());
                    if ctrl.stop.load(Ordering::Relaxed) {
                        break;
                    }
                    if guard.wake_seq != seq_seen {
                        continue;
                    }
                    let _ = ctrl.wake_cvar.wait_timeout(guard, wait);
                }
            })
            .ok();
        if let Ok(mut g) = self.worker_handle.lock() {
            *g = handle;
        }
    }

    fn spawn_input_monitor(self: &Arc<Self>) {
        let weak = Arc::downgrade(self);
        let handle = thread::Builder::new()
            .name("uxf-input-idle".into())
            .spawn(move || {
                run_evdev_idle_monitor(weak);
            })
            .ok();
        if let Ok(mut g) = self.input_handle.lock() {
            *g = handle;
        }
    }
}

impl Drop for KeyboardController {
    fn drop(&mut self) {
        self.shutdown();
    }
}

/// Discovers keyboard, mouse, and touchpad `/dev/input/event*` nodes passively (excluding virtual UXF devices).
fn discover_input_event_devices() -> Vec<File> {
    let mut paths: Vec<PathBuf> = Vec::new();
    if let Ok(text) = fs::read_to_string("/proc/bus/input/devices") {
        let mut current_name = String::new();
        for line in text.lines() {
            if line.starts_with("N: Name=") {
                current_name = line.to_string();
            } else if line.starts_with("H: Handlers=") {
                let is_relevant = (line.contains("kbd") || line.contains("mouse"))
                    && !current_name.contains("uxf-lock-key-helper")
                    && !current_name.contains("Power Button")
                    && !current_name.contains("Sleep Button");
                if is_relevant {
                    for token in line.split_whitespace() {
                        if token.starts_with("event") {
                            paths.push(Path::new("/dev/input").join(token));
                        }
                    }
                }
            } else if line.trim().is_empty() {
                current_name.clear();
            }
        }
    }

    paths
        .into_iter()
        .filter_map(|p| {
            let file = OpenOptions::new().read(true).open(&p).ok()?;
            unsafe {
                let fd = file.as_raw_fd();
                let flags = libc::fcntl(fd, libc::F_GETFL);
                if flags >= 0 {
                    libc::fcntl(fd, libc::F_SETFL, flags | libc::O_NONBLOCK);
                }
            }
            Some(file)
        })
        .collect()
}

fn run_evdev_idle_monitor(weak: Weak<KeyboardController>) {
    let mut files = discover_input_event_devices();
    let mut last_scan = mono_now_ms();
    let mut buf = [0_u8; 1024];

    loop {
        let should_stop = match weak.upgrade() {
            Some(ctrl) => ctrl.stop.load(Ordering::Relaxed),
            None => true,
        };
        if should_stop {
            break;
        }

        let now = mono_now_ms();
        if files.is_empty() || now.saturating_sub(last_scan) >= 10_000 {
            files = discover_input_event_devices();
            last_scan = now;
        }

        if files.is_empty() {
            thread::sleep(Duration::from_millis(100));
            continue;
        }

        let mut pollfds: Vec<libc::pollfd> = files
            .iter()
            .map(|f| libc::pollfd {
                fd: f.as_raw_fd(),
                events: libc::POLLIN,
                revents: 0,
            })
            .collect();

        let rc = unsafe {
            libc::poll(pollfds.as_mut_ptr(), pollfds.len() as libc::nfds_t, 250)
        };
        if rc < 0 {
            thread::sleep(Duration::from_millis(250));
            continue;
        }

        let mut had_activity = false;
        let mut need_rescan = false;
        for (idx, pfd) in pollfds.iter().enumerate() {
            if (pfd.revents & (libc::POLLERR | libc::POLLHUP | libc::POLLNVAL)) != 0 {
                need_rescan = true;
            }
            if (pfd.revents & libc::POLLIN) != 0 {
                let mut f = &files[idx];
                while let Ok(n) = f.read(&mut buf) {
                    if n == 0 {
                        break;
                    }
                    had_activity = true;
                }
            }
        }

        if need_rescan {
            files.clear();
        }

        if had_activity {
            if let Some(ctrl) = weak.upgrade() {
                ctrl.record_user_activity_at(mono_now_ms());
            }
            // Coalesce high-frequency mouse events cleanly (10 Hz wake check max).
            thread::sleep(Duration::from_millis(100));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::animation::RAINBOW_CYCLE_MS;
    use std::sync::atomic::AtomicUsize;

    struct MockIo {
        sysfs_brightness: Mutex<u8>,
        upower_brightness: Mutex<u8>,
        color: Mutex<(u8, u8, u8)>,
        saved: Mutex<Option<UserState>>,
        save_calls: AtomicUsize,
        brightness_history: Mutex<Vec<u8>>,
        color_history: Mutex<Vec<(u8, u8, u8)>>,
        sync_calls: AtomicUsize,
        fail_color_writes: Mutex<usize>,
        color_notify: Mutex<Option<std::sync::mpsc::Sender<(u8, u8, u8)>>>,
        write_delay_ms: AtomicU64,
    }

    impl MockIo {
        fn new(brightness: u8, color: (u8, u8, u8)) -> Arc<Self> {
            Arc::new(Self {
                sysfs_brightness: Mutex::new(brightness),
                upower_brightness: Mutex::new(brightness),
                color: Mutex::new(color),
                saved: Mutex::new(None),
                save_calls: AtomicUsize::new(0),
                brightness_history: Mutex::new(Vec::new()),
                color_history: Mutex::new(Vec::new()),
                sync_calls: AtomicUsize::new(0),
                fail_color_writes: Mutex::new(0),
                color_notify: Mutex::new(None),
                write_delay_ms: AtomicU64::new(0),
            })
        }
    }

    impl KeyboardPlatformIo for MockIo {
        fn read_brightness_sysfs(&self) -> Result<u8, String> {
            Ok(*self.sysfs_brightness.lock().unwrap())
        }
        fn write_brightness_synced(&self, value: u8) -> Result<(), String> {
            self.sync_calls.fetch_add(1, Ordering::Relaxed);
            *self.sysfs_brightness.lock().unwrap() = value;
            *self.upower_brightness.lock().unwrap() = value;
            self.brightness_history.lock().unwrap().push(value);
            Ok(())
        }
        fn write_brightness_transient(&self, value: u8) -> Result<(), String> {
            *self.sysfs_brightness.lock().unwrap() = value;
            self.brightness_history.lock().unwrap().push(value);
            Ok(())
        }
        fn write_color(&self, r: u8, g: u8, b: u8) -> Result<(), String> {
            let delay = self.write_delay_ms.load(Ordering::Relaxed);
            if delay > 0 {
                thread::sleep(Duration::from_millis(delay));
            }
            {
                let mut fails = self.fail_color_writes.lock().unwrap();
                if *fails > 0 {
                    *fails -= 1;
                    self.color_history.lock().unwrap().push((r, g, b));
                    return Err("simulated sysfs write failure".into());
                }
            }
            *self.color.lock().unwrap() = (r, g, b);
            self.color_history.lock().unwrap().push((r, g, b));
            if let Some(tx) = self.color_notify.lock().unwrap().as_ref() {
                let _ = tx.send((r, g, b));
            }
            Ok(())
        }
        fn save_user_state(&self, state: UserState) -> Result<(), String> {
            self.save_calls.fetch_add(1, Ordering::Relaxed);
            *self.saved.lock().unwrap() = Some(state);
            Ok(())
        }
    }

    #[test]
    fn rainbow_spectrum_never_pulses_brightness_and_stays_independent_from_breathing() {
        for t in (0..RAINBOW_CYCLE_MS).step_by(125) {
            let (r, g, b) = rainbow_rgb(t);
            let max_c = r.max(g).max(b);
            let min_c = r.min(g).min(b);
            assert_eq!(max_c, 255, "Rainbow must stay at full saturation/intensity at t={t}");
            assert_eq!(min_c, 0, "Rainbow must be pure hue without dimming or desaturation at t={t}");
        }

        let io = MockIo::new(200, (10, 20, 30));
        let ctrl = KeyboardController::new_for_test(io.clone(), UserState::defaults(10, 20, 30, 200));
        ctrl.start_rainbow().unwrap();
        assert!(ctrl.rainbow_selected());
        assert!(!ctrl.breathing_selected());
        ctrl.step_at(mono_now_ms() + 1_200);
        // Hardware brightness stays at exact user level 200 while cycling rainbow colors.
        assert_eq!(ctrl.get_brightness().unwrap(), 200);
        assert_eq!(*io.sysfs_brightness.lock().unwrap(), 200);

        ctrl.start_breathing().unwrap();
        assert!(ctrl.breathing_selected());
        assert!(!ctrl.rainbow_selected());
    }

    #[test]
    fn smooth_fade_out_curve_is_monotonic_and_matches_preview() {
        let mut prev = 255_u8;
        let mut steps = Vec::new();
        for ms in (0..=FADE_DURATION_MS as u64).step_by(20) {
            let v = smooth_fade_value(255, 0, ms, FADE_DURATION_MS);
            assert!(v <= prev, "Fade out must decrease monotonically: {prev} -> {v} at {ms}ms");
            prev = v;
            steps.push(v);
        }
        assert_eq!(*steps.first().unwrap(), 255);
        assert_eq!(*steps.last().unwrap(), 0);
        assert!(steps.windows(2).filter(|w| w[0] != w[1]).count() > 25);
    }

    #[test]
    fn timer_continues_without_gui_and_external_off_cancels_restoration() {
        let io = MockIo::new(255, (0, 200, 212));
        let ctrl = KeyboardController::new_for_test(io.clone(), UserState::defaults(0, 200, 212, 255));

        // 1. Arm a 5-second sleep timer cleanly in daemon memory.
        ctrl.set_sleep_timer(true, 5).unwrap();
        let snap0 = ctrl.snapshot();
        assert!(snap0.sleep_timer_enabled);
        assert_eq!(snap0.sleep_timer_seconds, 5);

        // 2. Simulate external GNOME Quick Settings OFF (SetBrightness 0 on UPower) at t+1s.
        *io.sysfs_brightness.lock().unwrap() = 0;
        *io.upower_brightness.lock().unwrap() = 0;
        ctrl.on_upower_brightness_changed(0);

        let snap_off = ctrl.snapshot();
        assert_eq!(snap_off.brightness_target, 0);
        assert_eq!(snap_off.brightness_effective, 0);
        assert!(!snap_off.sleep_timer_enabled, "External OFF must cancel active timer");
        assert!(!snap_off.idle_dimmed);

        // 3. Even well past 5s expiration and subsequent user input, backlight stays OFF (never restores 255).
        ctrl.step_at(snap_off.mono_now_ms + 7_000);
        ctrl.record_user_activity_at(snap_off.mono_now_ms + 7_100);
        ctrl.step_at(snap_off.mono_now_ms + 7_120);
        assert_eq!(*io.sysfs_brightness.lock().unwrap(), 0);
        assert_eq!(ctrl.snapshot().brightness_target, 0);

        // 4. Turn ON again via GNOME Quick Settings (128), arm 5s timer, let timer expire cleanly in daemon.
        *io.sysfs_brightness.lock().unwrap() = 128;
        *io.upower_brightness.lock().unwrap() = 128;
        ctrl.on_upower_brightness_changed(128);
        assert_eq!(ctrl.snapshot().brightness_target, 128);

        ctrl.set_sleep_timer(true, 5).unwrap();
        let t0 = ctrl.snapshot().mono_now_ms;
        ctrl.record_user_activity_at(t0);
        ctrl.step_at(t0 + 5_050);
        assert!(ctrl.snapshot().idle_dimmed, "Timer should start fade after 5s idle");
        // Advance through full 900ms fade.
        for offset in (5_070..=6_050).step_by(20) {
            ctrl.step_at(t0 + offset);
        }
        assert_eq!(*io.sysfs_brightness.lock().unwrap(), 0);
        // UPower remains at user's logical brightness (128) during temporary idle dim.
        assert_eq!(*io.upower_brightness.lock().unwrap(), 128);

        // While dimmed to 0 by timer, if user clicks GNOME Quick Settings OFF, restoration must be cancelled!
        ctrl.on_upower_brightness_changed(0);
        ctrl.record_user_activity_at(t0 + 6_500);
        for offset in (6_520..=7_600).step_by(20) {
            ctrl.step_at(t0 + offset);
        }
        assert_eq!(
            *io.sysfs_brightness.lock().unwrap(),
            0,
            "Explicit external OFF while dimmed must prevent later brightness restoration"
        );
    }

    #[test]
    fn self_upower_echo_is_ignored_and_subsequent_external_zero_cancels() {
        let io = MockIo::new(200, (255, 0, 0));
        let ctrl = KeyboardController::new_for_test(io.clone(), UserState::defaults(255, 0, 0, 200));
        ctrl.set_sleep_timer(true, 5).unwrap();
        // UXF commits brightness=100 (pushes ONE self-echo for 100), timer remains enabled.
        ctrl.set_brightness(100, true).unwrap();
        ctrl.on_upower_brightness_changed(100);
        assert!(ctrl.snapshot().sleep_timer_enabled);
        assert_eq!(ctrl.snapshot().brightness_target, 100);

        // External OFF from GNOME Quick Settings immediately cancels timer & zeroes brightness.
        ctrl.on_upower_brightness_changed(0);
        assert!(!ctrl.snapshot().idle_dimmed);
        assert!(!ctrl.snapshot().sleep_timer_enabled);
        assert_eq!(ctrl.snapshot().brightness_target, 0);
    }

    #[test]
    fn transient_color_never_persists_or_emits_signals_and_restores_on_end() {
        let io = MockIo::new(255, (0, 200, 212));
        let ctrl =
            KeyboardController::new_for_test(io.clone(), UserState::defaults(0, 200, 212, 255));
        let rx = ctrl.subscribe();
        let t0 = ctrl.snapshot().mono_now_ms + 1_000;

        // Send transient updates spanning > SAVE_DEBOUNCE_MS (400 ms).
        for step in 0..15_u64 {
            let t = t0 + step * 50;
            ctrl.set_color_transient_at((step as u8) * 10, 40, 80, t)
                .unwrap();
            ctrl.step_at(t);
        }

        // Persisted user colour in memory & snapshot stays exact (0, 200, 212).
        assert_eq!(ctrl.get_color().unwrap(), (0, 200, 212));
        let snap = ctrl.snapshot();
        assert_eq!((snap.r, snap.g, snap.b), (0, 200, 212));
        assert_eq!(snap.brightness_target, 255);
        assert_eq!(snap.brightness_effective, 255);
        assert_eq!(snap.effect, "static");

        // Zero disk writes and zero full-state D-Bus signal emissions occurred.
        assert_eq!(io.save_calls.load(Ordering::Relaxed), 0);
        assert!(io.saved.lock().unwrap().is_none());
        assert!(!rx.has_changed().unwrap());

        // Hardware received the final transient colour cleanly.
        assert_eq!(*io.color.lock().unwrap(), (140, 40, 80));

        // Ending transient mode restores saved colour via worker without writing to disk or emitting signals.
        ctrl.end_color_transient().unwrap();
        ctrl.step_at(t0 + 14 * 50 + TRANSIENT_COLOR_MIN_INTERVAL_MS);
        assert_eq!(*io.color.lock().unwrap(), (0, 200, 212));
        assert_eq!(*io.sysfs_brightness.lock().unwrap(), 255);
        assert_eq!(io.save_calls.load(Ordering::Relaxed), 0);
        assert!(!rx.has_changed().unwrap());
    }

    #[test]
    fn transient_color_deduplicates_identical_frames_and_caps_rate_at_25hz() {
        let io = MockIo::new(255, (0, 200, 212));
        let ctrl =
            KeyboardController::new_for_test(io.clone(), UserState::defaults(0, 200, 212, 255));
        let t0 = 10_000;

        // 1. Deduplication check: identical frames across > 40ms boundaries produce only 1 write.
        for i in 0..10_u64 {
            let t = t0 + i * 60;
            ctrl.set_color_transient_at(50, 100, 150, t).unwrap();
            ctrl.step_at(t);
        }
        assert_eq!(io.color_history.lock().unwrap().len(), 1);
        assert_eq!(io.color_history.lock().unwrap()[0], (50, 100, 150));

        ctrl.end_color_transient().unwrap();
        ctrl.step_at(t0 + 10 * 60);
        io.color_history.lock().unwrap().clear();

        // 2. 1000 incoming distinct frames in 1 second -> at most 25 physical writes, latest coalesced.
        let base = 20_000_u64;
        for ms in 0..1000_u64 {
            let r = (ms % 256) as u8;
            let g = ((ms / 4) % 256) as u8;
            let b = ((ms * 3) % 256) as u8;
            ctrl.set_color_transient_at(r, g, b, base + ms).unwrap();
            ctrl.step_at(base + ms);
        }
        let history = io.color_history.lock().unwrap().clone();
        assert!(
            history.len() <= 25,
            "Expected <= 25 writes/sec at 25Hz cap, got {}",
            history.len()
        );
        assert_eq!(history.len(), 25);
        assert_eq!(
            *history.last().unwrap(),
            ((960 % 256) as u8, ((960 / 4) % 256) as u8, ((960 * 3) % 256) as u8)
        );
        // Once the next 40ms window opens (base+1000), the coalesced ms=999 frame flushes.
        ctrl.step_at(base + 1000);
        assert_eq!(
            *io.color.lock().unwrap(),
            ((999 % 256) as u8, ((999 / 4) % 256) as u8, ((999 * 3) % 256) as u8)
        );

        // 3. Rapid Set/End alternation every 10ms cannot bypass global 40ms spacing.
        ctrl.end_color_transient().unwrap();
        ctrl.step_at(base + 1040);
        io.color_history.lock().unwrap().clear();
        let alt_base = 30_000_u64;
        for step in 0..20_u64 {
            let t = alt_base + step * 10;
            if step % 2 == 0 {
                ctrl.set_color_transient_at(((step + 1) * 10) as u8, 10, 20, t)
                    .unwrap();
            } else {
                ctrl.end_color_transient().unwrap();
            }
            ctrl.step_at(t);
        }
        assert!(
            io.color_history.lock().unwrap().len() <= 5,
            "Rapid Set/End alternation over 200ms must write at most 5 times at 25Hz, got {}",
            io.color_history.lock().unwrap().len()
        );
    }

    #[test]
    fn transient_color_respects_brightness_off_and_wakein_after_dimout() {
        let io = MockIo::new(0, (12, 34, 56));
        let ctrl = KeyboardController::new_for_test(io.clone(), UserState::defaults(12, 34, 56, 0));

        // 1. Transient Set while brightness is OFF is not retained; turning brightness ON restores saved colour.
        ctrl.set_color_transient_at(255, 0, 0, 1_000).unwrap();
        ctrl.step_at(1_000);
        assert!(io.color_history.lock().unwrap().is_empty());
        ctrl.set_brightness(200, true).unwrap();
        ctrl.step_at(1_040);
        assert_eq!(*io.color.lock().unwrap(), (12, 34, 56));

        // 2. Explicit external OFF clears active transient mode & blocks new frames.
        let t1 = ctrl.snapshot().mono_now_ms + 100;
        ctrl.set_color_transient_at(200, 10, 10, t1).unwrap();
        ctrl.step_at(t1);
        assert_eq!(*io.color.lock().unwrap(), (200, 10, 10));
        io.color_history.lock().unwrap().clear();

        *io.sysfs_brightness.lock().unwrap() = 0;
        *io.upower_brightness.lock().unwrap() = 0;
        ctrl.on_upower_brightness_changed(0);
        ctrl.set_color_transient_at(0, 255, 0, t1 + 100).unwrap();
        ctrl.step_at(t1 + 100);
        assert!(io.color_history.lock().unwrap().is_empty());

        // 3. Keep transient lease alive throughout DimOut, end transient while dimmed to 0, then verify WakeIn restores saved colour.
        *io.sysfs_brightness.lock().unwrap() = 180;
        *io.upower_brightness.lock().unwrap() = 180;
        ctrl.on_upower_brightness_changed(180);
        ctrl.set_sleep_timer(true, 5).unwrap();
        let t0 = ctrl.snapshot().mono_now_ms + 100;
        ctrl.record_user_activity_at(t0);

        // Refresh transient lease periodically so watchdog never expires before DimOut finishes.
        for offset in (1_000..=5_000).step_by(1_000) {
            ctrl.set_color_transient_at(100, 200, 50, t0 + offset)
                .unwrap();
            ctrl.step_at(t0 + offset);
        }
        assert_eq!(*io.color.lock().unwrap(), (100, 200, 50));

        // Trigger DimOut and keep feeding transient updates during fade while brightness_effective > 0.
        ctrl.step_at(t0 + 5_050);
        for offset in (5_070..=5_900).step_by(20) {
            if offset % 200 == 10 {
                ctrl.set_color_transient_at(120, 210, 60, t0 + offset)
                    .unwrap();
            }
            ctrl.step_at(t0 + offset);
        }
        // Finish DimOut to 0 -> hardware is dark and last transient was still non-saved colour before DimOut ended.
        ctrl.step_at(t0 + 6_050);
        assert_eq!(*io.sysfs_brightness.lock().unwrap(), 0);
        io.color_history.lock().unwrap().clear();

        // While brightness is 0, transient Set is dropped and End keeps keyboard dark.
        ctrl.set_color_transient_at(255, 255, 0, t0 + 6_100).unwrap();
        ctrl.step_at(t0 + 6_100);
        ctrl.end_color_transient().unwrap();
        ctrl.step_at(t0 + 6_150);
        assert!(io.color_history.lock().unwrap().is_empty());

        // User wakes keyboard -> tick 0 of WakeIn starts from 0, tick 1 raises brightness > 0 and restores (12, 34, 56)!
        ctrl.record_user_activity_at(t0 + 6_200);
        ctrl.step_at(t0 + 6_220);
        for step in 1..=5_u64 {
            ctrl.step_at(t0 + 6_220 + step * 20);
        }
        assert!(*io.sysfs_brightness.lock().unwrap() > 0);
        assert_eq!(*io.color.lock().unwrap(), (12, 34, 56));
    }

    #[test]
    fn transient_keepalive_and_watchdog_boundary_and_breathing_resume() {
        // 1. Identical-frame keepalive for > 4 seconds keeps lease alive with 1 hardware write.
        let io = MockIo::new(255, (0, 200, 212));
        let ctrl =
            KeyboardController::new_for_test(io.clone(), UserState::defaults(0, 200, 212, 255));
        let t0 = 5_000_u64;
        for step in 0..=4_u64 {
            let t = t0 + step * 1_100;
            ctrl.set_color_transient_at(50, 100, 150, t).unwrap();
            ctrl.step_at(t);
        }
        assert_eq!(io.color_history.lock().unwrap().len(), 1);
        assert_eq!(*io.color.lock().unwrap(), (50, 100, 150));

        // 2. Watchdog expires at last_frame (t0 + 4400) + 2000 = t0 + 6400 restoring saved colour,
        //    and an immediate new transient Set at +10ms respects global 40ms spacing!
        let expire_t = t0 + 4_400 + TRANSIENT_COLOR_WATCHDOG_TIMEOUT_MS;
        ctrl.step_at(expire_t - 1);
        assert_eq!(*io.color.lock().unwrap(), (50, 100, 150));
        ctrl.step_at(expire_t);
        assert_eq!(*io.color.lock().unwrap(), (0, 200, 212));

        io.color_history.lock().unwrap().clear();
        ctrl.set_color_transient_at(255, 20, 20, expire_t + 10)
            .unwrap();
        ctrl.step_at(expire_t + 10);
        assert!(
            io.color_history.lock().unwrap().is_empty(),
            "Frame 10ms after watchdog restore must wait for 40ms spacing"
        );
        ctrl.step_at(expire_t + 40);
        assert_eq!(*io.color.lock().unwrap(), (255, 20, 20));
        assert_eq!(io.save_calls.load(Ordering::Relaxed), 0);

        // 3. Breathing effect with transient override -> End and Watchdog both resume Breathing cleanly.
        ctrl.start_breathing().unwrap();
        ctrl.step_at(20_000);
        let save_count_after_start = io.save_calls.load(Ordering::Relaxed);
        assert!(ctrl.breathing_selected());

        ctrl.set_color_transient_at(1, 2, 3, 20_100).unwrap();
        ctrl.step_at(20_100);
        assert_eq!(*io.color.lock().unwrap(), (1, 2, 3));
        ctrl.end_color_transient().unwrap();
        ctrl.step_at(20_200);
        assert!(ctrl.breathing_selected());
        assert_ne!(*io.color.lock().unwrap(), (1, 2, 3));
        assert_eq!(io.save_calls.load(Ordering::Relaxed), save_count_after_start);

        // Watchdog expiry during Breathing also resumes Breathing without saving.
        ctrl.set_color_transient_at(4, 5, 6, 21_000).unwrap();
        ctrl.step_at(21_000);
        assert_eq!(*io.color.lock().unwrap(), (4, 5, 6));
        ctrl.step_at(21_000 + TRANSIENT_COLOR_WATCHDOG_TIMEOUT_MS);
        assert!(ctrl.breathing_selected());
        assert_ne!(*io.color.lock().unwrap(), (4, 5, 6));
        assert_eq!(io.save_calls.load(Ordering::Relaxed), save_count_after_start);
    }

    #[test]
    fn transient_write_errors_do_not_spin_and_recover_cleanly() {
        let io = MockIo::new(255, (0, 200, 212));
        let ctrl =
            KeyboardController::new_for_test(io.clone(), UserState::defaults(0, 200, 212, 255));
        *io.fail_color_writes.lock().unwrap() = 3;

        // Tick at 5ms intervals with identical colour: fails once and deduplicates (no tight retry loop).
        for step in 0..20_u64 {
            ctrl.set_color_transient_at(90, 10, 10, 1_000 + step * 5)
                .unwrap();
            ctrl.step_at(1_000 + step * 5);
        }
        assert_eq!(io.color_history.lock().unwrap().len(), 1);

        // Changing colour every 5ms still respects 40ms rate cap even across errors.
        *io.fail_color_writes.lock().unwrap() = 2;
        io.color_history.lock().unwrap().clear();
        for step in 0..20_u64 {
            ctrl.set_color_transient_at((100 + step) as u8, 20, 20, 2_000 + step * 5)
                .unwrap();
            ctrl.step_at(2_000 + step * 5);
        }
        assert!(io.color_history.lock().unwrap().len() <= 3);

        // Once hardware recovers, next transient frame & End restore succeed cleanly.
        *io.fail_color_writes.lock().unwrap() = 0;
        ctrl.set_color_transient_at(11, 22, 33, 3_000).unwrap();
        ctrl.step_at(3_000);
        assert_eq!(*io.color.lock().unwrap(), (11, 22, 33));
        ctrl.end_color_transient().unwrap();
        ctrl.step_at(3_050);
        assert_eq!(*io.color.lock().unwrap(), (0, 200, 212));
    }

    #[test]
    fn live_worker_wakes_promptly_from_idle_static_and_orders_concurrent_set_end_and_shutdown() {
        let io = MockIo::new(255, (0, 200, 212));
        let (tx, rx) = std::sync::mpsc::channel();
        *io.color_notify.lock().unwrap() = Some(tx);

        // Start real worker thread without evdev monitor.
        let ctrl =
            KeyboardController::build(io.clone(), UserState::defaults(0, 200, 212, 255), true, false);

        // Give worker a tiny moment to enter idle Static 60s wait, then trigger Set -> must wake promptly!
        thread::sleep(Duration::from_millis(25));
        let start = std::time::Instant::now();
        ctrl.set_color_transient(250, 10, 20).unwrap();
        let got = rx
            .recv_timeout(Duration::from_millis(500))
            .expect("Worker stalled in 60s Static sleep instead of waking promptly");
        assert_eq!(got, (250, 10, 20));
        assert!(start.elapsed() < Duration::from_millis(500));

        // Concurrent Set/End ordering with slow write_color: final state after End must remain saved colour.
        io.write_delay_ms.store(10, Ordering::Relaxed);
        let ctrl_set = Arc::clone(&ctrl);
        let producer = thread::spawn(move || {
            for i in 0..25_u8 {
                ctrl_set.set_color_transient(i, 50, 100).unwrap();
                thread::sleep(Duration::from_millis(2));
            }
        });
        producer.join().unwrap();
        ctrl.end_color_transient().unwrap();

        // Explicit shutdown stops/joins worker thread cleanly and restores saved colour synchronously.
        ctrl.shutdown();
        assert!(ctrl.worker_handle.lock().unwrap().is_none());
        assert_eq!(*io.color.lock().unwrap(), (0, 200, 212));
        assert_eq!(io.save_calls.load(Ordering::Relaxed), 0);

        // Repeated concurrent and sequential shutdown calls + Drop: no panic, deadlock, or duplicate restore.
        let hist_len_after_shutdown = io.color_history.lock().unwrap().len();
        let ctrl_a = Arc::clone(&ctrl);
        let ctrl_b = Arc::clone(&ctrl);
        let t1 = thread::spawn(move || ctrl_a.shutdown());
        let t2 = thread::spawn(move || ctrl_b.shutdown());
        t1.join().unwrap();
        t2.join().unwrap();
        ctrl.shutdown();
        drop(ctrl);
        assert_eq!(io.color_history.lock().unwrap().len(), hist_len_after_shutdown);
        assert_eq!(*io.color.lock().unwrap(), (0, 200, 212));
    }

    #[test]
    fn daemon_shutdown_and_restart_never_restore_transient_color() {
        let temp_dir = std::env::temp_dir().join(format!(
            "uxf-transient-restart-test-{}",
            mono_now_ms()
        ));
        let _ = fs::create_dir_all(&temp_dir);
        let state_path = temp_dir.join("state");

        struct FileBackedMockIo {
            color: Mutex<(u8, u8, u8)>,
            state_path: PathBuf,
        }
        impl KeyboardPlatformIo for FileBackedMockIo {
            fn read_brightness_sysfs(&self) -> Result<u8, String> {
                Ok(255)
            }
            fn write_brightness_synced(&self, _value: u8) -> Result<(), String> {
                Ok(())
            }
            fn write_brightness_transient(&self, _value: u8) -> Result<(), String> {
                Ok(())
            }
            fn write_color(&self, r: u8, g: u8, b: u8) -> Result<(), String> {
                *self.color.lock().unwrap() = (r, g, b);
                Ok(())
            }
            fn save_user_state(&self, state: UserState) -> Result<(), String> {
                fs::write(
                    &self.state_path,
                    format!(
                        "{} {} {} {} 0 {} {}\n",
                        state.r,
                        state.g,
                        state.b,
                        state.brightness,
                        u8::from(state.breathing),
                        u8::from(state.rainbow),
                    ),
                )
                .map_err(|e| e.to_string())
            }
        }

        let io = Arc::new(FileBackedMockIo {
            color: Mutex::new((0, 200, 212)),
            state_path: state_path.clone(),
        });
        io.save_user_state(UserState::defaults(0, 200, 212, 255))
            .unwrap();

        let ctrl =
            KeyboardController::new_for_test(io.clone(), UserState::defaults(0, 200, 212, 255));
        ctrl.set_color_transient_at(240, 10, 10, 1_000).unwrap();
        ctrl.step_at(1_000);
        assert_eq!(*io.color.lock().unwrap(), (240, 10, 10));

        // Clean daemon shutdown (Drop) restores saved colour and disk state still holds (0, 200, 212).
        drop(ctrl);
        assert_eq!(*io.color.lock().unwrap(), (0, 200, 212));
        let disk_text = fs::read_to_string(&state_path).unwrap();
        assert_eq!(disk_text.trim(), "0 200 212 255 0 0 0");

        let _ = fs::remove_dir_all(&temp_dir);
    }
}
