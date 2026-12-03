# UXF-Control-Center ⚡

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Platform: Fedora Linux](https://img.shields.io/badge/Platform-Fedora%2045-blue.svg)](https://fedoraproject.org/)
[![Architecture: x86_64](https://img.shields.io/badge/Arch-x86__64-brightgreen.svg)]()
[![Release: v3.0.0](https://img.shields.io/badge/Release-v3.0.0-9bf000.svg)](https://github.com/Urxfather/UXF-Control-Center/releases/tag/v3.0.0)

**UXF-Control-Center** is a Linux desktop control center and kernel driver suite built for supported Acer laptops.

It combines a **Tauri v2 + React** desktop interface with a background system service (`acer-control-daemon`) and DKMS kernel drivers (`acer_keyboard`, `acer_acpi`, `acer_io`) to manage cooling fans, power profiles, live CPU/GPU telemetry, RGB keyboard lighting, and desktop controls directly on Fedora Linux.

---

## What's New in v3.0.0

Version `3.0.0` (`3.0.0-1`) introduces a complete frontend redesign, customizable themes, the UXF Mascot system, a startup verification screen, and Fedora 45 COPR packaging preparation while preserving verified hardware and daemon behavior:

- **Tactical UI Redesign & Better Scaling:** Sharp `0px` panels (`#050706` dark / `#FFFFFF` light) with `12px × 12px` accent corner brackets, subtle scan-line card backgrounds, enlarged `92px` / `224px` navigation sidebar, and cleaner responsive spacing across `1366×768` and `1920×1080` displays.
- **Bundled Local Typography:** Replaced Inter and eliminated external font dependencies. **Chakra Petch** (UI), **JetBrains Mono** (telemetry and diagnostics), and **Rajdhani** (Devanagari startup text) are bundled locally in `woff2` format.
- **Four Accent Themes with Light & Dark Variants:** Switch between **AMOLED Dark (`#000000`)** and **Light (`#FFFFFF`)** from the top bar, and pick **Cyber Lime**, **Sakura Pink**, **Synthwave**, or **Ice Cyan** in Settings—each with dedicated dark and light color tokens saved across restarts.
- **Settings Modal:** Full centered modal (`X`, `Esc`, backdrop click, and keyboard focus trapping) featuring local Mascot emotion previews (**HAPPY**, **WORRIED**, **WINK**), the interactive About logo Easter egg, a **Splash Screen** enable/disable toggle, Performance hazard badge details, and live theme cards.
- **Startup Splash Screen:** Pre-flight boot overlay verifying `acer_acpi`, the D-Bus daemon (`io.github.stanlysilas.AcerControl`), UEFI Secure Boot MOK status, and telemetry readiness with a live progress bar and `Continue` / `View details` controls if any check fails.
- **UXF Mascot Expressions, Placements & Easter Egg:** Custom SVG mascot rendered across the **System Dashboard**, **LED Keyboard**, **System Center** (`Overview`, `Health`, `Updates`, `About`), **Settings**, and **Splash Screen**—blinking when healthy, winking on successful actions, hopping on commits, and dancing for 2 seconds when clicked 7 times in Settings or **About**.
- **Mascot Health State Fix:** Fixed an issue where unreachable GitHub update checks turned the global mascot `WORRIED` even when all `6/6` local system health checks passed. Local Settings previews remain isolated from global mascot state, while genuine hardware, daemon, or health failures continue triggering `WORRIED`.
- **Dashboard, System Center, Tooltips & Notifications:**
  - Collapsible CPU/GPU/Mascot header row on the System Dashboard (`Show system info` / `Hide system info` chevron toggle, persisted across restarts).
  - Diagonal amber/black hazard stripe badge for **`PERFORMANCE MODE: ENGAGED`** in System Center Overview and Settings.
  - Replaced native browser title popups with sharp themed tooltips, removed background watermarks and redundant badges/serial tags, and added bottom-right toast notifications on control updates and errors.
  - Enlarged LED Keyboard preview and wheel layout alongside cleaner System Center summary cards and stepped pixel loaders.
- **Fedora 45 COPR Packaging Prep & Tests:** Added [uxf-control-center.spec](./uxf-control-center.spec) and [.copr/Makefile](./.copr/Makefile) for offline mock SRPM generation and tracked `gui-tauri/src-tauri/Cargo.lock` cleanly. Added unit tests covering mascot state isolation and accent/theme storage helpers. *(COPR repositories are not enabled yet; packaging files are prepared in the repo for upcoming builds.)*

---

## Feature Overview

All hardware controls below are tested on an **Acer Aspire 7 A715-79G** running **Fedora 45** (`x86_64`). *(The GIF/PNG previews below were captured on `v2.0.2-6` to show core hardware workflows prior to the `v3.0.0` UI redesign.)*

### 1. System Dashboard

Monitor thermals, frequencies, memory, storage, and cooling in one view:

- **Cooling & Fan Control:** Live CPU and GPU fan RPM gauges with **Auto** and **Max** fan mode switching.
- **Power Modes:** **Performance**, **Balanced**, and **Power Saving** profiles synchronized with GNOME Quick Settings (`tuned-ppd`).
- **Live Telemetry & Collapsible Header:** CPU tachometer, GPU utilization/VRAM/temperature bars, circular Memory & Storage gauges, and a collapsible hardware summary header.
- **Preferences & Desktop Controls:** Toggle **Super Lock**, **Super-Fn Swap**, **Camera**, **Touchpad**, **Num Lock**, **Scroll Lock**, and **Caps Lock** (based on firmware/board support), and adjust **Blue Light Filter** (GNOME Night Light), **Screen Brightness**, and **Volume**.

<img src="docs/media/system-dashboard.gif" alt="UXF-Control-Center System Dashboard Preview" width="100%" />

---

### 2. AMOLED Dark, Light Mode & Accent Themes

- **AMOLED Dark & Light Mode:** Pure black `#000000` dark theme and high-contrast `#FFFFFF` light theme via the title-bar Moon/Sun button.
- **Accent Themes:** Choose **Cyber Lime** (`#9BF000`), **Sakura Pink** (`#FF4F9A`), **Synthwave** (`#B967FF`), or **Ice Cyan** (`#4DD8FF`) from the Settings modal, while semantic power-mode colors and keyboard RGB lighting stay independent.
- **Persistent Preferences:** Light/dark mode, accent theme, splash toggle, and header collapse state persist across launches.

<img src="docs/media/dark-light-mode.gif" alt="UXF-Control-Center AMOLED Dark Mode and Light Mode Switch" width="100%" />

---

### 3. LED Keyboard

Control the single-zone RGB keyboard backlight with an interactive keyboard preview:

- **Lighting Modes:** **Static** (custom RGB), **Breathing**, and **Rainbow**.
- **Color Backlight Wheel:** 12-segment circular color wheel with live hex readout and real-time keycap preview.
- **Brightness & Sleep Timer:** Smooth `0%`–`100%` brightness control and configurable idle **Keyboard Sleep Timer** (`Hr` / `Min` / `Sec` with Enable/Disable), plus clear firmware readouts when boot effects are unsupported.

<img src="docs/media/led-keyboard.gif" alt="UXF-Control-Center LED Keyboard Control Preview" width="100%" />

---

### 4. System Center

Open **UXF System Center** from the bottom-left sidebar (`Ctrl+I`) across five sections:

- **Overview:** Overall system health blocks, mascot status, **PERFORMANCE MODE: ENGAGED** hazard badge, **Hardware Summary**, **Services & Drivers** (`Acer ACPI`, `DKMS Module`, `D-Bus Daemon`, `UXF Update`), and recent session log.
- **Health:** Diagnostics for Hardware Detection, `acer_acpi` backend, DKMS module integrity, D-Bus IPC, systemd services, and UEFI Secure Boot MOK status with one-click report export.
- **Updates:** Checks installed version parity against GitHub Releases and surfaces release notes and version history without marking local hardware health as failed when offline.
- **System Info:** Hardware model, BIOS, UEFI mode, OS, kernel release, Wayland desktop, CPU, GPU, and storage layout with **Copy System Report**.
- **About:** Displays installed version (`v3.0.0`), 7-click mascot dance Easter egg, repository links, and GPL-3.0-or-later license info.

<img src="docs/media/system-center.gif" alt="UXF-Control-Center System Center Preview" width="100%" />

---

### 5. Flexikey (Planned)

**Flexikey** (custom key remapping and macros) appears as a **Coming Soon** placeholder and is not yet enabled in `v3.0.0`.

<img src="docs/media/flexikey.png" alt="UXF-Control-Center Flexikey Placeholder" width="100%" />

---

### 6. FlexiCharger (Planned)

**FlexiCharger** (battery charge limit threshold control) appears as **Coming Soon** and is not yet enabled on the tested Acer Aspire 7 A715-79G platform in `v3.0.0`.

<img src="docs/media/flexicharger.png" alt="UXF-Control-Center FlexiCharger Placeholder" width="100%" />

---

## Supported Hardware

Different Acer laptop models expose different embedded controllers (EC), ACPI methods, and WMI interfaces.

### Tested & Verified
- **Laptop:** Acer Aspire 7 A715-79G (`AlgAl15g53`, Intel Core 5 210H, NVIDIA RTX 3050 / Intel Arc)
- **Operating System:** Fedora 45 (`x86_64`, GNOME Wayland)
- **Verified Features:** `acer_acpi` + `acer_io` fan control (`Auto` / `Max`) and dual fan RPM readout, single-zone RGB keyboard lighting (`Static`, `Breathing`, `Rainbow`, brightness, sleep timer), Power Mode sync (`Performance`, `Balanced`, `Power Saving`), live CPU/GPU telemetry, Preferences & Desktop Controls, Accent Themes / Settings / Mascot UI, and System Center diagnostics.

### Other Acer Models & Unrecognized Systems
- Other Acer gaming laptops may probe `acer_acpi` or `acer_wmi` dynamically, though fan, keyboard, and EC features are **not guaranteed** on untested hardware.
- If launched on unrecognized or non-Acer hardware, the app safely avoids unsupported low-level EC writes.

---

## Installation (Fedora 45 / x86_64)

UXF-Control-Center can be built and installed as an RPM package (`uxf-control-center-3.0.0-1.x86_64.rpm`) containing the desktop app, `acer-control-daemon`, DKMS kernel driver, udev rules, D-Bus policies, and systemd unit.

### 1. Download or Build the RPM
- Check [GitHub Releases](https://github.com/Urxfather/UXF-Control-Center/releases) for published RPM builds, or build `dist/uxf-control-center-3.0.0-1.x86_64.rpm` from `v3.0.0` source using the instructions below.

### 2. Install or Upgrade with DNF

For a fresh installation:

```bash
sudo dnf install ./uxf-control-center-3.0.0-1.x86_64.rpm
```

To upgrade an existing installation (such as `2.0.2-6` or legacy `acer-control-center`):

```bash
sudo dnf upgrade ./uxf-control-center-3.0.0-1.x86_64.rpm
```

> [!NOTE]
> If UEFI **Secure Boot** is enabled on your laptop and this is your first DKMS install, enroll the DKMS MOK key (`sudo mokutil --import /var/lib/dkms/mok.pub`) when prompted so the signed kernel modules load on reboot.

### 3. Launch

Open **UXF-Control-Center** from your desktop application menu, or run:

```bash
uxf-control-center
```

<details>
<summary>Building from source & troubleshooting</summary>

#### Build Dependencies (Fedora)
```bash
sudo dnf install \
    gcc gcc-c++ make cmake meson ninja-build \
    kernel-devel-matched dkms \
    rust cargo nodejs npm \
    webkit2gtk4.1-devel openssl-devel libappindicator-gtk3-devel
```

#### Build RPM from Source
```bash
git clone --branch v3.0.0 https://github.com/Urxfather/UXF-Control-Center.git
cd UXF-Control-Center
LIBDIR=/usr/lib64 packaging/build-package.sh rpm
```
The output RPM will be created at `dist/uxf-control-center-3.0.0-1.x86_64.rpm`. Fedora 45 COPR packaging definitions ([uxf-control-center.spec](./uxf-control-center.spec) and [.copr/Makefile](./.copr/Makefile)) are also included in the repository root for future COPR builds.

#### Basic Troubleshooting
- **Check daemon status:** `systemctl status acer-control-daemon.service`
- **Check kernel modules:** `lsmod | grep acer`
- **Rebuild DKMS after a kernel update:** `sudo dnf install kernel-devel-matched && sudo dkms autoinstall`

</details>

---

## Contributing

Bug reports, verified hardware diagnostics, and pull requests are welcome:

- **Bug Reports & Feature Requests:** [GitHub Issues](https://github.com/Urxfather/UXF-Control-Center/issues)
- **Pull Requests:** [GitHub Pull Requests](https://github.com/Urxfather/UXF-Control-Center/pulls)

When reporting hardware behavior on another Acer laptop model, please include your DMI model details (`/sys/class/dmi/id/product_name` and `board_name`), Fedora/kernel version, and `uxf-control-center` Health diagnostics output.

---

## License and Acknowledgements

- **License:** [GNU General Public License v3.0 or later (GPL-3.0-or-later)](./LICENSE)
- **Project Maintainer:** Urxfather (`UXF⚡`)
- **Upstream Acknowledgements:** Originally derived from `acer-control-center` by Stanly Silas and contributors under GPL-3.0-or-later.
- **Third-Party Components:** Uses Tauri, React, Vite, [Lucide Icons](./gui/resources/icons/LUCIDE-LICENSE), [Chakra Petch](./gui-tauri/src/assets/fonts/CHAKRA-PETCH-LICENSE), [Rajdhani](./gui-tauri/src/assets/fonts/RAJDHANI-LICENSE), and [JetBrains Mono](./gui-tauri/src/assets/fonts/JETBRAINS-MONO-LICENSE) fonts.
