# UXF-Control-Center ⚡🎮

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Platform: Fedora Linux](https://img.shields.io/badge/Platform-Fedora%2045-blue.svg)](https://fedoraproject.org/)
[![Architecture: x86_64](https://img.shields.io/badge/Arch-x86__64-brightgreen.svg)]()
[![Release: v2.0.2-6](https://img.shields.io/badge/Release-v2.0.2--6-orange.svg)](https://github.com/Urxfather/UXF-Control-Center/releases)

**UXF-Control-Center** is a fast, sharp-looking Linux control center and hardware driver suite built for supported Acer gaming laptops. 😎🔥

It pairs a native desktop app (**Tauri v2 + React**) with a background system service (`acer-control-daemon`) and DKMS kernel drivers (`acer_keyboard`, `acer_acpi`, `acer_io`) so you get direct control over cooling fans, power modes, live CPU/GPU telemetry, RGB keyboard lighting, and desktop controls without leaving Linux. 🚀

---

## What's New in the Latest Update ✨🔥

Today's update brings a full visual overhaul, theme customization, our custom UXF Mascot, and packaging/stability improvements while keeping `v2.0.2-6` hardware behavior intact:

- **Sharp Tactical UI & Local Typography 🅰️:** Bundled **Chakra Petch** (UI), **JetBrains Mono** (telemetry & diagnostics), and **Rajdhani** (Devanagari splash subtitle/status text) locally inside the app — zero external font CDNs. Sharp `0px` panel geometry, `12px × 12px` accent corner brackets, subtle scan-line panel texture, cleaner spacing across `1366×768` and `1920×1080`, enlarged `92px` sidebar (`224px` expanded) with active accent rails, and crisp smooth micro-animations (`prefers-reduced-motion` aware).
- **AMOLED Dark, Light Mode & 4 Accent Themes 🎨:** Switch between **AMOLED Dark (`#000000`)** and **Light (`#FFFFFF`)** modes from the top bar, and pick from **4 accent themes** — **Cyber Lime** (`#9BF000`), **Sakura Pink** (`#FF4F9A`), **Synthwave** (`#B967FF`), and **Ice Cyan** (`#4DD8FF`) — each with tuned dark and high-contrast light palettes. Power mode semantics and custom keyboard RGB backlight colors stay independent from your UI accent.
- **Full Settings Modal ⚙️:** Clicking the gear icon opens a full centered Settings modal (supports `X`, `Esc`, backdrop click, and keyboard focus trapping) featuring:
  - **Mascot Preview Card:** Local emotion previews for **HAPPY** (*All healthy*), **WORRIED** (*Check failed*), and **WINK** (*Up to date*).
  - **About Logo + Easter Egg:** Click the mascot logo **7 times** (in Settings or System Center **About**) to trigger a 2-second pixel dance animation! 🕺⚡
  - **Splash Screen Switch:** Enable or disable the startup boot screen anytime.
  - **Small Details & Themes Cards:** Shows the **PERFORMANCE MODE: ENGAGED** hazard badge, stepped pixel loaders, and live theme selector cards.
- **Startup Splash Screen 🚀:** AMOLED startup overlay checking `acer_acpi`, D-Bus daemon (`io.github.stanlysilas.AcerControl`), Secure Boot MOK enrollment, and telemetry readiness with a live progress bar, Hindi tagline (`आपके लैपटॉप का कंट्रोल रूम`), `UXF-00 // BOOT` tag, hopping mascot, and `Continue` / `View details` recovery actions if a pre-check fails.
- **UXF Mascot Expressions, Placements & Action Feedback 🤖:** Custom pixel-inspired SVG mascot shown across the **System Dashboard**, **LED Keyboard**, **System Center** (**Overview**, **Health**, **Updates**, **About**), **Settings**, and **Splash Screen** — blinking when **HAPPY**, winking in cyan on successful actions/up-to-date checks, hopping on control commits, and turning **WORRIED** only on genuine failures. Includes compact bottom-right toast alerts (`max 3`, kaomoji + Hinglish feedback) on actions.
- **Collapsible System Header, Performance Hazard Stripes & Cleaner UI 🛠️:**
  - Collapse or expand the System Dashboard's top CPU/GPU/Mascot header row anytime using the hairline chevron toggle (`Show system info` / `Hide system info`) — saved across restarts.
  - Bold diagonal amber/black hazard-stripe badge for **`PERFORMANCE MODE: ENGAGED`** in System Center Overview and Settings.
  - Replaced default browser hover popups on sidebar icons, gauges, and header controls with sharp themed tooltips, removed distracting background watermarks and redundant badges (`Single-Zone RGB`, per-page serial tags), and refreshed the LED Keyboard and System Center layouts.
- **Mascot Health State Bug Fix ✅:** Fixed a bug where unreachable GitHub Releases update checks (e.g., offline or `"Unable to reach GitHub Releases API"`) turned the global mascot **WORRIED** even when all `6/6` local system health checks passed. Local Settings previews stay completely independent of global mascot state, while genuine hardware, ACPI, D-Bus, or keyboard daemon failures still trigger **WORRIED**.
- **Fedora 45 COPR SCM Packaging Prep 📦:** Added [uxf-control-center.spec](./uxf-control-center.spec) and [.copr/Makefile](./.copr/Makefile) for offline mock SRPM builds (`2.0.2-6`) and tracked `gui-tauri/src-tauri/Cargo.lock` cleanly in Git.

---

## Feature Showcase 🎮📸

All hardware previews below were captured on an **Acer Aspire 7 A715-79G** running **Fedora 45** (`v2.0.2-6`). *(Note: The animated clips below highlight core dashboard workflows prior to the latest accent-theme/mascot visual pass.)*

### 1. System Dashboard 🔥

Monitor live thermals, clocks, memory, storage, and cooling from one tight workspace:

- **Cooling & Fan Control ❄️:** Watch real-time CPU and GPU fan RPM gauges and toggle between **Auto** and **Max** fan speeds.
- **Power Modes ⚡:** Switch cleanly between **Performance**, **Balanced**, and **Power Saving** modes synced with GNOME Quick Settings (`tuned-ppd`).
- **Live Telemetry & Collapsible Header 📊:** Track live CPU clock speed, load, and temperature on the central tachometer alongside GPU metrics and circular Memory & Storage gauges — plus collapse/expand the top hardware header row with one click.
- **Preferences & Desktop Controls 🎛️:** Toggle **Super Lock**, **Super-Fn Swap**, **Camera**, **Touchpad**, **Num Lock**, **Scroll Lock**, and **Caps Lock** (based on board support), and dial in **Blue Light Filter** (GNOME Night Light), **Screen Brightness**, and **Volume** with instant toast feedback.

<img src="docs/media/system-dashboard.gif" alt="UXF-Control-Center System Dashboard Preview" width="100%" />

---

### 2. AMOLED Dark, Light Mode & Custom Accent Themes 🎨

Match the entire app to your setup in seconds:

- **AMOLED Dark & Crisp Light Mode 🌙☀️:** Pure `#000000` black dark theme and clean `#FFFFFF` light theme, switchable instantly from the title-bar Moon/Sun button.
- **4 Accent Palettes ⚡:** Pick **Cyber Lime**, **Sakura Pink**, **Synthwave**, or **Ice Cyan** in **Settings** (`⚙️`), each automatically adapting contrast across dark and light modes.
- **Saved Across Restarts 💾:** Your light/dark mode, accent palette, splash screen preference, and collapsed header state all persist cleanly.

<img src="docs/media/dark-light-mode.gif" alt="UXF-Control-Center AMOLED Dark Mode and Light Mode Switch" width="100%" />

---

### 3. LED Keyboard ⌨️🌈

Customize your laptop's single-zone RGB keyboard backlight with a live interactive preview:

- **Lighting Modes ✨:** Switch between **Static** (custom color), **Breathing** (smooth pulse), and **Rainbow** (continuous spectrum cycle).
- **Color Backlight Wheel 🎯:** Pick colors from the circular 12-segment color wheel with live hex readout and real-time keycap preview — independent of your chosen UI accent theme.
- **Brightness & Sleep Timer ⏱️:** Dial in keyboard **Brightness** (`0%`–`100%`), adjust the sharp **Keyboard Sleep Timer** (`Hr` / `Min` / `Sec` + Enable/Disable), and check boot lighting firmware support clearly.

<img src="docs/media/led-keyboard.gif" alt="UXF-Control-Center LED Keyboard Control Preview" width="100%" />

---

### 4. System Center 🛡️

Open **UXF System Center** from the bottom-left sidebar (`Ctrl+I`) for diagnostics, update parity, and system details across five sharp tactical tabs:

- **Overview 🧭:** Live mascot status alongside **Overall Status** (`6/6` subsystem health bar), **PERFORMANCE MODE: ENGAGED** hazard badge, segmented **Hardware Summary** bars, **Services & Drivers** (`Acer ACPI`, `DKMS Module`, `D-Bus Daemon`, `UXF Update`), and recent session activity.
- **Health 🩺:** Runs live subsystem checks (Hardware Detection, `acer_acpi` backend, DKMS module integrity, D-Bus IPC, systemd services, and UEFI Secure Boot MOK status) with expandable details and one-click report copy.
- **Updates 🔄:** Checks installed `v2.0.2-6` parity against official GitHub Releases, displays release notes and version history, and lets you manually re-check without false-alarming global hardware health when offline.
- **System Info 💻:** Displays hardware model, BIOS, UEFI mode, OS, kernel, Wayland desktop, CPU, GPU, and storage layout with **Copy System Report**.
- **About ℹ️:** Shows `UXF Control Center v2.0.2-6`, interactive 7-click dancing mascot Easter egg, maintainer links, and GPL-3.0-or-later credits.

<img src="docs/media/system-center.gif" alt="UXF-Control-Center System Center Preview" width="100%" />

---

### 5. Flexikey (Planned) ⌨️🚧

**Flexikey** (custom key remapping and macros) is planned for a future update. It currently displays a clean **Coming Soon** card and is not yet enabled in `v2.0.2-6`.

<img src="docs/media/flexikey.png" alt="UXF-Control-Center Flexikey Placeholder" width="100%" />

---

### 6. FlexiCharger (Planned) 🔋🚧

**FlexiCharger** (battery charge limit threshold control) is currently shown as **Coming Soon**. Battery charge thresholds are not yet enabled on the tested Acer Aspire 7 A715-79G platform in `v2.0.2-6`.

<img src="docs/media/flexicharger.png" alt="UXF-Control-Center FlexiCharger Placeholder" width="100%" />

---

## Supported Hardware 💻

Different Acer laptop models use different embedded controllers (EC), ACPI methods, and WMI interfaces.

### Tested & Verified ✅
- **Laptop:** Acer Aspire 7 A715-79G (`AlgAl15g53`, Intel Core 5 210H, NVIDIA RTX 3050 / Intel Arc)
- **Operating System:** Fedora 45 (`x86_64`, GNOME Wayland)
- **Verified Features:** `acer_acpi` + `acer_io` fan control (`Auto` / `Max`) and dual fan RPM readout, single-zone RGB keyboard lighting (`Static`, `Breathing`, `Rainbow`, brightness, sleep timer), Power Mode sync (`Performance`, `Balanced`, `Power Saving`), live CPU/GPU telemetry, Preferences & Desktop Controls, Accent Themes / Settings / Mascot UI, and System Center diagnostics.

### Other Acer Models & Unrecognized Systems ⚠️
- Other Acer gaming laptops may probe `acer_acpi` or `acer_wmi` dynamically, though fan, keyboard, and EC features are **not guaranteed** on untested hardware.
- If launched on unrecognized or non-Acer hardware, the app safely avoids unsupported low-level EC writes.

---

## Installation (Fedora 45 / x86_64) 📦

UXF-Control-Center is packaged as an RPM (`uxf-control-center-2.0.2-6.x86_64.rpm`) that sets up the GUI, `acer-control-daemon`, DKMS kernel driver, udev rules, D-Bus policies, and systemd service automatically.

### 1. Download the RPM
Download `uxf-control-center-2.0.2-6.x86_64.rpm` from [GitHub Releases](https://github.com/Urxfather/UXF-Control-Center/releases).

### 2. Install or Upgrade with DNF

For a fresh installation:

```bash
sudo dnf install ./uxf-control-center-2.0.2-6.x86_64.rpm
```

To upgrade an existing installation:

```bash
sudo dnf upgrade ./uxf-control-center-2.0.2-6.x86_64.rpm
```

> [!NOTE]
> If UEFI **Secure Boot** is enabled on your laptop and this is your first DKMS install, enroll the DKMS MOK key (`sudo mokutil --import /var/lib/dkms/mok.pub`) when prompted so the signed kernel modules can load on reboot.

### 3. Launch 🚀

Open **UXF-Control-Center** from your desktop application menu, or run:

```bash
uxf-control-center
```

<details>
<summary>Building from source & troubleshooting 🔧</summary>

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
git clone https://github.com/Urxfather/UXF-Control-Center.git
cd UXF-Control-Center
LIBDIR=/usr/lib64 packaging/build-package.sh rpm
```
The output RPM will be created at `dist/uxf-control-center-2.0.2-6.x86_64.rpm`. Fedora COPR packaging files ([uxf-control-center.spec](./uxf-control-center.spec) and [.copr/Makefile](./.copr/Makefile)) are also included in the repository root.

#### Basic Troubleshooting
- **Check daemon status:** `systemctl status acer-control-daemon.service`
- **Check kernel modules:** `lsmod | grep acer`
- **Rebuild DKMS after a kernel update:** `sudo dnf install kernel-devel-matched && sudo dkms autoinstall`

</details>

---

## Contributing 🤝

Contributions, bug reports, and verified hardware diagnostics are welcome:

- **Bug Reports & Feature Requests:** [GitHub Issues](https://github.com/Urxfather/UXF-Control-Center/issues)
- **Pull Requests:** [GitHub Pull Requests](https://github.com/Urxfather/UXF-Control-Center/pulls)

When reporting hardware behavior on a new Acer laptop model, please include your DMI model details (`/sys/class/dmi/id/product_name` and `board_name`), Fedora/kernel version, and `uxf-control-center` Health diagnostics output.

---

## License and Acknowledgements 📜

- **License:** [GNU General Public License v3.0 or later (GPL-3.0-or-later)](./LICENSE)
- **Project Maintainer:** Urxfather (`UXF⚡`)
- **Upstream Acknowledgements:** Originally derived from `acer-control-center` by Stanly Silas and contributors under GPL-3.0-or-later.
- **Third-Party Components:** Uses Tauri, React, Vite, [Lucide Icons](./gui/resources/icons/LUCIDE-LICENSE), [Chakra Petch](./gui-tauri/src/assets/fonts/CHAKRA-PETCH-LICENSE), [Rajdhani](./gui-tauri/src/assets/fonts/RAJDHANI-LICENSE), and [JetBrains Mono](./gui-tauri/src/assets/fonts/JETBRAINS-MONO-LICENSE) fonts.
