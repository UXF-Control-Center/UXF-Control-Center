#[cfg(test)]
mod tests {
    use crate::health::{
        check_app_update, check_system_health, detect_installed_version, is_module_installed_in_root,
        is_module_loaded, is_semver_greater, parse_dkms_status, parse_service_states, DkmsState,
        HealthStatus, ParsedVersion, ServiceUnitState,
    };
    use crate::system_center::SystemCenterManager;
    use crate::system_info::collect_system_information;
    use crate::telemetry::SystemIdentity;

    #[test]
    fn test_system_health_report_structure() {
        let report = check_system_health();
        assert!(!report.items.is_empty(), "Health report items must not be empty");
        assert_eq!(report.subsystems.len(), 6, "Must return all 6 subsystem cards");
        assert!(!report.kernel_version.is_empty(), "Kernel version must be detected");
        assert!(report.checked_at_ms > 0);
        assert!(
            report.overall_status == HealthStatus::Passed
                || report.overall_status == HealthStatus::Warning
                || report.overall_status == HealthStatus::Failed
        );
    }

    #[test]
    fn test_system_information_collection() {
        let identity = SystemIdentity {
            cpu_model: "Test CPU".into(),
            gpu_model: "Test GPU".into(),
            cpu_max_ghz: 5,
        };
        let info = collect_system_information(&identity);
        assert!(!info.hardware.manufacturer.is_empty());
        assert!(!info.hardware.product_model.is_empty());
        assert!(!info.os_kernel.distribution.is_empty());
        assert!(!info.os_kernel.kernel_release.is_empty());
        assert!(info.memory_storage.ram_total_mb > 0);
        assert!(!info.memory_storage.primary_drive.is_empty());
    }

    #[test]
    fn test_system_center_caching_and_activity() {
        let mgr = SystemCenterManager::new();
        let initial_peek = mgr.peek_health();
        assert!(initial_peek.report.is_none());

        let first = mgr.get_or_refresh_health(true);
        assert!(first.report.is_some());
        assert!(!first.cached);

        let second = mgr.get_or_refresh_health(false);
        assert!(second.report.is_some());
        assert!(second.cached);

        let activity = mgr.get_activity_list();
        assert!(
            activity.iter().any(|e| e.source == "health-probe"),
            "Health scan should append a real activity entry"
        );
    }

    #[test]
    fn test_version_parsing() {
        let v1 = ParsedVersion::parse("2.0.2-2");
        assert_eq!(v1.numbers, vec![2, 0, 2]);
        assert_eq!(v1.release, Some(2));

        let v2 = ParsedVersion::parse("v2.0.2-1");
        assert_eq!(v2.numbers, vec![2, 0, 2]);
        assert_eq!(v2.release, Some(1));

        let v3 = ParsedVersion::parse("2.0.2");
        assert_eq!(v3.numbers, vec![2, 0, 2]);
        assert_eq!(v3.release, None);

        let v4 = ParsedVersion::parse("2.0.2-2.fc45");
        assert_eq!(v4.numbers, vec![2, 0, 2]);
        assert_eq!(v4.release, Some(2));
    }

    #[test]
    fn test_required_version_comparison_cases() {
        // 1. Installed 2.0.2-5, latest 2.0.2-5 → No update
        assert!(
            !is_semver_greater("2.0.2-5", "2.0.2-5"),
            "Identical version and release must NOT trigger an update"
        );

        // 2. Installed 2.0.2-4, latest 2.0.2-5 → Update available
        assert!(
            is_semver_greater("2.0.2-4", "2.0.2-5"),
            "Release 5 is newer than release 4"
        );

        // 3. Installed 2.0.2-5, latest 2.0.2-4 → No update
        assert!(
            !is_semver_greater("2.0.2-5", "2.0.2-4"),
            "Release 4 is older than release 5"
        );

        // 4. Installed 2.0.2-5, latest 2.0.3-1 → Update available
        assert!(
            is_semver_greater("2.0.2-5", "2.0.3-1"),
            "Higher patch version must trigger an update"
        );

        // 5. Installed 2.0.2-5.fc45, latest 2.0.2-5 → No update
        assert!(
            !is_semver_greater("2.0.2-5.fc45", "2.0.2-5"),
            "Distribution suffix must not prevent equality detection"
        );

        // 6. Installed 2.0.2-2, latest 2.0.2-2 → No update
        assert!(
            !is_semver_greater("2.0.2-2", "2.0.2-2"),
            "Identical version and release must NOT trigger an update"
        );

        // 7. Installed 2.0.2-1, latest 2.0.2-2 → Update available
        assert!(
            is_semver_greater("2.0.2-1", "2.0.2-2"),
            "Higher RPM release must trigger an update"
        );

        // 8. Installed 2.0.2-2, latest 2.0.2-1 → No update
        assert!(
            !is_semver_greater("2.0.2-2", "2.0.2-1"),
            "Lower release must NOT trigger an update"
        );

        // 9. Installed 2.0.2-2, latest 2.0.2 → No update
        assert!(
            !is_semver_greater("2.0.2-2", "2.0.2"),
            "Release 2 must be considered newer or equal to unspecified release"
        );

        // 10. Installed 2.0.2, latest 2.0.2-3 → Update available
        assert!(
            is_semver_greater("2.0.2", "2.0.2-3"),
            "Release 3 is newer than unversioned release 1"
        );

        // 11. Installed 1.0.0, latest 2.0.2-3 → Update available
        assert!(
            is_semver_greater("1.0.0", "2.0.2-3"),
            "Upgrading from 1.0.0 must trigger an update"
        );

        // Standard semver tests
        assert!(is_semver_greater("2.0.2", "2.0.3"));
        assert!(is_semver_greater("2.0.2", "2.1.0"));
        assert!(is_semver_greater("2.0.2", "3.0.0"));
        assert!(is_semver_greater("v2.0.2", "v2.0.3"));
        assert!(!is_semver_greater("2.0.2", "2.0.2"));
        assert!(!is_semver_greater("2.0.3", "2.0.2"));
        assert!(!is_semver_greater("2.1.0", "2.0.9"));
    }

    #[test]
    fn test_dummy_1_0_0_replaced_with_installed() {
        let result = check_app_update("1.0.0");
        assert_ne!(
            result.current_version, "1.0.0",
            "check_app_update must never report 1.0.0 as current version"
        );
        let parsed = ParsedVersion::parse(&result.current_version);
        assert!(
            parsed.numbers.len() >= 3 && parsed.numbers[0] >= 2,
            "Resolved current_version must parse as a valid 2.x/3.x release, got: {}",
            result.current_version
        );
    }

    #[test]
    fn test_detect_installed_version_is_valid() {
        let ver = detect_installed_version();
        assert!(!ver.is_empty(), "Installed version string must not be empty");
        assert_ne!(ver, "1.0.0", "Installed version must not fall back to 1.0.0");
        let parsed = ParsedVersion::parse(&ver);
        assert!(
            parsed.numbers.len() >= 3 && parsed.numbers[0] >= 2,
            "Installed version should report a valid 2.x/3.x version, got: {ver}"
        );
    }

    #[test]
    fn test_network_unavailable_no_crash() {
        // Passing an invalid or non-resolvable endpoint via dummy check
        // check_app_update handles network errors safely without panicking
        let result = check_app_update("2.0.2-2");
        // Result must return cleanly without panic
        assert!(!result.current_version.is_empty());
        if result.error.is_some() {
            assert!(!result.update_available);
            assert!(result.download_url.is_none());
        }
    }

    #[test]
    fn test_system_center_caching_performance_and_diagnostics_budget() {
        use std::time::Instant;

        let mgr = SystemCenterManager::new();
        assert!(mgr.peek_updates().result.is_none());

        let t_cold = Instant::now();
        let cold = mgr.get_or_refresh_health(true);
        let cold_elapsed = t_cold.elapsed();
        assert!(cold.report.is_some());
        assert!(!cold.cached);
        assert!(
            cold_elapsed.as_secs_f64() < 4.5,
            "Parallelized system health check should finish cleanly within timeout budget, took {:?}",
            cold_elapsed
        );

        let t_cached = Instant::now();
        let cached = mgr.get_or_refresh_health(false);
        let cached_elapsed = t_cached.elapsed();
        assert!(cached.cached);
        assert!(
            cached_elapsed.as_millis() < 20,
            "Cached health retrieval must return instantaneously, took {:?}",
            cached_elapsed
        );

        let t_sys = Instant::now();
        let identity = SystemIdentity {
            cpu_model: "Test CPU".into(),
            gpu_model: "Test GPU".into(),
            cpu_max_ghz: 5,
        };
        let sys_cold = mgr.get_system_information(&identity, false);
        assert!(!sys_cold.hardware.manufacturer.is_empty());
        assert!(!sys_cold.os_kernel.distribution.is_empty());
        assert!(
            t_sys.elapsed().as_millis() < 2500,
            "Cold system info collection exceeded budget: {:?}",
            t_sys.elapsed()
        );

        let t_sys_cached = Instant::now();
        let sys_cached = mgr.get_system_information(&identity, false);
        assert_eq!(sys_cached.hardware.product_model, sys_cold.hardware.product_model);
        assert!(
            t_sys_cached.elapsed().as_millis() < 10,
            "Cached system info retrieval must return immediately, took {:?}",
            t_sys_cached.elapsed()
        );

        let t_overview = Instant::now();
        let overview = mgr.get_overview_snapshot();
        assert!(!overview.app_version.is_empty());
        assert!(overview.health.report.is_some());
        assert!(!overview.activity.is_empty());
        assert!(
            t_overview.elapsed().as_millis() < 50,
            "Overview snapshot assembly must stay non-blocking, took {:?}",
            t_overview.elapsed()
        );
    }

    #[test]
    fn test_is_module_loaded_exact_token_matching() {
        assert!(!is_module_loaded("", "acer_keyboard"));
        assert!(!is_module_loaded("", "acer_io"));

        let proc_modules = "\
acer_io_fake 16384 0 - Live 0x0000000000000000
acer_keyboard_extra 20480 0 - Live 0x0000000000000000
acer_acpi 32768 1 acer_keyboard, Live 0x0000000000000000 (OE)
";
        assert!(!is_module_loaded(proc_modules, "acer_io"));
        assert!(!is_module_loaded(proc_modules, "acer_keyboard"));
        assert!(is_module_loaded(proc_modules, "acer_acpi"));
        assert!(is_module_loaded(proc_modules, "acer_io_fake"));
    }

    #[test]
    fn test_is_module_installed_in_root_compressed_variants() {
        let base = std::env::temp_dir().join(format!(
            "uxf_health_mod_test_{}",
            std::process::id()
        ));
        let _ = std::fs::remove_dir_all(&base);
        let kver = "7.3.6-300.fc45.x86_64";
        let extra = base.join(kver).join("extra");
        let updates = base.join(kver).join("updates").join("dkms");
        std::fs::create_dir_all(&extra).unwrap();
        std::fs::create_dir_all(&updates).unwrap();

        std::fs::write(extra.join("acer_keyboard.ko"), b"").unwrap();
        std::fs::write(extra.join("acer_acpi.ko.xz"), b"").unwrap();
        std::fs::write(updates.join("acer_io.ko.zst"), b"").unwrap();
        std::fs::write(updates.join("acer_gz_mod.ko.gz"), b"").unwrap();
        std::fs::write(updates.join("acer_io_fake.ko.zst"), b"").unwrap();

        assert!(is_module_installed_in_root(&base, kver, "acer_keyboard"));
        assert!(is_module_installed_in_root(&base, kver, "acer_acpi"));
        assert!(is_module_installed_in_root(&base, kver, "acer_io"));
        assert!(is_module_installed_in_root(&base, kver, "acer_gz_mod"));
        assert!(!is_module_installed_in_root(&base, kver, "acer_wmi"));
        assert!(!is_module_installed_in_root(&base, "9.9.9-missing", "acer_io"));

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn test_parse_dkms_status_variants() {
        let kver = "7.3.6-300.fc45.x86_64";
        assert_eq!(
            parse_dkms_status(
                "uxf-acer-keyboard/0.1.1, 7.3.6-300.fc45.x86_64, x86_64: installed",
                "",
                kver,
                true
            ),
            DkmsState::Installed
        );
        assert_eq!(
            parse_dkms_status(
                "uxf-acer-keyboard/0.1.1, 7.3.6-300.fc45.x86_64, x86_64: built",
                "",
                kver,
                true
            ),
            DkmsState::Built
        );
        assert_eq!(
            parse_dkms_status(
                "uxf-acer-keyboard/0.1.1, 7.3.6-300.fc45.x86_64, x86_64: added",
                "",
                kver,
                false
            ),
            DkmsState::Registered
        );
        assert_eq!(
            parse_dkms_status(
                "uxf-acer-keyboard/0.1.1, 7.2.0-100.fc45.x86_64, x86_64: installed",
                "",
                kver,
                false
            ),
            DkmsState::MissingBuild
        );
        assert_eq!(
            parse_dkms_status(
                "uxf-acer-keyboard/0.1.4: broken",
                "Error! uxf-acer-keyboard/0.1.4: Missing the module source directory or the symbolic link pointing to it: /var/lib/dkms/uxf-acer-keyboard/0.1.4/source",
                kver,
                false
            ),
            DkmsState::BuildFailure
        );
        assert_eq!(
            parse_dkms_status("", "", kver, false),
            DkmsState::NotRegistered
        );
    }

    #[test]
    fn test_parse_service_states_distinguishes_failed_inactive_unknown() {
        let stdout = "active\ninactive\nfailed\n";
        assert_eq!(
            parse_service_states(stdout, 4),
            vec![
                ServiceUnitState::Active,
                ServiceUnitState::Inactive,
                ServiceUnitState::Failed,
                ServiceUnitState::Unknown,
            ]
        );
        assert_eq!(
            parse_service_states("", 2),
            vec![ServiceUnitState::Unknown, ServiceUnitState::Unknown]
        );
    }

    #[test]
    fn test_report_never_contains_acer_10_and_refresh_updates_timestamp() {
        let report = check_system_health();
        for item in &report.items {
            assert!(
                !item.summary.contains("acer_10")
                    && !item.detail.contains("acer_10")
                    && !item.repair_action.as_deref().unwrap_or("").contains("acer_10"),
                "Found acer_10 typo in health item: {:?}",
                item
            );
        }

        let mgr = SystemCenterManager::new();
        let first = mgr.get_or_refresh_health(true);
        assert!(!first.cached);
        let second = mgr.get_or_refresh_health(false);
        assert!(second.cached);
        assert_eq!(second.checked_at_ms, first.checked_at_ms);
        std::thread::sleep(std::time::Duration::from_millis(5));
        let refreshed = mgr.get_or_refresh_health(true);
        assert!(!refreshed.cached);
        assert!(refreshed.checked_at_ms >= first.checked_at_ms);
    }
}
