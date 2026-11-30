# UXF-Control-Center

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Platform: Fedora Linux](https://img.shields.io/badge/Platform-Fedora%2045-blue.svg)](https://fedoraproject.org/)
[![Architecture: x86_64](https://img.shields.io/badge/Arch-x86__64-brightgreen.svg)]()
[![Release: v2.0.2-6](https://img.shields.io/badge/Release-v2.0.2--6-orange.svg)](https://github.com/Urxfather/UXF-Control-Center/releases)

**UXF-Control-Center** is a modern Linux control center and hardware driver suite built for supported Acer laptops.

It combines a fast desktop app (**Tauri v2 + React**) with a native background system service (`acer-control-daemon`) and DKMS kernel drivers (`acer_keyboard`, `acer_acpi`, `acer_io`) to give Linux users clean control over fan speeds, system power modes, thermal monitoring, RGB keyboard lighting, and desktop preferences.

---

## Feature Showcase

All previews below were captured on an **Acer Aspire 7 A715-79G** running **Fedora 45**.

### 1. System Dashboard

The main dashboard gives you live hardware monitoring and quick system controls in one view:

- **Cooling & Fan Control:** Watch real-time CPU and GPU fan RPM gauges and switch between **Auto** and **Max** fan speeds.
- **Power Modes:** Switch cleanly between **Performance**, **Balanced**, and **Power Saving** modes, synchronized with GNOME Quick Settings (`tuned-ppd`).
- **Live Telemetry:** Track live CPU clock speed, utilization, and temperature on the central tachometer, alongside GPU frequency/load and circular Memory & Storage gauges.
- **Preferences & Configuration:** Toggle **Super Lock**, **Super-Fn Swap**, **Camera**, **Touchpad**, **Num Lock**, and **Caps Lock** (based on board support), and adjust **Blue Light Filter** (GNOME Night Light), display **Brightness**, and system **Volume**.

<img src="docs/media/system-dashboard.gif" alt="UXF-Control-Center System Dashboard Preview" width="100%" />

---

### 2. Dark Mode & Light Mode

Customize the appearance to match your desktop theme or lighting environment:

- **AMOLED Dark Mode:** Pure `#000000` black background across the window, sidebar, cards, and modals.
- **Light Mode:** Clean `#FFFFFF` white background with high-contrast dark text and preserved indicator accents.
- **Title Bar Theme Toggle:** Switch themes instantly at any time using the Moon/Sun button beside the window controls.
- **Persistent Preference:** Your selected theme stays saved across application restarts.

<img src="docs/media/dark-light-mode.gif" alt="UXF-Control-Center AMOLED Dark Mode and Light Mode Switch" width="100%" />

---

### 3. LED Keyboard

Control your laptop's single-zone RGB keyboard backlight with a live interactive preview:

- **Lighting Modes:** Choose between **Static** (single custom color), **Breathing** (smooth pulsing), and **Rainbow** (continuous spectrum cycle).
- **Color Backlight Wheel:** Pick colors from the 12-segment circular color wheel with live hex display and real-time preview across all keys.
- **Brightness & Sleep Timer:** Adjust keyboard backlight **Brightness** (`0%` to `100%`) and configure an idle **Keyboard Sleep Timer** (`Hr` / `Min` / `Sec` with Enable/Disable). Boot lighting status is also shown cleanly when unsupported by firmware.

<img src="docs/media/led-keyboard.gif" alt="UXF-Control-Center LED Keyboard Control Preview" width="100%" />

---

### 4. System Center

Open **UXF System Center** from the bottom-left sidebar (`Ctrl+I`) for diagnostics, updates, and system details across five tabs:

- **Overview:** Displays overall system health, uptime, hardware summary bars, service/driver status (`Acer ACPI`, `DKMS Module`, `D-Bus Daemon`, `UXF Update`), and a live session activity log.
- **Health:** Runs subsystem checks (Hardware Detection, `acer_acpi` backend, DKMS module integrity, D-Bus IPC, systemd units, and UEFI Secure Boot MOK signing key status) with expandable details.
- **Updates:** Checks installed version parity against official GitHub Releases, displays release notes and update history, and opens release downloads.
- **System Info:** Lists hardware model, BIOS, UEFI mode, OS, kernel, Wayland desktop, CPU, GPU, and storage layout with a one-click **Copy System Report** button.
- **About:** Shows app version (`v2.0.2-6`), maintainer details, repository links, and GPL-3.0-or-later license credits.

<img src="docs/media/system-center.gif" alt="UXF-Control-Center System Center Preview" width="100%" />

---

### 5. Flexikey

**Flexikey** (custom key remapping and macro configuration) is planned for a future update. It currently appears in the navigation bar with a clean **Coming Soon** placeholder screen and is not yet enabled in `v2.0.2-6`.

<img src="docs/media/flexikey.png" alt="UXF-Control-Center Flexikey Placeholder" width="100%" />

---

### 6. FlexiCharger

**FlexiCharger** (battery charge limit threshold control) is currently shown as **Coming Soon**. Battery charge thresholds are not yet supported on the tested Acer Aspire 7 A715-79G platform in `v2.0.2-6`.

<img src="docs/media/flexicharger.png" alt="UXF-Control-Center FlexiCharger Placeholder" width="100%" />

---

## Supported Hardware

Different Acer laptop models use different embedded controllers (EC), ACPI methods, and WMI interfaces.

### Tested & Verified
- **Laptop:** Acer Aspire 7 A715-79G (`AlgAl15g53`, Intel Core 5 210H, NVIDIA RTX 3050 / Intel Arc)
- **Operating System:** Fedora 45 (`x86_64`, GNOME Wayland)
- **Verified Features:** `acer_acpi` + `acer_io` fan control (`Auto` / `Max`) and dual fan RPM readout, single-zone RGB keyboard lighting (`Static`, `Breathing`, `Rainbow`, brightness, sleep timer), Power Mode sync (`Performance`, `Balanced`, `Power Saving`), live CPU/GPU telemetry, Preferences & Configuration controls, and System Center diagnostics.

### Other Acer Models & Unrecognized Systems
- Other Acer gaming laptops may probe `acer_acpi` or `acer_wmi` dynamically, though fan, keyboard, and EC features are **not guaranteed** on untested hardware.
- If launched on unrecognized or non-Acer hardware, the app safely avoids unsupported low-level EC writes.

---

## Installation (Fedora 45 / x86_64)

UXF-Control-Center is packaged as an RPM (`uxf-control-center-2.0.2-6.x86_64.rpm`) that sets up the GUI, `acer-control-daemon`, DKMS kernel driver, udev rules, and systemd unit automatically.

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
git clone https://github.com/Urxfather/UXF-Control-Center.git
cd UXF-Control-Center
LIBDIR=/usr/lib64 packaging/build-package.sh rpm
```
The output RPM will be created at `dist/uxf-control-center-2.0.2-6.x86_64.rpm`.

#### Basic Troubleshooting
- **Check daemon status:** `systemctl status acer-control-daemon.service`
- **Check kernel modules:** `lsmod | grep acer`
- **Rebuild DKMS after a kernel update:** `sudo dnf install kernel-devel-matched && sudo dkms autoinstall`

</details>

---

## Contributing

Contributions, bug reports, and verified hardware diagnostics are welcome:

- **Bug Reports & Feature Requests:** [GitHub Issues](https://github.com/Urxfather/UXF-Control-Center/issues)
- **Pull Requests:** [GitHub Pull Requests](https://github.com/Urxfather/UXF-Control-Center/pulls)

When reporting hardware behavior on a new Acer laptop model, please include your DMI model details (`/sys/class/dmi/id/product_name` and `board_name`), Fedora/kernel version, and `uxf-control-center` Health diagnostics output.

---

## License and Acknowledgements

- **License:** [GNU General Public License v3.0 or later (GPL-3.0-or-later)](./LICENSE)
- **Project Maintainer:** Urxfather (`UXF⚡`)
- **Upstream Acknowledgements:** Originally derived from `acer-control-center` by Stanly Silas and contributors under GPL-3.0-or-later.
- **Third-Party Components:** Uses Tauri, React, Vite, [Lucide Icons](./gui/resources/icons/LUCIDE-LICENSE), Inter, and JetBrains Mono fonts.
