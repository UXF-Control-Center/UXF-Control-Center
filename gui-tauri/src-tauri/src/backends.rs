use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum CapabilitySupport {
    Full,
    Partial,
    Unavailable,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FeatureCapability {
    pub support: CapabilitySupport,
    pub available: bool,
    pub backend: String,
    pub reason: Option<String>,
}

impl FeatureCapability {
    pub fn full(backend: impl Into<String>) -> Self {
        Self {
            support: CapabilitySupport::Full,
            available: true,
            backend: backend.into(),
            reason: None,
        }
    }

    pub fn partial(backend: impl Into<String>, reason: impl Into<String>) -> Self {
        Self {
            support: CapabilitySupport::Partial,
            available: true,
            backend: backend.into(),
            reason: Some(reason.into()),
        }
    }

    pub fn unavailable(backend: impl Into<String>, reason: impl Into<String>) -> Self {
        Self {
            support: CapabilitySupport::Unavailable,
            available: false,
            backend: backend.into(),
            reason: Some(reason.into()),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackendCapabilities {
    pub userspace_mode: bool,
    pub acer_dkms_available: bool,
    pub nvidia_available: bool,
    pub performance_modes: FeatureCapability,
    pub display_brightness: FeatureCapability,
    pub desktop_controls: FeatureCapability,
    pub battery_telemetry: FeatureCapability,
    pub thermal_telemetry: FeatureCapability,
    pub nvidia_telemetry: FeatureCapability,
    pub preferences: FeatureCapability,
    pub keyboard_backlight: FeatureCapability,
    pub fan_control: FeatureCapability,
    pub flexicharger: FeatureCapability,
}

pub struct ProbeEnvironment<'a> {
    pub dev_acer_io: &'a Path,
    pub kbd_backlight_dir: &'a Path,
    pub backlight_dir: &'a Path,
    pub power_supply_dir: &'a Path,
    pub hwmon_dir: &'a Path,
    pub proc_modules: &'a str,
    pub power_profiles_available: bool,
    pub nvidia_driver_present: bool,
    pub nvidia_gpu_name: Option<&'a str>,
}

pub struct StandardLinuxBackend;
pub struct NvidiaUserspaceBackend;
pub struct OptionalAcerDkmsBackend;

impl StandardLinuxBackend {
    pub fn has_backlight(backlight_dir: &Path) -> bool {
        let Ok(entries) = fs::read_dir(backlight_dir) else {
            return false;
        };
        entries.flatten().any(|entry| {
            let p = entry.path();
            p.join("brightness").exists() && p.join("max_brightness").exists()
        })
    }

    pub fn has_battery(power_supply_dir: &Path) -> bool {
        let Ok(entries) = fs::read_dir(power_supply_dir) else {
            return false;
        };
        entries.flatten().any(|entry| {
            let p = entry.path();
            fs::read_to_string(p.join("type"))
                .map(|t| t.trim().eq_ignore_ascii_case("battery"))
                .unwrap_or(false)
        })
    }

    pub fn has_thermal_hwmon(hwmon_dir: &Path) -> bool {
        let Ok(entries) = fs::read_dir(hwmon_dir) else {
            return false;
        };
        entries.flatten().any(|entry| {
            let p = entry.path();
            fs::read_to_string(p.join("name"))
                .map(|n| matches!(n.trim(), "coretemp" | "k10temp" | "nvme" | "acpitz"))
                .unwrap_or(false)
        })
    }
}

impl NvidiaUserspaceBackend {
    pub fn probe_driver_and_name() -> (bool, Option<String>) {
        let proc_modules = fs::read_to_string("/proc/modules").unwrap_or_default();
        let mod_loaded = proc_modules
            .lines()
            .filter_map(|line| line.split_whitespace().next())
            .any(|name| name == "nvidia");

        if !mod_loaded && !Path::new("/sys/module/nvidia").exists() {
            return (false, None);
        }

        let gpu_name = Command::new("nvidia-smi")
            .args(["--query-gpu=name", "--format=csv,noheader"])
            .output()
            .ok()
            .filter(|out| out.status.success())
            .and_then(|out| {
                String::from_utf8_lossy(&out.stdout)
                    .lines()
                    .next()
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
            });

        (true, gpu_name)
    }
}

impl OptionalAcerDkmsBackend {
    pub fn is_acer_io_present() -> bool {
        Path::new("/dev/acer_io").exists()
    }

    pub fn is_kbd_sysfs_present() -> bool {
        Path::new("/sys/class/leds/rgb:kbd_backlight/brightness").exists()
    }

    fn module_loaded(proc_modules: &str, module_name: &str) -> bool {
        proc_modules
            .lines()
            .filter_map(|line| line.split_whitespace().next())
            .any(|name| name == module_name)
    }
}

pub fn probe_capabilities_with_env(env: &ProbeEnvironment<'_>) -> BackendCapabilities {
    let acer_io_ok = env.dev_acer_io.exists();
    let kbd_sysfs_ok = env.kbd_backlight_dir.join("brightness").exists();
    let acer_mods_loaded = OptionalAcerDkmsBackend::module_loaded(env.proc_modules, "acer_io")
        && OptionalAcerDkmsBackend::module_loaded(env.proc_modules, "acer_acpi");
    let acer_dkms_available = acer_io_ok && acer_mods_loaded;

    let performance_modes = if env.power_profiles_available {
        FeatureCapability::full("StandardLinuxBackend (UPower.PowerProfiles)")
    } else {
        FeatureCapability::unavailable(
            "StandardLinuxBackend",
            "UPower PowerProfiles / tuned-ppd service unavailable",
        )
    };

    let display_brightness = if StandardLinuxBackend::has_backlight(env.backlight_dir) {
        FeatureCapability::full("StandardLinuxBackend (Mutter / logind / backlight)")
    } else {
        FeatureCapability::partial(
            "StandardLinuxBackend (Mutter / logind)",
            "Sysfs backlight device absent; relying on desktop compositor",
        )
    };

    let desktop_controls = FeatureCapability::full("StandardLinuxBackend (GNOME / PipeWire)");

    let battery_telemetry = if StandardLinuxBackend::has_battery(env.power_supply_dir) {
        FeatureCapability::full("StandardLinuxBackend (power_supply sysfs)")
    } else {
        FeatureCapability::unavailable(
            "StandardLinuxBackend",
            "No battery power_supply sysfs device detected",
        )
    };

    let thermal_telemetry = if StandardLinuxBackend::has_thermal_hwmon(env.hwmon_dir) {
        FeatureCapability::full("StandardLinuxBackend (hwmon sysfs)")
    } else {
        FeatureCapability::unavailable(
            "StandardLinuxBackend",
            "No standard hwmon thermal sensor detected",
        )
    };

    let nvidia_telemetry = if env.nvidia_driver_present {
        let label = match env.nvidia_gpu_name {
            Some(name) => format!("NvidiaUserspaceBackend ({name})"),
            None => "NvidiaUserspaceBackend (NVML / nvidia-smi)".to_string(),
        };
        FeatureCapability::full(label)
    } else {
        FeatureCapability::unavailable(
            "NvidiaUserspaceBackend",
            "NVIDIA kernel driver not loaded or GPU unavailable",
        )
    };

    let preferences = if acer_dkms_available {
        FeatureCapability::full("StandardLinuxBackend + OptionalAcerDkmsBackend")
    } else {
        FeatureCapability::partial(
            "StandardLinuxBackend (GNOME / uinput)",
            "Desktop & input toggles active; EC hardware kill switches require Acer DKMS",
        )
    };

    let keyboard_backlight = if kbd_sysfs_ok && acer_dkms_available {
        FeatureCapability::full("OptionalAcerDkmsBackend (rgb:kbd_backlight)")
    } else if !kbd_sysfs_ok {
        FeatureCapability::unavailable(
            "OptionalAcerDkmsBackend",
            "Unavailable without Acer DKMS modules (acer_keyboard, acer_acpi)",
        )
    } else {
        FeatureCapability::unavailable(
            "OptionalAcerDkmsBackend",
            "Unavailable without /dev/acer_io and Acer DKMS daemon",
        )
    };

    let fan_control = if acer_dkms_available {
        FeatureCapability::full("OptionalAcerDkmsBackend (/dev/acer_io)")
    } else {
        FeatureCapability::unavailable(
            "OptionalAcerDkmsBackend",
            "Unavailable without Acer DKMS modules (/dev/acer_io absent)",
        )
    };

    let flexicharger = if acer_dkms_available {
        FeatureCapability::full("OptionalAcerDkmsBackend (/dev/acer_io)")
    } else {
        FeatureCapability::unavailable(
            "OptionalAcerDkmsBackend",
            "Unavailable without Acer DKMS modules (/dev/acer_io absent)",
        )
    };

    BackendCapabilities {
        userspace_mode: !acer_dkms_available,
        acer_dkms_available,
        nvidia_available: env.nvidia_driver_present,
        performance_modes,
        display_brightness,
        desktop_controls,
        battery_telemetry,
        thermal_telemetry,
        nvidia_telemetry,
        preferences,
        keyboard_backlight,
        fan_control,
        flexicharger,
    }
}

pub fn probe_live_capabilities() -> BackendCapabilities {
    let proc_modules = fs::read_to_string("/proc/modules").unwrap_or_default();
    let power_profiles_available = zbus::blocking::Connection::system()
        .and_then(|conn| {
            zbus::blocking::Proxy::new(
                &conn,
                "org.freedesktop.UPower.PowerProfiles",
                "/org/freedesktop/UPower/PowerProfiles",
                "org.freedesktop.DBus.Properties",
            )
            .and_then(|p| {
                p.call::<_, _, std::collections::HashMap<String, zbus::zvariant::OwnedValue>>(
                    "GetAll",
                    &("org.freedesktop.UPower.PowerProfiles",),
                )
            })
        })
        .is_ok();
    let (nvidia_driver_present, nvidia_gpu_name) = NvidiaUserspaceBackend::probe_driver_and_name();

    probe_capabilities_with_env(&ProbeEnvironment {
        dev_acer_io: Path::new("/dev/acer_io"),
        kbd_backlight_dir: Path::new("/sys/class/leds/rgb:kbd_backlight"),
        backlight_dir: Path::new("/sys/class/backlight"),
        power_supply_dir: Path::new("/sys/class/power_supply"),
        hwmon_dir: Path::new("/sys/class/hwmon"),
        proc_modules: &proc_modules,
        power_profiles_available,
        nvidia_driver_present,
        nvidia_gpu_name: nvidia_gpu_name.as_deref(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn probe_userspace_mode_when_acer_dkms_missing_and_nvidia_present() {
        let base = std::env::temp_dir().join(format!("uxf_cap_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let backlight = base.join("backlight/intel_backlight");
        let bat = base.join("power_supply/BAT0");
        let hwmon = base.join("hwmon/hwmon0");
        fs::create_dir_all(&backlight).unwrap();
        fs::create_dir_all(&bat).unwrap();
        fs::create_dir_all(&hwmon).unwrap();
        fs::write(backlight.join("brightness"), "100\n").unwrap();
        fs::write(backlight.join("max_brightness"), "255\n").unwrap();
        fs::write(bat.join("type"), "Battery\n").unwrap();
        fs::write(hwmon.join("name"), "coretemp\n").unwrap();

        let caps = probe_capabilities_with_env(&ProbeEnvironment {
            dev_acer_io: &base.join("dev/acer_io"),
            kbd_backlight_dir: &base.join("leds/rgb:kbd_backlight"),
            backlight_dir: &base.join("backlight"),
            power_supply_dir: &base.join("power_supply"),
            hwmon_dir: &base.join("hwmon"),
            proc_modules: "nvidia 18178048 73 - Live 0x0\n",
            power_profiles_available: true,
            nvidia_driver_present: true,
            nvidia_gpu_name: Some("NVIDIA GeForce RTX 3050 Laptop GPU"),
        });

        assert!(caps.userspace_mode);
        assert!(!caps.acer_dkms_available);
        assert!(caps.nvidia_available);
        assert_eq!(caps.performance_modes.support, CapabilitySupport::Full);
        assert_eq!(caps.display_brightness.support, CapabilitySupport::Full);
        assert_eq!(caps.battery_telemetry.support, CapabilitySupport::Full);
        assert_eq!(caps.thermal_telemetry.support, CapabilitySupport::Full);
        assert_eq!(caps.nvidia_telemetry.support, CapabilitySupport::Full);
        assert_eq!(caps.preferences.support, CapabilitySupport::Partial);
        assert_eq!(caps.keyboard_backlight.support, CapabilitySupport::Unavailable);
        assert_eq!(caps.fan_control.support, CapabilitySupport::Unavailable);
        assert_eq!(caps.flexicharger.support, CapabilitySupport::Unavailable);

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn probe_missing_nvidia_and_missing_sysfs_gracefully() {
        let base = std::env::temp_dir().join(format!("uxf_cap_empty_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();

        let caps = probe_capabilities_with_env(&ProbeEnvironment {
            dev_acer_io: &base.join("dev/acer_io"),
            kbd_backlight_dir: &base.join("leds/rgb:kbd_backlight"),
            backlight_dir: &base.join("missing_backlight"),
            power_supply_dir: &base.join("missing_ps"),
            hwmon_dir: &base.join("missing_hwmon"),
            proc_modules: "",
            power_profiles_available: false,
            nvidia_driver_present: false,
            nvidia_gpu_name: None,
        });

        assert!(caps.userspace_mode);
        assert!(!caps.nvidia_available);
        assert_eq!(caps.performance_modes.support, CapabilitySupport::Unavailable);
        assert_eq!(caps.display_brightness.support, CapabilitySupport::Partial);
        assert_eq!(caps.battery_telemetry.support, CapabilitySupport::Unavailable);
        assert_eq!(caps.thermal_telemetry.support, CapabilitySupport::Unavailable);
        assert_eq!(caps.nvidia_telemetry.support, CapabilitySupport::Unavailable);
        assert_eq!(caps.fan_control.support, CapabilitySupport::Unavailable);

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn probe_full_mode_when_acer_dkms_and_sysfs_present() {
        let base = std::env::temp_dir().join(format!("uxf_cap_dkms_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let dev_io = base.join("dev/acer_io");
        let kbd = base.join("leds/rgb:kbd_backlight");
        fs::create_dir_all(dev_io.parent().unwrap()).unwrap();
        fs::create_dir_all(&kbd).unwrap();
        fs::write(&dev_io, "").unwrap();
        fs::write(kbd.join("brightness"), "128\n").unwrap();

        let caps = probe_capabilities_with_env(&ProbeEnvironment {
            dev_acer_io: &dev_io,
            kbd_backlight_dir: &kbd,
            backlight_dir: &base,
            power_supply_dir: &base,
            hwmon_dir: &base,
            proc_modules: "acer_keyboard 16384 0 - Live 0x0\nacer_acpi 32768 1 acer_keyboard, Live 0x0\nacer_io 16384 0 - Live 0x0\n",
            power_profiles_available: true,
            nvidia_driver_present: false,
            nvidia_gpu_name: None,
        });

        assert!(!caps.userspace_mode);
        assert!(caps.acer_dkms_available);
        assert_eq!(caps.keyboard_backlight.support, CapabilitySupport::Full);
        assert_eq!(caps.fan_control.support, CapabilitySupport::Full);
        assert_eq!(caps.flexicharger.support, CapabilitySupport::Full);
        assert_eq!(caps.preferences.support, CapabilitySupport::Full);

        let _ = fs::remove_dir_all(&base);
    }
}
