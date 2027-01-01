#!/usr/bin/env bash
set -u

# ==============================================================================
# UXF-Control-Center RPM post-removal scriptlet (%postun)
# ==============================================================================

# In RPM: $1 == 0 means full removal (erase). $1 >= 1 means upgrade/reinstall.
case "${1:-}" in
    upgrade|failed-upgrade|1|2)
        exit 0
        ;;
esac

# Full package removal only ($1 == 0):
if command -v systemctl >/dev/null 2>&1; then
    systemctl disable --now uxf-control-daemon.path uxf-control-daemon.service >/dev/null 2>&1 || true
    systemctl daemon-reload || true
fi

if [ "${UXF_ENABLE_DKMS:-0}" = "1" ] || [ -f /etc/uxf-control-center/dkms.enabled ]; then
    for mod in acer_io acer_acpi acer_wmi acer_keyboard; do
        if grep -q "^${mod} " /proc/modules 2>/dev/null; then
            if ! modprobe -r "$mod"; then
                echo "ERROR: Failed to unload kernel module '$mod' during removal." >&2
                exit 1
            fi
        fi
    done

    if command -v dkms >/dev/null 2>&1; then
        if dkms status -m uxf-acer-keyboard -v 0.1.1 2>/dev/null | grep -q .; then
            if ! dkms remove -m uxf-acer-keyboard -v 0.1.1 --all; then
                echo "ERROR: Failed to remove uxf-acer-keyboard/0.1.1 from DKMS." >&2
                exit 1
            fi
        fi
    fi
fi

if command -v udevadm >/dev/null 2>&1; then
    udevadm control --reload-rules || true
fi

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database -q /usr/share/applications >/dev/null 2>&1 || true
fi

exit 0
