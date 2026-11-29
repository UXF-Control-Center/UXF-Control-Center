use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use zbus::blocking::fdo::DBusProxy;
use zbus::blocking::{Connection as BlockingConnection, MessageIterator, Proxy as BlockingProxy};
use zbus::message::Type as MessageType;
use zbus::zvariant::{OwnedValue, Value};
use zbus::MatchRule;

pub const POWER_PROFILE_CHANGED_EVENT: &str = "power-profile-changed";

const DBUS_CALL_TIMEOUT: Duration = Duration::from_secs(2);
const DBUS_PROPS_IFACE: &str = "org.freedesktop.DBus.Properties";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PowerProfileEndpoint {
    pub dest: &'static str,
    pub path: &'static str,
    pub iface: &'static str,
    pub backend_id: &'static str,
}

pub const ENDPOINTS: [PowerProfileEndpoint; 2] = [
    PowerProfileEndpoint {
        dest: "org.freedesktop.UPower.PowerProfiles",
        path: "/org/freedesktop/UPower/PowerProfiles",
        iface: "org.freedesktop.UPower.PowerProfiles",
        backend_id: "upower-power-profiles",
    },
    PowerProfileEndpoint {
        dest: "net.hadess.PowerProfiles",
        path: "/net/hadess/PowerProfiles",
        iface: "net.hadess.PowerProfiles",
        backend_id: "hadess-power-profiles",
    },
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileHoldInfo {
    pub profile: String,
    pub reason: String,
    pub application_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PowerProfileState {
    pub available: bool,
    pub active_profile: Option<String>,
    pub available_profiles: Vec<String>,
    pub performance_supported: bool,
    pub balanced_supported: bool,
    pub power_saver_supported: bool,
    pub performance_degraded: Option<String>,
    pub active_holds: Vec<ProfileHoldInfo>,
    pub backend: String,
    pub error: Option<String>,
}

impl PowerProfileState {
    pub fn unavailable(err: impl Into<String>) -> Self {
        Self {
            available: false,
            active_profile: None,
            available_profiles: Vec::new(),
            performance_supported: false,
            balanced_supported: false,
            power_saver_supported: false,
            performance_degraded: None,
            active_holds: Vec::new(),
            backend: "unavailable".into(),
            error: Some(err.into()),
        }
    }
}

pub fn normalize_profile_name(raw: &str) -> Option<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "performance" => Some("performance"),
        "balanced" | "balance" => Some("balanced"),
        "power-saver" | "power_saver" | "power saving" | "powersaver" | "quiet" => {
            Some("power-saver")
        }
        _ => None,
    }
}

pub fn format_profile_label(profile: &str) -> &'static str {
    match profile {
        "performance" => "Performance",
        "balanced" => "Balanced",
        "power-saver" => "Power Saving",
        _ => "Unknown",
    }
}

fn owned_value_as_string(v: &OwnedValue) -> Option<String> {
    <&str>::try_from(v).ok().map(ToOwned::to_owned)
}

fn extract_profile_dicts(value: &OwnedValue) -> Vec<HashMap<String, OwnedValue>> {
    if let Ok(entries) = Vec::<HashMap<String, OwnedValue>>::try_from(value.clone()) {
        return entries;
    }
    Vec::new()
}

pub fn parse_power_profiles_properties(
    props: &HashMap<String, OwnedValue>,
    backend_id: &str,
) -> PowerProfileState {
    let active_profile = props
        .get("ActiveProfile")
        .and_then(owned_value_as_string)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let mut available_profiles: Vec<String> = Vec::new();
    if let Some(raw_profiles) = props.get("Profiles") {
        for entry in extract_profile_dicts(raw_profiles) {
            if let Some(name) = entry.get("Profile").and_then(owned_value_as_string) {
                let clean = name.trim().to_string();
                if !clean.is_empty() && !available_profiles.contains(&clean) {
                    available_profiles.push(clean);
                }
            }
        }
    }

    let performance_supported = available_profiles.iter().any(|p| p == "performance");
    let balanced_supported = available_profiles.iter().any(|p| p == "balanced");
    let power_saver_supported = available_profiles.iter().any(|p| p == "power-saver");

    let performance_degraded = props
        .get("PerformanceDegraded")
        .and_then(owned_value_as_string)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let mut active_holds = Vec::new();
    if let Some(raw_holds) = props.get("ActiveProfileHolds") {
        for entry in extract_profile_dicts(raw_holds) {
            let profile = entry
                .get("Profile")
                .and_then(owned_value_as_string)
                .unwrap_or_default();
            if profile.is_empty() {
                continue;
            }
            let reason = entry
                .get("Reason")
                .and_then(owned_value_as_string)
                .unwrap_or_default();
            let application_id = entry
                .get("ApplicationId")
                .and_then(owned_value_as_string)
                .unwrap_or_default();
            active_holds.push(ProfileHoldInfo {
                profile,
                reason,
                application_id,
            });
        }
    }

    if available_profiles.is_empty() && active_profile.is_none() {
        return PowerProfileState::unavailable(
            "Power-profile service returned no profiles or active profile state",
        );
    }

    PowerProfileState {
        available: true,
        active_profile,
        available_profiles,
        performance_supported,
        balanced_supported,
        power_saver_supported,
        performance_degraded,
        active_holds,
        backend: backend_id.into(),
        error: None,
    }
}

pub fn validate_profile_switch_request(
    state: &PowerProfileState,
    requested: &str,
) -> Result<&'static str, String> {
    let normalized = normalize_profile_name(requested)
        .ok_or_else(|| format!("Unsupported power profile requested: {requested}"))?;

    if !state.available {
        return Err(state
            .error
            .clone()
            .unwrap_or_else(|| "System power-profile service is unavailable".into()));
    }

    let supported = match normalized {
        "performance" => state.performance_supported,
        "balanced" => state.balanced_supported,
        "power-saver" => state.power_saver_supported,
        _ => false,
    };

    if !supported {
        return Err(format!(
            "{} power mode is not supported on this system",
            format_profile_label(normalized)
        ));
    }

    Ok(normalized)
}

fn open_system_connection() -> Result<BlockingConnection, String> {
    zbus::blocking::connection::Builder::system()
        .and_then(|b| b.method_timeout(DBUS_CALL_TIMEOUT).build())
        .map_err(|e| format!("Failed to connect to System D-Bus: {e}"))
}

fn query_endpoint(
    conn: &BlockingConnection,
    endpoint: PowerProfileEndpoint,
) -> Result<PowerProfileState, String> {
    let proxy = BlockingProxy::new(conn, endpoint.dest, endpoint.path, DBUS_PROPS_IFACE)
        .map_err(|e| format!("Failed to create proxy for {}: {e}", endpoint.dest))?;

    let props: HashMap<String, OwnedValue> = proxy
        .call("GetAll", &(endpoint.iface,))
        .map_err(|e| format!("GetAll({}) failed: {e}", endpoint.iface))?;

    Ok(parse_power_profiles_properties(&props, endpoint.backend_id))
}

fn resolve_and_query_with_conn(
    conn: &BlockingConnection,
) -> Result<(PowerProfileEndpoint, PowerProfileState), String> {
    let owned_endpoints: Vec<PowerProfileEndpoint> = if let Ok(dbus_proxy) = DBusProxy::new(conn) {
        ENDPOINTS
            .iter()
            .copied()
            .filter(|ep| {
                dbus_proxy
                    .name_has_owner(ep.dest.try_into().unwrap())
                    .unwrap_or(false)
            })
            .collect()
    } else {
        Vec::new()
    };

    // Prefer an already-running owner; if none running yet, attempt standard D-Bus activation order.
    let candidates: &[PowerProfileEndpoint] = if owned_endpoints.is_empty() {
        &ENDPOINTS
    } else {
        &owned_endpoints
    };

    let mut errors = Vec::new();
    for &endpoint in candidates {
        match query_endpoint(conn, endpoint) {
            Ok(state) if state.available => return Ok((endpoint, state)),
            Ok(state) => {
                if let Some(err) = state.error {
                    errors.push(err);
                }
            }
            Err(err) => errors.push(err),
        }
    }

    Err(if errors.is_empty() {
        "System power-profile service (tuned-ppd / power-profiles-daemon) unavailable".into()
    } else {
        errors.join("; ")
    })
}

fn query_power_profile_with_conn(conn: Option<&BlockingConnection>) -> PowerProfileState {
    let owned;
    let active_conn = match conn {
        Some(c) => c,
        None => match open_system_connection() {
            Ok(c) => {
                owned = c;
                &owned
            }
            Err(err) => return PowerProfileState::unavailable(err),
        },
    };

    match resolve_and_query_with_conn(active_conn) {
        Ok((_, state)) => state,
        Err(err) => PowerProfileState::unavailable(err),
    }
}

fn set_active_profile_on_endpoint(
    conn: &BlockingConnection,
    endpoint: PowerProfileEndpoint,
    profile: &str,
) -> Result<(), String> {
    let props_proxy = BlockingProxy::new(conn, endpoint.dest, endpoint.path, DBUS_PROPS_IFACE)
        .map_err(|e| format!("Failed to create D-Bus Properties proxy: {e}"))?;

    let val = Value::from(profile);
    if let Err(err) = props_proxy.call::<_, _, ()>("Set", &(endpoint.iface, "ActiveProfile", &val))
    {
        // Defensive fallback in case an alternative PPD bridge exposes SetActiveProfile directly.
        let iface_proxy = BlockingProxy::new(conn, endpoint.dest, endpoint.path, endpoint.iface)
            .map_err(|_| format!("Failed to set ActiveProfile to '{profile}': {err}"))?;
        iface_proxy
            .call::<_, _, ()>("SetActiveProfile", &(profile,))
            .map_err(|fallback_err| {
                format!("Failed to switch power profile to '{profile}': {err} ({fallback_err})")
            })?;
    }

    Ok(())
}

pub struct PowerProfilesManager {
    state: Arc<RwLock<PowerProfileState>>,
    set_lock: Mutex<()>,
    stop: Arc<AtomicBool>,
}

impl PowerProfilesManager {
    #[cfg(test)]
    pub fn new() -> Arc<Self> {
        let initial = query_power_profile_with_conn(None);
        Arc::new(Self {
            state: Arc::new(RwLock::new(initial)),
            set_lock: Mutex::new(()),
            stop: Arc::new(AtomicBool::new(false)),
        })
    }

    pub fn new_deferred() -> Arc<Self> {
        Arc::new(Self {
            state: Arc::new(RwLock::new(PowerProfileState::unavailable(
                "Initializing power profiles...",
            ))),
            set_lock: Mutex::new(()),
            stop: Arc::new(AtomicBool::new(false)),
        })
    }

    #[cfg(test)]
    pub fn new_mock(initial: PowerProfileState) -> Arc<Self> {
        Arc::new(Self {
            state: Arc::new(RwLock::new(initial)),
            set_lock: Mutex::new(()),
            stop: Arc::new(AtomicBool::new(true)),
        })
    }

    #[cfg(test)]
    pub fn snapshot(&self) -> PowerProfileState {
        self.state
            .read()
            .map(|g| g.clone())
            .unwrap_or_else(|_| PowerProfileState::unavailable("Power profile state lock poisoned"))
    }

    pub fn refresh_state(&self) -> PowerProfileState {
        let next = query_power_profile_with_conn(None);
        if let Ok(mut guard) = self.state.write() {
            *guard = next.clone();
        }
        next
    }

    pub fn set_active_profile(&self, requested: &str) -> Result<PowerProfileState, String> {
        let _lock = self
            .set_lock
            .lock()
            .map_err(|_| "Power profile lock poisoned".to_string())?;

        let conn = open_system_connection()?;
        let (endpoint, current) = match resolve_and_query_with_conn(&conn) {
            Ok(pair) => pair,
            Err(err) => {
                let unavailable = PowerProfileState::unavailable(err.clone());
                if let Ok(mut guard) = self.state.write() {
                    *guard = unavailable;
                }
                return Err(err);
            }
        };

        let normalized = validate_profile_switch_request(&current, requested)?;
        set_active_profile_on_endpoint(&conn, endpoint, normalized)?;

        // Always re-query authoritative system state (never trust optimistic request blindly).
        let updated = query_endpoint(&conn, endpoint)
            .unwrap_or_else(|e| PowerProfileState::unavailable(e));

        if let Ok(mut guard) = self.state.write() {
            *guard = updated.clone();
        }

        if !updated.available {
            return Err(updated
                .error
                .clone()
                .unwrap_or_else(|| "Power-profile service became unavailable".into()));
        }

        Ok(updated)
    }

    pub fn start_event_watchers(self: &Arc<Self>, app: AppHandle) {
        {
            let mgr = Arc::clone(self);
            let app_init = app.clone();
            let _ = thread::Builder::new()
                .name("uxf-power-init".into())
                .spawn(move || {
                    let initial = mgr.refresh_state();
                    let _ = app_init.emit(POWER_PROFILE_CHANGED_EVENT, initial);
                });
        }

        self.spawn_dbus_watcher(app);
    }

    fn spawn_dbus_watcher(self: &Arc<Self>, app: AppHandle) {
        let state = Arc::clone(&self.state);
        let stop = Arc::clone(&self.stop);

        let _ = thread::Builder::new()
            .name("uxf-power-watch".into())
            .spawn(move || {
                while !stop.load(Ordering::Relaxed) {
                    let Ok(watch_conn) = open_system_connection() else {
                        thread::sleep(Duration::from_secs(2));
                        continue;
                    };

                    {
                        let Ok(dbus_proxy) = DBusProxy::new(&watch_conn) else {
                            thread::sleep(Duration::from_secs(2));
                            continue;
                        };

                        let rules = [
                            MatchRule::builder()
                                .msg_type(MessageType::Signal)
                                .interface(DBUS_PROPS_IFACE)
                                .and_then(|b| b.member("PropertiesChanged"))
                                .and_then(|b| b.path("/org/freedesktop/UPower/PowerProfiles"))
                                .ok()
                                .map(|b| b.build()),
                            MatchRule::builder()
                                .msg_type(MessageType::Signal)
                                .interface(DBUS_PROPS_IFACE)
                                .and_then(|b| b.member("PropertiesChanged"))
                                .and_then(|b| b.path("/net/hadess/PowerProfiles"))
                                .ok()
                                .map(|b| b.build()),
                            MatchRule::builder()
                                .msg_type(MessageType::Signal)
                                .interface("org.freedesktop.DBus")
                                .and_then(|b| b.member("NameOwnerChanged"))
                                .and_then(|b| b.arg(0, "org.freedesktop.UPower.PowerProfiles"))
                                .ok()
                                .map(|b| b.build()),
                            MatchRule::builder()
                                .msg_type(MessageType::Signal)
                                .interface("org.freedesktop.DBus")
                                .and_then(|b| b.member("NameOwnerChanged"))
                                .and_then(|b| b.arg(0, "net.hadess.PowerProfiles"))
                                .ok()
                                .map(|b| b.build()),
                            MatchRule::builder()
                                .msg_type(MessageType::Signal)
                                .interface("org.freedesktop.login1.Manager")
                                .and_then(|b| b.member("PrepareForSleep"))
                                .ok()
                                .map(|b| b.build()),
                        ];

                        for rule in rules.into_iter().flatten() {
                            let _ = dbus_proxy.add_match_rule(rule);
                        }
                    }

                    let mut query_conn = open_system_connection().ok();
                    let iter = MessageIterator::from(watch_conn);

                    for msg_res in iter {
                        if stop.load(Ordering::Relaxed) {
                            break;
                        }
                        let Ok(msg) = msg_res else {
                            // Signal stream dropped; break inner loop to reconnect cleanly.
                            break;
                        };
                        let header = msg.header();
                        let path = header.path().map(|p| p.as_str()).unwrap_or("");
                        let member = header.member().map(|m| m.as_str()).unwrap_or("");

                        let relevant = match member {
                            "PropertiesChanged" => {
                                path == "/org/freedesktop/UPower/PowerProfiles"
                                    || path == "/net/hadess/PowerProfiles"
                            }
                            "NameOwnerChanged" => true,
                            "PrepareForSleep" => {
                                // Only re-sync on resume (`active == false`), avoiding sleep noise.
                                msg.body().deserialize::<bool>().map(|going_to_sleep| !going_to_sleep).unwrap_or(true)
                            }
                            _ => false,
                        };

                        if !relevant {
                            continue;
                        }

                        if query_conn.is_none() {
                            query_conn = open_system_connection().ok();
                        }
                        let mut next = query_power_profile_with_conn(query_conn.as_ref());
                        if !next.available {
                            // Reconnect query socket once in case system D-Bus or daemon restarted.
                            query_conn = open_system_connection().ok();
                            next = query_power_profile_with_conn(query_conn.as_ref());
                        }

                        let changed = if let Ok(mut guard) = state.write() {
                            if *guard != next {
                                *guard = next.clone();
                                true
                            } else {
                                false
                            }
                        } else {
                            false
                        };

                        if changed {
                            let _ = app.emit(POWER_PROFILE_CHANGED_EVENT, next);
                        }
                    }

                    if !stop.load(Ordering::Relaxed) {
                        thread::sleep(Duration::from_secs(1));
                    }
                }
            });
    }
}

impl Drop for PowerProfilesManager {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use zbus::zvariant::Value;

    fn make_profile_list(names: &[&str]) -> OwnedValue {
        let dicts: Vec<HashMap<String, OwnedValue>> = names
            .iter()
            .map(|name| {
                let mut m = HashMap::new();
                m.insert(
                    "Profile".to_string(),
                    OwnedValue::from(zbus::zvariant::Str::from(*name)),
                );
                m.insert(
                    "Driver".to_string(),
                    OwnedValue::from(zbus::zvariant::Str::from("tuned")),
                );
                m
            })
            .collect();
        OwnedValue::try_from(Value::from(dicts)).expect("valid profile array")
    }

    #[test]
    fn maps_three_profile_names_bidirectionally() {
        assert_eq!(normalize_profile_name("Performance"), Some("performance"));
        assert_eq!(normalize_profile_name("performance"), Some("performance"));
        assert_eq!(normalize_profile_name("Balanced"), Some("balanced"));
        assert_eq!(normalize_profile_name("balanced"), Some("balanced"));
        assert_eq!(normalize_profile_name("Power Saving"), Some("power-saver"));
        assert_eq!(normalize_profile_name("power-saver"), Some("power-saver"));
        assert_eq!(normalize_profile_name("invalid-mode"), None);

        assert_eq!(format_profile_label("performance"), "Performance");
        assert_eq!(format_profile_label("balanced"), "Balanced");
        assert_eq!(format_profile_label("power-saver"), "Power Saving");
    }

    #[test]
    fn parses_upower_power_profiles_and_detects_missing_performance() {
        let mut props: HashMap<String, OwnedValue> = HashMap::new();
        props.insert(
            "ActiveProfile".into(),
            OwnedValue::from(zbus::zvariant::Str::from("balanced")),
        );
        props.insert("Profiles".into(), make_profile_list(&["power-saver", "balanced"]));
        props.insert(
            "PerformanceDegraded".into(),
            OwnedValue::from(zbus::zvariant::Str::from("")),
        );

        let parsed = parse_power_profiles_properties(&props, "upower-power-profiles");
        assert!(parsed.available);
        assert_eq!(parsed.active_profile.as_deref(), Some("balanced"));
        assert!(!parsed.performance_supported);
        assert!(parsed.balanced_supported);
        assert!(parsed.power_saver_supported);
        assert!(parsed.performance_degraded.is_none());

        let err = validate_profile_switch_request(&parsed, "performance").unwrap_err();
        assert!(err.contains("not supported"));
        assert_eq!(
            validate_profile_switch_request(&parsed, "power-saver"),
            Ok("power-saver")
        );
    }

    #[test]
    fn parses_degraded_performance_and_active_holds() {
        let mut props: HashMap<String, OwnedValue> = HashMap::new();
        props.insert(
            "ActiveProfile".into(),
            OwnedValue::from(zbus::zvariant::Str::from("power-saver")),
        );
        props.insert(
            "Profiles".into(),
            make_profile_list(&["power-saver", "balanced", "performance"]),
        );
        props.insert(
            "PerformanceDegraded".into(),
            OwnedValue::from(zbus::zvariant::Str::from("high-operating-temperature")),
        );

        let hold_map = {
            let mut m = HashMap::new();
            m.insert(
                "Profile".to_string(),
                OwnedValue::from(zbus::zvariant::Str::from("power-saver")),
            );
            m.insert(
                "Reason".to_string(),
                OwnedValue::from(zbus::zvariant::Str::from("Low battery level")),
            );
            m.insert(
                "ApplicationId".to_string(),
                OwnedValue::from(zbus::zvariant::Str::from("org.gnome.SettingsDaemon.Power")),
            );
            m
        };
        let holds_val =
            OwnedValue::try_from(Value::from(vec![hold_map])).expect("valid holds array");
        props.insert("ActiveProfileHolds".into(), holds_val);

        let parsed = parse_power_profiles_properties(&props, "upower-power-profiles");
        assert!(parsed.available);
        assert_eq!(parsed.active_profile.as_deref(), Some("power-saver"));
        assert!(parsed.performance_supported);
        assert_eq!(
            parsed.performance_degraded.as_deref(),
            Some("high-operating-temperature")
        );
        assert_eq!(parsed.active_holds.len(), 1);
        assert_eq!(parsed.active_holds[0].profile, "power-saver");
        assert_eq!(parsed.active_holds[0].reason, "Low battery level");
    }

    #[test]
    fn unavailable_service_rejects_switch_cleanly_without_panic() {
        let state = PowerProfileState::unavailable("org.freedesktop.DBus.Error.ServiceUnknown");
        assert!(!state.available);
        let mgr = PowerProfilesManager::new_mock(state.clone());
        let snap = mgr.snapshot();
        assert!(!snap.available);
        assert!(snap.active_profile.is_none());

        let err = validate_profile_switch_request(&state, "balanced").unwrap_err();
        assert!(err.contains("ServiceUnknown"));
    }

    #[test]
    fn read_only_live_tuned_ppd_probe_succeeds() {
        let mgr = PowerProfilesManager::new();
        let snap = mgr.snapshot();
        assert!(
            snap.available,
            "Expected live tuned-ppd/power-profiles-daemon D-Bus interface to respond: {:?}",
            snap.error
        );
        assert!(snap.balanced_supported);
        assert!(snap.power_saver_supported);
        assert!(snap.active_profile.is_some());
    }

    #[test]
    #[ignore = "temporarily switches live system power profile via tuned-ppd and restores original"]
    fn live_power_profile_round_trip_with_tuned_ppd() {
        let mgr = PowerProfilesManager::new();
        let orig = mgr.snapshot();
        assert!(orig.available);
        let orig_profile = orig
            .active_profile
            .clone()
            .expect("ActiveProfile should be set");

        struct Restore(String);
        impl Drop for Restore {
            fn drop(&mut self) {
                if let Ok(conn) = open_system_connection() {
                    if let Ok((ep, _)) = resolve_and_query_with_conn(&conn) {
                        let _ = set_active_profile_on_endpoint(&conn, ep, &self.0);
                    }
                }
            }
        }
        let _restore = Restore(orig_profile.clone());

        let after_saver = mgr.set_active_profile("power-saver").unwrap();
        assert_eq!(after_saver.active_profile.as_deref(), Some("power-saver"));

        let after_bal = mgr.set_active_profile("balanced").unwrap();
        assert_eq!(after_bal.active_profile.as_deref(), Some("balanced"));

        if orig.performance_supported {
            let after_perf = mgr.set_active_profile("performance").unwrap();
            assert_eq!(after_perf.active_profile.as_deref(), Some("performance"));
        }

        let restored = mgr.set_active_profile(&orig_profile).unwrap();
        assert_eq!(restored.active_profile.as_deref(), Some(orig_profile.as_str()));
    }

    #[test]
    #[ignore = "verifies PropertiesChanged D-Bus signal firing on System Bus when profile switches; restores original profile"]
    fn live_dbus_signal_received_on_external_profile_change() {
        let watch_conn = open_system_connection().expect("watch system bus");
        let dbus_proxy = DBusProxy::new(&watch_conn).expect("dbus proxy");
        let rule = MatchRule::builder()
            .msg_type(MessageType::Signal)
            .interface(DBUS_PROPS_IFACE)
            .and_then(|b| b.member("PropertiesChanged"))
            .and_then(|b| b.path("/org/freedesktop/UPower/PowerProfiles"))
            .expect("rule builder")
            .build();
        dbus_proxy.add_match_rule(rule).expect("add match rule");
        let mut iter = MessageIterator::from(watch_conn);

        let mgr = PowerProfilesManager::new();
        let orig = mgr.snapshot();
        assert!(orig.available);
        let orig_profile = orig
            .active_profile
            .clone()
            .expect("ActiveProfile should exist");

        struct Restore(String);
        impl Drop for Restore {
            fn drop(&mut self) {
                if let Ok(conn) = open_system_connection() {
                    if let Ok((ep, _)) = resolve_and_query_with_conn(&conn) {
                        let _ = set_active_profile_on_endpoint(&conn, ep, &self.0);
                    }
                }
            }
        }
        let _restore = Restore(orig_profile.clone());

        let target = if orig_profile == "balanced" {
            "power-saver"
        } else {
            "balanced"
        };

        // Simulate external GNOME / tuned-ppd change over a separate connection
        let ext_conn = open_system_connection().expect("external conn");
        let (ep, _) = resolve_and_query_with_conn(&ext_conn).expect("endpoint");
        set_active_profile_on_endpoint(&ext_conn, ep, target).expect("switch target");

        let mut saw_target = false;
        let deadline = std::time::Instant::now() + Duration::from_secs(3);
        while std::time::Instant::now() < deadline {
            if let Some(Ok(msg)) = iter.next() {
                if msg
                    .header()
                    .path()
                    .map(|p| p.as_str() == "/org/freedesktop/UPower/PowerProfiles")
                    .unwrap_or(false)
                {
                    let refreshed = mgr.refresh_state();
                    if refreshed.active_profile.as_deref() == Some(target) {
                        saw_target = true;
                        break;
                    }
                }
            }
        }
        assert!(
            saw_target,
            "Expected PropertiesChanged signal and refreshed ActiveProfile == {target}"
        );
    }
}
