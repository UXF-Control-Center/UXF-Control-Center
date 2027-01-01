#!/usr/bin/env bash
set -u

# ==============================================================================
# UXF-Control-Center RPM post-installation scriptlet (%post)
# ==============================================================================

PACKAGE_NAME="uxf-acer-keyboard"
PACKAGE_VERSION="0.1.1"

# 1. Ensure user group exists
if ! getent group acercontrol >/dev/null 2>&1; then
    if command -v groupadd >/dev/null 2>&1; then
        groupadd --system acercontrol || true
    fi
fi

# 2. Helper: stop daemon and unload modules in dependency order
DAEMON_WAS_ACTIVE=0
stop_daemon_and_unload_modules() {
    if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet uxf-control-daemon.service 2>/dev/null; then
        DAEMON_WAS_ACTIVE=1
        if ! systemctl stop uxf-control-daemon.service; then
            echo "ERROR: Failed to stop uxf-control-daemon.service before module replacement." >&2
            return 1
        fi
    fi

    for mod in acer_io acer_acpi acer_wmi acer_keyboard; do
        if grep -q "^${mod} " /proc/modules 2>/dev/null; then
            if ! modprobe -r "$mod"; then
                echo "ERROR: Failed to unload kernel module '$mod'." >&2
                return 1
            fi
            if grep -q "^${mod} " /proc/modules 2>/dev/null; then
                echo "ERROR: Kernel module '$mod' remained loaded after modprobe -r." >&2
                return 1
            fi
        fi
    done
    return 0
}

load_required_modules() {
    local board_name prod_name
    board_name="$(cat /sys/class/dmi/id/board_name 2>/dev/null || echo '')"
    prod_name="$(cat /sys/class/dmi/id/product_name 2>/dev/null || echo '')"

    if ! modprobe acer_keyboard; then
        echo "ERROR: 'modprobe acer_keyboard' failed (check Secure Boot MOK)." >&2
        return 1
    fi

    if echo "$board_name $prod_name" | grep -qiE "AlgAl15g53|A715-79G"; then
        if ! modprobe acer_acpi || ! modprobe acer_io; then
            echo "ERROR: Failed to load acer_acpi/acer_io for $board_name $prod_name." >&2
            return 1
        fi
    else
        if modprobe acer_acpi 2>/dev/null; then
            if ! modprobe acer_io; then
                echo "ERROR: Failed to load acer_io after acer_acpi." >&2
                return 1
            fi
        elif modprobe acer_wmi 2>/dev/null; then
            if ! modprobe acer_io; then
                echo "ERROR: Failed to load acer_io after acer_wmi." >&2
                return 1
            fi
        else
            echo "ERROR: Neither acer_acpi nor acer_wmi could be loaded." >&2
            return 1
        fi
    fi
    return 0
}

module_file_exists() {
    local kver="$1" mod="$2"
    local subdir ext
    for subdir in extra weak-updates; do
        for ext in .ko .ko.xz .ko.zst .ko.gz; do
            if [ -f "/lib/modules/$kver/$subdir/${mod}${ext}" ]; then
                return 0
            fi
        done
    done
    return 1
}

verify_required_modules_present() {
    local kver="$1"
    local board_name prod_name
    board_name="$(cat /sys/class/dmi/id/board_name 2>/dev/null || echo '')"
    prod_name="$(cat /sys/class/dmi/id/product_name 2>/dev/null || echo '')"

    module_file_exists "$kver" "acer_keyboard" || { echo "ERROR: Missing acer_keyboard module for $kver." >&2; return 1; }
    module_file_exists "$kver" "acer_io" || { echo "ERROR: Missing acer_io module for $kver." >&2; return 1; }
    if echo "$board_name $prod_name" | grep -qiE "AlgAl15g53|A715-79G"; then
        module_file_exists "$kver" "acer_acpi" || { echo "ERROR: Missing acer_acpi module for $kver." >&2; return 1; }
    else
        if ! module_file_exists "$kver" "acer_acpi" && ! module_file_exists "$kver" "acer_wmi"; then
            echo "ERROR: Missing both acer_acpi and acer_wmi modules for $kver." >&2
            return 1
        fi
    fi
    return 0
}

dkms_install_no_modalias_probe() {
    local pkg="$1" ver="$2" kver="$3"
    local ovr_dir="/etc/dkms/framework.conf.d"
    local ovr="$ovr_dir/99-uxf-install.conf"
    local tmp_ovr="" ovr_owned=0 rc=0

    cleanup_dkms_ovr() {
        if [ -e "$ovr" ]; then
            if [ "$ovr_owned" -eq 1 ] || { [ -n "$tmp_ovr" ] && [ -e "$tmp_ovr" ] && [ "$ovr" -ef "$tmp_ovr" ]; }; then
                rm -f "$ovr" || true
            fi
        fi
        if [ -n "$tmp_ovr" ] && [ -e "$tmp_ovr" ]; then
            rm -f "$tmp_ovr" || true
        fi
    }

    if [ -d "$ovr_dir" ] && [ ! -e "$ovr" ]; then
        tmp_ovr="$(mktemp "$ovr_dir/.99-uxf-install.XXXXXX" 2>/dev/null || echo "")"
        if [ -n "$tmp_ovr" ]; then
            chmod 0644 "$tmp_ovr" 2>/dev/null || true
            printf '%s\n' 'modprobe_on_install=""' > "$tmp_ovr" 2>/dev/null || true
            if ln "$tmp_ovr" "$ovr" 2>/dev/null; then
                ovr_owned=1
                rm -f "$tmp_ovr"
                tmp_ovr=""
            else
                rm -f "$tmp_ovr"
                tmp_ovr=""
            fi
        fi
    fi

    trap cleanup_dkms_ovr RETURN
    dkms install -m "$pkg" -v "$ver" -k "$kver" || rc=$?
    cleanup_dkms_ovr
    trap - RETURN
    return "$rc"
}

backup_and_restore_dkms_kver() {
    local action="$1" pkg="$2" ver="$3" kver="$4" bdir="$5"
    local subdir mod ext ko backed_up=0
    if [ "$action" = "backup" ]; then
        if [ -d "/var/lib/dkms/$pkg/$ver/$kver" ]; then
            mkdir -p "$bdir/dkms" || return 1
            cp -a "/var/lib/dkms/$pkg/$ver/$kver" "$bdir/dkms/" || return 1
        fi
        for subdir in extra weak-updates; do
            for mod in acer_keyboard acer_acpi acer_wmi acer_io; do
                for ext in .ko .ko.xz .ko.zst .ko.gz; do
                    ko="/lib/modules/$kver/$subdir/${mod}${ext}"
                    if [ -f "$ko" ]; then
                        mkdir -p "$bdir/$subdir" || return 1
                        cp -a "$ko" "$bdir/$subdir/" || return 1
                        backed_up=1
                    fi
                done
            done
        done
        if [ "$backed_up" -eq 0 ]; then
            echo "ERROR: No UXF/Acer module binaries found to back up for $kver." >&2
            return 1
        fi
        verify_required_modules_present "$kver" || return 1
    else
        local restored_files=0
        if [ -d "$bdir/dkms/$kver" ]; then
            rm -rf "/var/lib/dkms/$pkg/$ver/$kver" || return 1
            cp -a "$bdir/dkms/$kver" "/var/lib/dkms/$pkg/$ver/" || return 1
            restored_files=1
        fi
        for subdir in extra weak-updates; do
            for mod in acer_keyboard acer_acpi acer_wmi acer_io; do
                for ext in .ko .ko.xz .ko.zst .ko.gz; do
                    rm -f "/lib/modules/$kver/$subdir/${mod}${ext}"
                done
            done
            if [ -d "$bdir/$subdir" ]; then
                mkdir -p "/lib/modules/$kver/$subdir" || return 1
                for mod in acer_keyboard acer_acpi acer_wmi acer_io; do
                    for ext in .ko .ko.xz .ko.zst .ko.gz; do
                        ko="$bdir/$subdir/${mod}${ext}"
                        if [ -f "$ko" ]; then
                            cp -a "$ko" "/lib/modules/$kver/$subdir/" || return 1
                            restored_files=1
                        fi
                    done
                done
            fi
        done
        if [ "$restored_files" -eq 0 ]; then
            echo "ERROR: Rollback backup for $kver had no DKMS state or module binaries." >&2
            return 1
        fi
        if ! depmod -a "$kver"; then
            echo "ERROR: Rollback depmod -a $kver failed." >&2
            return 1
        fi
        if ! verify_required_modules_present "$kver"; then
            echo "ERROR: Rollback verification failed for $kver." >&2
            return 1
        fi
        if [ "$kver" = "$RUNNING_KVER" ]; then
            if ! load_required_modules; then
                echo "ERROR: Rollback files restored, but reloading previous modules failed." >&2
                return 1
            fi
            if [ "$DAEMON_WAS_ACTIVE" -eq 1 ] && command -v systemctl >/dev/null 2>&1; then
                if ! systemctl start uxf-control-daemon.service; then
                    echo "ERROR: Rollback modules reloaded, but restarting uxf-control-daemon.service failed." >&2
                    return 1
                fi
            fi
        fi
    fi
    return 0
}

# 3. Optional DKMS Lifecycle (skipped in default userspace-only mode to preserve Secure Boot / initramfs)
DKMS_OK=0
LOADED_OK=0
MOK_PENDING=0
if [ "${UXF_ENABLE_DKMS:-0}" = "1" ] || [ -f /etc/uxf-control-center/dkms.enabled ]; then
if command -v dkms >/dev/null 2>&1; then
    # Generate MOK if Secure Boot is enabled and keys do not exist
    if command -v mokutil >/dev/null 2>&1 && mokutil --sb-state 2>&1 | grep -qi 'SecureBoot enabled'; then
        if [[ ! -s /var/lib/dkms/mok.key || ! -s /var/lib/dkms/mok.pub ]]; then
            if ! dkms generate_mok; then
                echo "ERROR: DKMS could not create a Secure Boot signing key." >&2
                exit 1
            fi
        fi
    fi

    # Register 0.1.1 source tree if not registered
    if ! dkms status -m "$PACKAGE_NAME" -v "$PACKAGE_VERSION" 2>/dev/null | grep -q .; then
        if ! dkms add -m "$PACKAGE_NAME" -v "$PACKAGE_VERSION"; then
            echo "ERROR: Failed to register $PACKAGE_NAME/$PACKAGE_VERSION with DKMS." >&2
            exit 1
        fi
    fi

    RUNNING_KVER="$(uname -r)"
    BUILT_RUNNING=0
    MISSING_HEADERS=0
    DKMS_SRC="/usr/src/${PACKAGE_NAME}-${PACKAGE_VERSION}"

    if [ ! -d "/lib/modules/$RUNNING_KVER/build" ]; then
        MISSING_HEADERS=1
    fi

    for kdir in /lib/modules/*; do
        [ -d "$kdir/build" ] || continue
        kver="$(basename "$kdir")"

        if dkms status -m "$PACKAGE_NAME" -v "$PACKAGE_VERSION" -k "$kver" 2>/dev/null | grep -qiE 'built|installed'; then
            # Pre-compile new source in an isolated temp directory before touching working module
            TMP_BUILD="$(mktemp -d)"
            cp -a "$DKMS_SRC/." "$TMP_BUILD/"
            if ! (cd "$TMP_BUILD" && make KDIR="$kdir/build" >/dev/null 2>&1); then
                rm -rf "$TMP_BUILD"
                echo "ERROR: Replacement DKMS pre-build failed for kernel $kver; preserving existing module." >&2
                exit 1
            fi
            rm -rf "$TMP_BUILD"

            if [ "$kver" = "$RUNNING_KVER" ]; then
                stop_daemon_and_unload_modules || exit 1
            fi

            BACKUP_DIR="$(mktemp -d)"
            if ! backup_and_restore_dkms_kver backup "$PACKAGE_NAME" "$PACKAGE_VERSION" "$kver" "$BACKUP_DIR"; then
                echo "ERROR: Backup failed for kernel $kver; aborting before dkms unbuild." >&2
                rm -rf "$BACKUP_DIR"
                [ "$kver" = "$RUNNING_KVER" ] && exit 1
                continue
            fi

            if ! dkms unbuild -m "$PACKAGE_NAME" -v "$PACKAGE_VERSION" -k "$kver" >/dev/null 2>&1 || \
               ! dkms_install_no_modalias_probe "$PACKAGE_NAME" "$PACKAGE_VERSION" "$kver"; then
                echo "ERROR: DKMS replacement failed for kernel $kver; attempting full rollback." >&2
                if ! backup_and_restore_dkms_kver restore "$PACKAGE_NAME" "$PACKAGE_VERSION" "$kver" "$BACKUP_DIR"; then
                    echo "ERROR: Rollback recovery for $kver was incomplete." >&2
                fi
                rm -rf "$BACKUP_DIR"
                [ "$kver" = "$RUNNING_KVER" ] && exit 1
                continue
            fi
            rm -rf "$BACKUP_DIR"
        else
            if ! dkms_install_no_modalias_probe "$PACKAGE_NAME" "$PACKAGE_VERSION" "$kver"; then
                echo "ERROR: DKMS build/install failed for kernel $kver." >&2
                [ "$kver" = "$RUNNING_KVER" ] && exit 1
                continue
            fi
        fi

        depmod -a "$kver"
        if [ "$kver" = "$RUNNING_KVER" ]; then
            BUILT_RUNNING=1
            DKMS_OK=1
        fi
    done

    if [ "$BUILT_RUNNING" -eq 0 ]; then
        if [ "$MISSING_HEADERS" -eq 1 ]; then
            echo "*******************************************************************"
            echo "NOTICE: Kernel development headers for running kernel ($RUNNING_KVER) are missing."
            echo "Hardware control driver cannot be compiled until headers are installed."
            echo "Install headers with: sudo dnf install kernel-devel-matched"
            echo "Then run:             sudo dkms autoinstall -k $RUNNING_KVER"
            echo "*******************************************************************"
        else
            echo "ERROR: DKMS driver build failed for running kernel ($RUNNING_KVER)." >&2
            echo "Check DKMS build logs under /var/lib/dkms/uxf-acer-keyboard/0.1.1/build/make.log" >&2
            exit 1
        fi
    fi
else
    echo "WARNING: DKMS is not installed. Driver compilation was skipped."
fi

# 5. Secure Boot MOK enrollment check & hardware-aware module loading (opt-in DKMS only)
if command -v mokutil >/dev/null 2>&1 && mokutil --sb-state 2>&1 | grep -qi 'SecureBoot enabled'; then
    if [[ -s /var/lib/dkms/mok.pub ]]; then
        if ! mokutil --test-key /var/lib/dkms/mok.pub 2>&1 | grep -qi 'already enrolled'; then
            MOK_PENDING=1
            echo "*******************************************************************"
            echo "NOTICE: Secure Boot is enabled and the DKMS signing key needs enrollment."
            echo "Modules were built and signed, but cannot load until MOK is enrolled."
            echo "Run: sudo mokutil --import /var/lib/dkms/mok.pub"
            echo "Set a temporary password, reboot, and choose 'Enroll MOK' in the UEFI menu."
            echo "uxf-control-daemon.path will start the daemon once /dev/acer_io is available."
            echo "*******************************************************************"
        fi
    fi
fi

if [ "$DKMS_OK" -eq 1 ] && [ "$MOK_PENDING" -eq 0 ]; then
    load_required_modules || exit 1
    LOADED_OK=1
fi
else
    echo "Userspace mode: skipping DKMS build/install, initramfs regeneration, and MOK checks (set UXF_ENABLE_DKMS=1 to opt in)."
fi

# 4. Reload udev rules and trigger device permissions
if command -v udevadm >/dev/null 2>&1; then
    udevadm control --reload-rules || true
    udevadm trigger --subsystem-match=misc 2>/dev/null || udevadm trigger || true
fi

echo "DKMS status: DKMS_OK=$DKMS_OK, LOADED_OK=$LOADED_OK, MOK_PENDING=$MOK_PENDING"

# 6. Reload system D-Bus configuration
if command -v busctl >/dev/null 2>&1; then
    busctl call --system org.freedesktop.DBus /org/freedesktop/DBus org.freedesktop.DBus ReloadConfig >/dev/null 2>&1 || true
fi

exit 0
