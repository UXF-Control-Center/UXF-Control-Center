#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_DIR="$(mktemp -d /tmp/uxf-lifecycle-test.XXXXXX)"
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

echo "=== 1. Version parity check ==="
bash "$ROOT_DIR/scripts/validate-versions.sh"

echo "=== 2. Packaging script syntax (bash -n) ==="
for s in preinstall.sh postinstall.sh posttrans.sh postremove.sh; do
    bash -n "$ROOT_DIR/packaging/scripts/$s"
    echo "  [OK] bash -n $s"
done
bash -n "$ROOT_DIR/packaging/build-package.sh"
echo "  [OK] bash -n build-package.sh"

echo "=== 3. RPM spec parse ==="
rpmspec --parse "$ROOT_DIR/uxf-control-center.spec" >/dev/null
echo "  [OK] rpmspec --parse uxf-control-center.spec"

echo "=== 4. Systemd unit & path watcher checks ==="
grep -q '^ExecCondition=.*acer_keyboard.*acer_acpi.*acer_io.*test -c /dev/acer_io' "$ROOT_DIR/packaging/systemd/uxf-control-daemon.service"
grep -q '^After=.*systemd-modules-load.service' "$ROOT_DIR/packaging/systemd/uxf-control-daemon.service"
grep -q '^StartLimitIntervalSec=' "$ROOT_DIR/packaging/systemd/uxf-control-daemon.service"
grep -q '^PathExists=/dev/acer_io' "$ROOT_DIR/packaging/systemd/uxf-control-daemon.path"
grep -q '^Unit=uxf-control-daemon.service' "$ROOT_DIR/packaging/systemd/uxf-control-daemon.path"
echo "  [OK] systemd service & path units verified"

echo "=== 5. Isolated mock-PATH lifecycle tests ==="
MOCK_ROOT="$TMP_DIR/root"
MOCK_BIN="$TMP_DIR/bin"
LOG_FILE="$TMP_DIR/calls.log"
mkdir -p \
    "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.4" \
    "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.1" \
    "$MOCK_ROOT/usr/src/uxf-acer-keyboard-0.1.1" \
    "$MOCK_ROOT/etc/dkms/framework.conf.d" \
    "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/build" \
    "$MOCK_ROOT/sys/class/dmi/id" \
    "$MOCK_ROOT/run" \
    "$MOCK_BIN"

ln -s /usr/src/uxf-acer-keyboard-0.1.4 "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.4/source"
ln -s "$MOCK_ROOT/usr/src/uxf-acer-keyboard-0.1.1" "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.1/source"
printf 'PACKAGE_NAME=uxf-acer-keyboard\nPACKAGE_VERSION=0.1.1\n' > "$MOCK_ROOT/usr/src/uxf-acer-keyboard-0.1.1/dkms.conf"
printf '1\n' > "$MOCK_ROOT/var/lib/dkms/mok.key"
printf '1\n' > "$MOCK_ROOT/var/lib/dkms/mok.pub"
printf 'Acer\n' > "$MOCK_ROOT/sys/class/dmi/id/sys_vendor"
printf 'AlgAl15g53\n' > "$MOCK_ROOT/sys/class/dmi/id/board_name"
printf 'Aspire A715-79G\n' > "$MOCK_ROOT/sys/class/dmi/id/product_name"

cat > "$MOCK_BIN/uname" <<'EOF'
#!/usr/bin/env bash
echo "7.3.6-300.fc45.x86_64"
EOF
cat > "$MOCK_BIN/getent" <<'EOF'
#!/usr/bin/env bash
exit 0
EOF
cat > "$MOCK_BIN/dkms" <<EOF
#!/usr/bin/env bash
echo "dkms \$*" >> "$LOG_FILE"
if [ "\$1" = "status" ]; then
    echo "uxf-acer-keyboard/0.1.1, 7.3.6-300.fc45.x86_64, x86_64: installed"
    exit 0
fi
if [ "\$1" = "install" ]; then
    test -f "$MOCK_ROOT/etc/dkms/framework.conf.d/99-uxf-install.conf" || { echo "MISSING_OVR" >> "$LOG_FILE"; exit 1; }
    mkdir -p "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra"
    touch "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra/acer_keyboard.ko.xz" \
          "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra/acer_acpi.ko.xz" \
          "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra/acer_io.ko.xz" \
          "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra/acer_wmi.ko.xz"
    exit 0
fi
exit 0
EOF
cat > "$MOCK_BIN/mokutil" <<EOF
#!/usr/bin/env bash
echo "mokutil \$*" >> "$LOG_FILE"
if [ "\$1" = "--sb-state" ]; then
    echo "SecureBoot enabled"
    exit 0
fi
if [ "\$1" = "--test-key" ]; then
    if [ "\${MOCK_MOK_ENROLLED:-1}" = "1" ]; then
        echo "already enrolled"
        exit 0
    fi
    echo "is not enrolled"
    exit 1
fi
exit 0
EOF
cat > "$MOCK_BIN/modprobe" <<EOF
#!/usr/bin/env bash
echo "modprobe \$*" >> "$LOG_FILE"
if [ "\$*" = "acer_wmi" ]; then
    echo "ERROR: acer_wmi must never be loaded" >> "$LOG_FILE"
    exit 99
fi
exit 0
EOF
cat > "$MOCK_BIN/systemctl" <<EOF
#!/usr/bin/env bash
echo "systemctl \$*" >> "$LOG_FILE"
exit 0
EOF
for c in depmod udevadm busctl make; do
    cat > "$MOCK_BIN/$c" <<EOF
#!/usr/bin/env bash
echo "$c \$*" >> "$LOG_FILE"
exit 0
EOF
done
chmod +x "$MOCK_BIN"/*

# Rewrite absolute system paths in temporary copies to $MOCK_ROOT
for s in preinstall.sh postinstall.sh posttrans.sh; do
    sed \
        -e "s|/var/lib/dkms|$MOCK_ROOT/var/lib/dkms|g" \
        -e "s|/usr/src/|$MOCK_ROOT/usr/src/|g" \
        -e "s|/etc/dkms/framework.conf.d|$MOCK_ROOT/etc/dkms/framework.conf.d|g" \
        -e "s|/lib/modules|$MOCK_ROOT/lib/modules|g" \
        -e "s|/sys/class/dmi/id|$MOCK_ROOT/sys/class/dmi/id|g" \
        -e "s|/run/uxf-|$MOCK_ROOT/run/uxf-|g" \
        -e "s|/proc/modules|$TMP_DIR/empty_proc_modules|g" \
        "$ROOT_DIR/packaging/scripts/$s" > "$TMP_DIR/$s"
done
: > "$TMP_DIR/empty_proc_modules"

# Test U0: Default userspace-only mode skips DKMS, MOK, depmod, and modprobe even when dkms is in PATH
: > "$LOG_FILE"
PATH="$MOCK_BIN:$PATH" bash "$TMP_DIR/preinstall.sh" 2
test -d "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.4"
test -d "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.1"
OUT_USR="$(PATH="$MOCK_BIN:$PATH" MOCK_MOK_ENROLLED=1 bash "$TMP_DIR/postinstall.sh")"
echo "$OUT_USR" | grep -q "Userspace mode: skipping DKMS build/install"
echo "$OUT_USR" | grep -q "DKMS_OK=0, LOADED_OK=0, MOK_PENDING=0"
PATH="$MOCK_BIN:$PATH" bash "$TMP_DIR/posttrans.sh"
! grep -qE "^(dkms|mokutil|depmod|modprobe) " "$LOG_FILE"
grep -q "^systemctl enable uxf-control-daemon.path uxf-control-daemon.service$" "$LOG_FILE"
rm -f "$MOCK_ROOT/run/uxf-control-center-upgrade.state" "$MOCK_ROOT/run/uxf-control-center-dkms.state"
echo "  [OK] default userspace-only mode makes zero dkms/mokutil/depmod/modprobe calls"

# Test A: opt-in DKMS preinstall cleans broken 0.1.4 and preserves 0.1.1
: > "$LOG_FILE"
UXF_ENABLE_DKMS=1 PATH="$MOCK_BIN:$PATH" bash "$TMP_DIR/preinstall.sh" 2
test ! -d "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.4"
test -d "$MOCK_ROOT/var/lib/dkms/uxf-acer-keyboard/0.1.1"
echo "  [OK] opt-in preinstall removes broken 0.1.4 and preserves 0.1.1"

# Test B1: opt-in postinstall aborts before unbuild when DKMS claims installed but module binaries are missing
if UXF_ENABLE_DKMS=1 PATH="$MOCK_BIN:$PATH" MOCK_MOK_ENROLLED=1 bash "$TMP_DIR/postinstall.sh" >/dev/null 2>&1; then
    echo "ERROR: postinstall should have aborted when backup modules were missing" >&2
    exit 1
fi
echo "  [OK] opt-in postinstall aborts safely before dkms unbuild when backup modules are missing"

# Populate pre-existing installed modules for upgrade-path tests B2 & C
mkdir -p "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra"
touch "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra/acer_keyboard.ko.xz" \
      "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra/acer_acpi.ko.xz" \
      "$MOCK_ROOT/lib/modules/7.3.6-300.fc45.x86_64/extra/acer_io.ko.xz"

# Test B2: opt-in postinstall with un-enrolled MOK prints notice, skips modprobe, exits 0
: > "$LOG_FILE"
OUT_MOK="$(UXF_ENABLE_DKMS=1 PATH="$MOCK_BIN:$PATH" MOCK_MOK_ENROLLED=0 bash "$TMP_DIR/postinstall.sh")"
echo "$OUT_MOK" | grep -q "MOK_PENDING=1"
! grep -q "^modprobe acer_" "$LOG_FILE"
test ! -e "$MOCK_ROOT/etc/dkms/framework.conf.d/99-uxf-install.conf"
echo "  [OK] opt-in postinstall handles un-enrolled MOK gracefully without failing or loading modules"

# Test C: opt-in postinstall with enrolled MOK uses temporary override, removes it, loads only 3 modules (no acer_wmi)
: > "$LOG_FILE"
OUT_OK="$(UXF_ENABLE_DKMS=1 PATH="$MOCK_BIN:$PATH" MOCK_MOK_ENROLLED=1 bash "$TMP_DIR/postinstall.sh")"
echo "$OUT_OK" | grep -q "DKMS_OK=1, LOADED_OK=1, MOK_PENDING=0"
grep -q "^modprobe acer_keyboard$" "$LOG_FILE"
grep -q "^modprobe acer_acpi$" "$LOG_FILE"
grep -q "^modprobe acer_io$" "$LOG_FILE"
! grep -q "acer_wmi" "$LOG_FILE"
! grep -q "MISSING_OVR" "$LOG_FILE"
test ! -e "$MOCK_ROOT/etc/dkms/framework.conf.d/99-uxf-install.conf"
echo "  [OK] postinstall suppresses modalias probing, cleans override, and loads only A715-79G modules"

# Test D1: posttrans upgrade path (STATE_FILE from Test A) resets failed daemon and restores path + service
: > "$LOG_FILE"
PATH="$MOCK_BIN:$PATH" bash "$TMP_DIR/posttrans.sh"
grep -q "^systemctl reset-failed uxf-control-daemon.service$" "$LOG_FILE"
grep -q "^systemctl enable uxf-control-daemon.path uxf-control-daemon.service$" "$LOG_FILE"
grep -q "^systemctl restart uxf-control-daemon.service$" "$LOG_FILE"
echo "  [OK] posttrans upgrade path resets failed state and enables uxf-control-daemon.path"

# Test D2: posttrans fresh-install path (no STATE_FILE) enables path + service
: > "$LOG_FILE"
PATH="$MOCK_BIN:$PATH" bash "$TMP_DIR/posttrans.sh"
grep -q "^systemctl reset-failed uxf-control-daemon.service$" "$LOG_FILE"
grep -q "^systemctl enable --now uxf-control-daemon.path$" "$LOG_FILE"
grep -q "^systemctl enable --now uxf-control-daemon.service$" "$LOG_FILE"
echo "  [OK] posttrans fresh-install path enables uxf-control-daemon.path and service"

echo "ALL ISOLATED LIFECYCLE TESTS PASSED"
