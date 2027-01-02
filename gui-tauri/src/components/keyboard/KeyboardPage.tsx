import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useTheme } from "../../context/ThemeContext";
import { rgbToHex, useKeyboardBackend } from "../../hooks/useKeyboardBackend";
import {
  applyKeyboardCssVars,
  buildKeyboardCssVars,
  evaluateKeyboardFrame,
} from "../../utils/keyboardAnimation";
import { Panel, PixelLoader, StatusDot, Tab } from "../ui";
import { UxfMascot } from "../UxfMascot";
import { ColorBacklightWheel } from "./ColorBacklightWheel";
import { KeyboardPreview } from "./KeyboardPreview";

function splitSeconds(total: number): { hr: number; min: number; sec: number } {
  const safe = Math.max(1, Math.min(86_400, Math.round(total)));
  const hr = Math.floor(safe / 3600);
  const min = Math.floor((safe % 3600) / 60);
  const sec = safe % 60;
  return { hr, min, sec };
}

function BracketedDigitBox({
  label,
  value,
  max,
  disabled,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  max: number;
  disabled: boolean;
  onChange: (next: number) => void;
  onCommit: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="text-[12px] font-medium text-[var(--uxf-text-muted)]">
        {label}
      </span>
      <div className="relative flex h-[46px] w-[50px] items-center justify-center rounded-none border border-[var(--uxf-border)] bg-[var(--uxf-bg-card-inner)] transition-colors duration-[var(--uxf-dur-micro)] focus-within:border-[var(--uxf-accent-lime)] xl:h-[52px] xl:w-[56px]">
        <span aria-hidden="true" className="pointer-events-none absolute -top-px -left-px h-2.5 w-2.5 border-t-2 border-l-2 border-[var(--uxf-border-corner)]" />
        <span aria-hidden="true" className="pointer-events-none absolute -right-px -bottom-px h-2.5 w-2.5 border-r-2 border-b-2 border-[var(--uxf-border-corner)]" />
        <input
          type="number"
          min={0}
          max={max}
          disabled={disabled}
          value={value}
          aria-label={label}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value || "0", 10);
            onChange(Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(max, parsed)));
          }}
          onBlur={onCommit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
          className="w-full select-text bg-transparent text-center font-mono text-[17px] font-semibold text-[var(--uxf-text-primary)] tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none xl:text-[18px]"
        />
      </div>
    </div>
  );
}

function ContinuousBrightnessSlider({
  valueRaw,
  targetRaw,
  maxBrightness,
  idleDimmed,
  disabled,
  onChange,
  onToggleBacklight,
}: {
  valueRaw: number;
  targetRaw: number;
  maxBrightness: number;
  idleDimmed: boolean;
  disabled: boolean;
  onChange: (nextRaw: number, commit: boolean) => void;
  onToggleBacklight: () => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastEmittedRef = useRef<number>(-1);
  const [isDragging, setIsDragging] = useState(false);

  const safeMax = Math.max(1, maxBrightness);
  const clamped = Math.max(0, Math.min(safeMax, Math.round(valueRaw)));
  const pctFill = (clamped / safeMax) * 100;
  const gsdPct = clamped === 0 ? 0 : Math.max(1, Math.round((clamped * 100) / safeMax));
  const isOn = clamped > 0 || (idleDimmed && targetRaw > 0);

  const rawFromPointer = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) {
      return clamped;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) {
      return clamped;
    }
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * safeMax);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) {
      return;
    }
    e.preventDefault();
    draggingRef.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = rawFromPointer(e.clientX);
    lastEmittedRef.current = next;
    onChange(next, false);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || !draggingRef.current) {
      return;
    }
    const next = rawFromPointer(e.clientX);
    if (next !== lastEmittedRef.current) {
      lastEmittedRef.current = next;
      onChange(next, false);
    }
  };

  const finishPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || !draggingRef.current) {
      return;
    }
    draggingRef.current = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const next = rawFromPointer(e.clientX);
    lastEmittedRef.current = next;
    onChange(next, true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) {
      return;
    }
    const step = e.shiftKey ? 1 : 5;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      next = Math.min(safeMax, clamped + step);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      next = Math.max(0, clamped - step);
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = safeMax;
    }
    if (next !== null) {
      e.preventDefault();
      onChange(next, true);
    }
  };

  const smoothTrackClass = isDragging
    ? ""
    : "transition-[width,left] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)]";

  return (
    <Panel className="w-full max-w-[340px] p-5 select-none">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <span className="text-[15.5px] font-medium text-[var(--uxf-text-primary)]">
          Brightness
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={onToggleBacklight}
          title={
            isOn
              ? "Turn keyboard backlight completely OFF (cancels active sleep timer)"
              : "Restore previous keyboard backlight brightness"
          }
          className={`rounded-none border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase transition-[background-color,border-color,color,transform] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] active:translate-y-px ${
            disabled
              ? "cursor-not-allowed border-[var(--uxf-border)] bg-[var(--uxf-bg-subtle)] text-[var(--uxf-text-dim)]"
              : isOn
                ? "cursor-pointer border-[var(--uxf-accent-lime-border)] bg-[var(--uxf-accent-lime-bg)] text-[var(--uxf-accent-lime)] hover:opacity-85"
                : "cursor-pointer border-[var(--uxf-border-card)] bg-[var(--uxf-bg-card-inner)] text-[var(--uxf-text-muted)] hover:border-[var(--uxf-border-strong)] hover:text-[var(--uxf-text-primary)]"
          }`}
        >
          {isOn ? "ON" : "OFF"}
        </button>
      </div>

      <div className="mb-2 flex items-center justify-between font-mono text-[12px] font-medium tabular-nums text-[var(--uxf-text-muted)]">
        <span>0%</span>
        <span>100%</span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Keyboard brightness"
        aria-disabled={disabled}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-valuetext={clamped === 0 ? "OFF" : `${gsdPct}%`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onKeyDown={onKeyDown}
        className={`relative py-3.5 touch-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] ${
          disabled ? "cursor-not-allowed opacity-50" : "cursor-ew-resize"
        }`}
      >
        <div className="relative h-[4px] w-full rounded-none bg-[var(--uxf-segment-off)]">
          <div
            className={`h-full rounded-none bg-[var(--uxf-accent-lime)] ${smoothTrackClass}`}
            style={{ width: `${pctFill}%` }}
          />
        </div>

        {/* Quartile guide marks */}
        {[0, 0.25, 0.5, 0.75, 1].map((mark) => (
          <span
            key={mark}
            aria-hidden="true"
            style={{ left: `${mark * 100}%` }}
            className={`pointer-events-none absolute top-[13px] h-1.5 w-1.5 -translate-x-1/2 rounded-none transition-colors duration-[var(--uxf-dur-micro)] ${
              pctFill / 100 >= mark - 0.005
                ? "bg-[var(--uxf-accent-lime)]"
                : "bg-[var(--uxf-text-dim)]/55"
            }`}
          />
        ))}

        {/* Precision continuous sharp thumb */}
        <span
          aria-hidden="true"
          style={{
            left: `calc(${pctFill}% - 7px)`,
            borderColor: "var(--uxf-thumb-border)",
          }}
          className={`pointer-events-none absolute top-[9px] h-3.5 w-3.5 rounded-none border-2 bg-[var(--uxf-accent-lime)] ${smoothTrackClass}`}
        />
      </div>
    </Panel>
  );
}

export function KeyboardPage({ isActive = true }: { isActive?: boolean }) {
  const { theme: uiTheme } = useTheme();
  const {
    keyboard,
    keyboardError,
    monoOffsetMs,
    draftColor,
    draftBrightnessRaw,
    activeColor,
    activeColorHex,
    activeBrightnessRaw,
    activeBrightnessTarget,
    maxBrightness,
    setColor,
    setBrightnessRaw,
    toggleBacklight,
    setEffect,
    setSleepTimer,
  } = useKeyboardBackend();

  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [timerDraft, setTimerDraft] = useState<{ hr: number; min: number; sec: number }>(() =>
    splitSeconds(keyboard?.sleepTimerSeconds ?? 5)
  );

  useEffect(() => {
    if (keyboard?.sleepTimerSeconds) {
      setTimerDraft(splitSeconds(keyboard.sleepTimerSeconds));
    }
  }, [keyboard?.sleepTimerSeconds]);

  // Keep rAF CSS custom property evaluator phase-locked to daemon CLOCK_MONOTONIC,
  // pausing cleanly whenever the Keyboard tab is hidden so 0% CPU is spent off-screen.
  const initialCssVars = useMemo(() => {
    const frame = evaluateKeyboardFrame(
      keyboard,
      draftColor,
      draftBrightnessRaw,
      performance.now() + monoOffsetMs
    );
    return buildKeyboardCssVars(frame, uiTheme);
  }, [keyboard, draftColor, draftBrightnessRaw, monoOffsetMs, uiTheme]);

  useEffect(() => {
    let rafId: number | null = null;
    let active = true;

    const stepFrame = () => {
      if (!active) {
        return;
      }
      const frame = evaluateKeyboardFrame(
        keyboard,
        draftColor,
        draftBrightnessRaw,
        performance.now() + monoOffsetMs
      );
      applyKeyboardCssVars(sectionRef.current, frame, uiTheme);
      if (isActive && frame.animating) {
        rafId = window.requestAnimationFrame(stepFrame);
      } else {
        rafId = null;
      }
    };

    stepFrame();

    return () => {
      active = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [keyboard, draftColor, draftBrightnessRaw, monoOffsetMs, uiTheme, isActive]);

  const daemonConnected = keyboard?.daemonConnected ?? false;
  const available = daemonConnected && (keyboard?.available ?? false);
  const sleepEnabled = keyboard?.sleepTimerEnabled ?? false;
  const idleSupported = daemonConnected && (keyboard?.idleMonitorSupported ?? false);
  const currentEffect = keyboard?.effect ?? "static";
  const rainbowSupported = keyboard?.rainbowSupported ?? false;
  const bootSupported = keyboard?.bootEffectSupported ?? false;

  const commitSleepTimer = (nextEnabled: boolean, draft = timerDraft) => {
    const total = Math.max(1, draft.hr * 3600 + draft.min * 60 + draft.sec);
    void setSleepTimer(nextEnabled, total);
  };

  useEffect(() => {
    const handleSetEffect = (e: CustomEvent<string>) => {
      if (e.detail) {
        void setEffect(e.detail as "static" | "breathing" | "rainbow");
      }
    };
    const handleSetColor = (e: CustomEvent<{ r: number; g: number; b: number }>) => {
      if (e.detail) {
        setColor([e.detail.r, e.detail.g, e.detail.b], true);
      }
    };
    window.addEventListener("uxf-set-keyboard-effect" as any, handleSetEffect as any);
    window.addEventListener("uxf-set-keyboard-color" as any, handleSetColor as any);
    return () => {
      window.removeEventListener("uxf-set-keyboard-effect" as any, handleSetEffect as any);
      window.removeEventListener("uxf-set-keyboard-color" as any, handleSetColor as any);
    };
  }, [setColor, setEffect]);

  return (
    <section
      aria-labelledby="led-keyboard-heading"
      className="uxf-theme-surface flex h-full flex-col overflow-y-auto overscroll-contain bg-[var(--uxf-bg-app)] px-5 py-4 select-none lg:px-8 lg:py-5 xl:px-10 xl:py-6"
    >
      <div
        ref={sectionRef}
        style={initialCssVars}
        className="mx-auto flex min-h-full w-full max-w-[1440px] flex-col justify-between gap-4 xl:gap-6"
      >
        {/* Top Row: Mascot (46px) + Title + Lighting Effect Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <UxfMascot size={46} />
            <h2
              id="led-keyboard-heading"
              className="text-[20px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[22px]"
            >
              LED Keyboard
            </h2>
            {!keyboard && (
              <PixelLoader variant="blink" color="lime" label="Loading keyboard status" />
            )}
          </div>

          {/* Lighting Effect selector */}
          <div className="flex items-center gap-2" role="tablist" aria-label="Lighting effect">
            <Tab
              variant="outline"
              active={currentEffect === "static"}
              disabled={!available}
              onClick={() => void setEffect("static")}
              className="px-4 py-1.5 text-[12.5px] xl:text-[13px]"
            >
              Static
            </Tab>

            <Tab
              variant="outline"
              active={currentEffect === "breathing"}
              disabled={!available || !keyboard?.breathingSupported}
              onClick={() => void setEffect("breathing")}
              className="px-4 py-1.5 text-[12.5px] xl:text-[13px]"
            >
              Breathing
            </Tab>

            <Tab
              variant="outline"
              active={available && rainbowSupported && currentEffect === "rainbow"}
              disabled={!available || !rainbowSupported}
              aria-disabled={!available || !rainbowSupported}
              onClick={() => {
                if (rainbowSupported) {
                  void setEffect("rainbow");
                }
              }}
              title={
                !rainbowSupported
                  ? (keyboard?.rainbowReason ??
                    "Rainbow requires StartRainbow/GetRainbowSelected on root uxf-control-daemon")
                  : undefined
              }
              className="px-4 py-1.5 text-[12.5px] xl:text-[13px]"
            >
              Rainbow
            </Tab>
          </div>
        </div>

        {/* Inline notice if daemon or Acer DKMS unavailable */}
        {keyboardError && (() => {
          const isDkmsMissing =
            !daemonConnected && keyboardError.toLowerCase().includes("dkms");
          const useAmber = daemonConnected || isDkmsMissing;
          return (
            <Panel
              brackets={false}
              tone={useAmber ? "amber" : "red"}
              className={`uxf-expand-enter flex items-center gap-3 px-4 py-2 font-mono text-[12px] ${
                useAmber
                  ? "bg-[var(--uxf-badge-warn-bg)] text-[var(--uxf-accent-amber)]"
                  : "bg-[var(--uxf-badge-fail-bg)] text-[var(--uxf-accent-red)]"
              }`}
            >
              {!daemonConnected && (
                <StatusDot
                  tone={isDkmsMissing ? "amber" : "red"}
                  label={isDkmsMissing ? "DKMS UNAVAILABLE" : "DAEMON OFFLINE"}
                />
              )}
              <span className="truncate">{keyboardError}</span>
            </Panel>
          );
        })()}

        {/* Middle 3-Column Control Row: Sleep Timer | Color Backlight Wheel | Brightness */}
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(270px,1fr)_auto_minmax(270px,1fr)] xl:gap-10">
          {/* Left: Daemon-Owned Keyboard Sleep Timer */}
          <Panel className="w-full max-w-[340px] justify-self-center p-5 lg:justify-self-start">
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center gap-2 text-[15.5px] font-medium text-[var(--uxf-text-primary)]">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  className="h-4.5 w-4.5 text-[var(--uxf-text-secondary)]"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 12a9 9 0 1 0 3-6.7L3 8m0-4v4h4m5-1v5l3 2"
                  />
                </svg>
                <span>Keyboard Sleep Timer</span>
              </div>

              <div className="flex items-center gap-5 text-[13px]">
                <button
                  type="button"
                  disabled={!idleSupported}
                  onClick={() => commitSleepTimer(false)}
                  className={`flex items-center gap-2 transition-opacity duration-[var(--uxf-dur-micro)] ${
                    idleSupported ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                  }`}
                >
                  <span
                    className={`flex h-4.5 w-4.5 items-center justify-center rounded-none border transition-colors duration-[var(--uxf-dur-micro)] ${
                      !sleepEnabled
                        ? "border-[var(--uxf-accent-lime)] bg-[var(--uxf-accent-lime-bg)]"
                        : "border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-card-inner)]"
                    }`}
                  >
                    {!sleepEnabled && <span className="h-2.5 w-2.5 rounded-none bg-[var(--uxf-accent-lime)]" />}
                  </span>
                  <span className={!sleepEnabled ? "font-medium text-[var(--uxf-text-primary)]" : "text-[var(--uxf-text-muted)]"}>
                    Disable
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!idleSupported}
                  onClick={() => commitSleepTimer(true)}
                  className={`flex items-center gap-2 transition-opacity duration-[var(--uxf-dur-micro)] ${
                    idleSupported ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                  }`}
                >
                  <span
                    className={`flex h-4.5 w-4.5 items-center justify-center rounded-none border transition-colors duration-[var(--uxf-dur-micro)] ${
                      sleepEnabled
                        ? "border-[var(--uxf-accent-lime)] bg-[var(--uxf-accent-lime-bg)]"
                        : "border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-card-inner)]"
                    }`}
                  >
                    {sleepEnabled && <span className="h-2.5 w-2.5 rounded-none bg-[var(--uxf-accent-lime)]" />}
                  </span>
                  <span className={sleepEnabled ? "font-medium text-[var(--uxf-accent-lime)]" : "text-[var(--uxf-text-muted)]"}>
                    Enable
                  </span>
                </button>
              </div>

              <div className="flex items-end gap-2.5">
                <BracketedDigitBox
                  label="Hr"
                  value={timerDraft.hr}
                  max={23}
                  disabled={!idleSupported}
                  onChange={(hr) => setTimerDraft((d) => ({ ...d, hr }))}
                  onCommit={() => {
                    if (sleepEnabled) {
                      commitSleepTimer(true);
                    }
                  }}
                />
                <span className="pb-2.5 font-mono text-lg text-[var(--uxf-text-muted)]">:</span>
                <BracketedDigitBox
                  label="Min"
                  value={timerDraft.min}
                  max={59}
                  disabled={!idleSupported}
                  onChange={(min) => setTimerDraft((d) => ({ ...d, min }))}
                  onCommit={() => {
                    if (sleepEnabled) {
                      commitSleepTimer(true);
                    }
                  }}
                />
                <span className="pb-2.5 font-mono text-lg text-[var(--uxf-text-muted)]">:</span>
                <BracketedDigitBox
                  label="Sec"
                  value={timerDraft.sec}
                  max={59}
                  disabled={!idleSupported}
                  onChange={(sec) => setTimerDraft((d) => ({ ...d, sec }))}
                  onCommit={() => {
                    if (sleepEnabled) {
                      commitSleepTimer(true);
                    }
                  }}
                />
              </div>

              <span className="font-mono text-[12px] tabular-nums text-[var(--uxf-text-dim)]">
                {keyboard?.idleStatus ?? "Idle dimming off"}
              </span>
            </div>
          </Panel>

          {/* Center: Dynamic Color Backlight Wheel */}
          <div className="justify-self-center">
            <ColorBacklightWheel
              color={activeColor}
              colorHex={activeColorHex || rgbToHex([255, 0, 0])}
              disabled={!available}
              onSelectColor={(rgb, commit) => setColor(rgb, commit)}
            />
          </div>

          {/* Right: Continuous Hardware Brightness Slider */}
          <div className="flex w-full justify-center lg:justify-end">
            <ContinuousBrightnessSlider
              valueRaw={activeBrightnessRaw}
              targetRaw={activeBrightnessTarget}
              maxBrightness={maxBrightness}
              idleDimmed={keyboard?.idleDimmed ?? false}
              disabled={!available}
              onChange={(nextRaw, commit) => setBrightnessRaw(nextRaw, commit)}
              onToggleBacklight={() => void toggleBacklight()}
            />
          </div>
        </div>

        {/* Bottom Section: Visual Keyboard + Disabled Boot Lighting Checkbox */}
        <div className="flex flex-col gap-2">
          <KeyboardPreview />

          <div className="mx-auto flex w-full max-w-[1120px] justify-end">
            <button
              type="button"
              disabled={!bootSupported}
              aria-disabled={!bootSupported}
              title={
                keyboard?.bootEffectReason ??
                "Pre-boot lighting override is not supported on this platform"
              }
              className="flex cursor-not-allowed items-center gap-2 text-[12px] text-[var(--uxf-text-dim)] opacity-75"
            >
              <span className="h-3.5 w-3.5 rounded-none border border-[var(--uxf-border-card)] bg-[var(--uxf-bg-card)]" />
              <span>Boot Lighting Effect</span>
              <span className="font-mono text-[11px] text-[var(--uxf-text-dim)]">(Unsupported)</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
