# UXF-Control-Center ⚡

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Platform: Fedora Linux](https://img.shields.io/badge/Platform-Fedora%2045-blue.svg)](https://fedoraproject.org/)
[![Architecture: x86_64](https://img.shields.io/badge/Arch-x86__64-brightgreen.svg)]()
[![Release: v3.0.0](https://img.shields.io/badge/Release-v3.0.0-9bf000.svg)](https://github.com/UXF-Control-Center/UXF-Control-Center/releases/tag/v3.0.0)

**UXF-Control-Center** is a Linux control center for supported Acer gaming laptops. It gives you fan control, power modes, live CPU/GPU monitoring, RGB keyboard lighting, and system health checks in one native desktop app. 🎮

---

## What's New in v3.0.0 🚀

### 🎨 New Look & Themes
A cleaner gaming-style interface with four accent themes (**Cyber Lime**, **Sakura Pink**, **Synthwave**, and **Ice Cyan**), **AMOLED Dark** and **Light** modes, local fonts, and smoother animations. Everything is easy to customize from the new **Settings** modal.

### 🤖 UXF Mascot & Splash Screen
Meet the **UXF Mascot**, reacting to your laptop's status across the app—happy when all checks pass, winking on updates, and worried when a real hardware or service issue needs attention. Includes a startup check screen (which you can turn off in Settings) and a hidden 7-click dance Easter egg. 😎

### 📊 Better Dashboard & System Center
A cleaner layout with a collapsible top hardware header, styled tooltips, quick toast notifications, a clearer **Performance Mode** badge, an enlarged **LED Keyboard** view, and cleaner **System Center** diagnostics.

### 🔧 Fixes & Stability
Fixed a bug where failed GitHub update checks made the mascot look worried even when all `6/6` local health checks were fine. Settings previews now stay independent from global system status.

---

## Features

*(Previews below were recorded on v2.0.2-6 before the v3.0.0 visual update.)*

### System Dashboard
- Switch fans between **Auto** and **Max** and watch live CPU/GPU RPMs.
- Change power modes (**Performance**, **Balanced**, **Power Saving**) synced with GNOME (`tuned-ppd`).
- Check live CPU/GPU temperatures, clocks, memory, and storage usage, with a collapsible top info bar.
- Toggle keyboard locks/hardware switches (**Super Lock**, **Super-Fn Swap**, **Camera**, **Touchpad**, **Num/Scroll/Caps Lock**) and adjust **Brightness**, **Blue Light Filter**, and **Volume**.

<img src="docs/media/system-dashboard.gif" alt="UXF-Control-Center System Dashboard Preview" width="100%" />

### Dark Mode, Light Mode & Accent Themes
- Toggle **AMOLED Dark** (`#000000`) and **Light** (`#FFFFFF`) mode right from the top bar.
- Pick from **Cyber Lime**, **Sakura Pink**, **Synthwave**, or **Ice Cyan** inside Settings—your choices stay saved after restart.

<img src="docs/media/dark-light-mode.gif" alt="UXF-Control-Center Dark and Light Mode Switch" width="100%" />

### LED Keyboard
- Pick **Static**, **Breathing**, or **Rainbow** lighting modes.
- Choose any color from the interactive color wheel and watch the keyboard preview update live.
- Adjust backlight brightness (`0%`–`100%`) and set an idle sleep timer.

<img src="docs/media/led-keyboard.gif" alt="UXF-Control-Center LED Keyboard Preview" width="100%" />

### System Center (`Ctrl+I`)
- **Overview & Health:** Quick view of system health checks, ACPI/DKMS/D-Bus status, and activity logs.
- **Updates:** Checks GitHub Releases against your installed version and shows release notes.
- **System Info & About:** Full hardware/kernel summary with one-click report copy and version details.

<img src="docs/media/system-center.gif" alt="UXF-Control-Center System Center Preview" width="100%" />

### Planned Features
- **Flexikey** (custom key remapping) and **FlexiCharger** (battery charge limits) are shown as **Coming Soon** and are not active yet in `v3.0.0`.

<img src="docs/media/flexikey.png" alt="Flexikey Coming Soon" width="49%" /> <img src="docs/media/flexicharger.png" alt="FlexiCharger Coming Soon" width="49%" />

---

## Supported Hardware

- **Tested Laptop:** Acer Aspire 7 A715-79G (`AlgAl15g53`, Intel Core 5 210H, NVIDIA RTX 3050 / Intel Arc) on **Fedora 45 (`x86_64`, GNOME Wayland)**.
- **Other Acer Laptops:** Untested models may probe ACPI/WMI interfaces safely, though fan, keyboard, and EC support is not guaranteed outside verified hardware. Non-Acer systems safely skip unsupported EC writes.

---

## Install on Fedora 45 (`x86_64`)

The RPM package sets up the app, background daemon (`acer-control-daemon`), DKMS kernel modules, udev rules, D-Bus config, and systemd service automatically.

### 1. Download the RPM
Download `uxf-control-center-3.0.0-1.x86_64.rpm` from [GitHub Releases](https://github.com/UXF-Control-Center/UXF-Control-Center/releases/tag/v3.0.0) ([direct download](https://github.com/UXF-Control-Center/UXF-Control-Center/releases/download/v3.0.0/uxf-control-center-3.0.0-1.x86_64.rpm)).

**SHA-256:**
```text
c6bb954a185d7ccc8118580d6e2b842039e519d1410a7e9f06f1e3a5d0814332  uxf-control-center-3.0.0-1.x86_64.rpm
```

### 2. Install or Upgrade

Fresh install:
```bash
sudo dnf install ./uxf-control-center-3.0.0-1.x86_64.rpm
```

Upgrade from an older version (like `v2.0.2-6` or `acer-control-center`):
```bash
sudo dnf upgrade ./uxf-control-center-3.0.0-1.x86_64.rpm
```

> [!NOTE]
> If **UEFI Secure Boot** is enabled on your laptop and this is your first DKMS install, enroll the DKMS MOK key (`sudo mokutil --import /var/lib/dkms/mok.pub`) when prompted so the kernel modules load after reboot.

### 3. Launch
Open **UXF-Control-Center** from your app menu, or run:
```bash
uxf-control-center
```

<details>
<summary>Build from source & troubleshooting</summary>

#### Build Dependencies (Fedora)
```bash
sudo dnf install \
    gcc gcc-c++ make cmake meson ninja-build \
    kernel-devel-matched dkms \
    rust cargo nodejs npm \
    webkit2gtk4.1-devel openssl-devel libappindicator-gtk3-devel
```

#### Build the RPM
```bash
git clone --branch v3.0.0 https://github.com/UXF-Control-Center/UXF-Control-Center.git
cd UXF-Control-Center
LIBDIR=/usr/lib64 packaging/build-package.sh rpm
```
Your RPM will be saved at `dist/uxf-control-center-3.0.0-1.x86_64.rpm`. Fedora 45 COPR packaging files ([uxf-control-center.spec](./uxf-control-center.spec) and [.copr/Makefile](./.copr/Makefile)) are also included in the repo for future COPR builds.

#### Quick Troubleshooting
- **Daemon status:** `systemctl status acer-control-daemon.service`
- **Loaded modules:** `lsmod | grep acer`
- **Rebuild DKMS after a kernel update:** `sudo dnf install kernel-devel-matched && sudo dkms autoinstall`

</details>

---

## Contributing

Issues, hardware test reports, and pull requests are always welcome:
- [GitHub Issues](https://github.com/UXF-Control-Center/UXF-Control-Center/issues)
- [GitHub Pull Requests](https://github.com/UXF-Control-Center/UXF-Control-Center/pulls)

When reporting issues on another Acer model, please attach your DMI info (`/sys/class/dmi/id/product_name` and `board_name`), Fedora/kernel version, and System Health output.

---

## License & Credits

- **License:** [GNU General Public License v3.0 or later (GPL-3.0-or-later)](./LICENSE)
- **Maintainer:** Urxfather (`UXF⚡`)
- **Upstream Attribution:** Derived from `acer-control-center` by Stanly Silas and contributors under GPL-3.0-or-later.
- **Fonts & Icons:** [Lucide Icons](./gui/resources/icons/LUCIDE-LICENSE), [Chakra Petch](./gui-tauri/src/assets/fonts/CHAKRA-PETCH-LICENSE), [Rajdhani](./gui-tauri/src/assets/fonts/RAJDHANI-LICENSE), and [JetBrains Mono](./gui-tauri/src/assets/fonts/JETBRAINS-MONO-LICENSE).
