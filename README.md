<p align="center">
  <img src="gui-tauri/src-tauri/icons/icon.svg" alt="UXF Control Center Icon" width="112" height="112" />
</p>

<h1 align="center">UXF Control Center</h1>

<p align="center">
  A modern native Linux control center for supported Acer gaming laptops — fan control, power profiles, live CPU/GPU telemetry, RGB keyboard lighting, and system health diagnostics in one fast Tauri + React app.
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPLv3-blue.svg" alt="License: GPL v3" /></a>
  <a href="https://fedoraproject.org/"><img src="https://img.shields.io/badge/Platform-Fedora%2045-3c6eb4.svg" alt="Platform: Fedora 45" /></a>
  <a href="https://github.com/UXF-Control-Center/UXF-Control-Center/releases/tag/v3.0.2-9"><img src="https://img.shields.io/badge/Release-v3.0.2--9-33d17a.svg" alt="Release: v3.0.2-9" /></a>
  <a href="https://copr.fedorainfracloud.org/coprs/uxf01/uxf-control-center/"><img src="https://img.shields.io/badge/COPR-uxf01%2Fuxf--control--center-2ec27e.svg" alt="Fedora COPR" /></a>
  <img src="https://img.shields.io/badge/Arch-x86__64-informational.svg" alt="Architecture: x86_64" />
</p>

---

## Highlights

- **GNOME / Libadwaita App Icon:** Clean hand-crafted scalable SVG (`Fan + Flash`) with crisp PNGs (`32×32` through `512×512`) and hicolor theme integration.
- **Full Fan & Thermal Telemetry:** Switch fans between **Auto** and **Max** and monitor live CPU/GPU RPMs, temperatures, clocks, memory, and storage.
- **Power Profiles Synced with GNOME:** Switch between **Performance**, **Balanced**, and **Power Saving** via `tuned-ppd`.
- **RGB Keyboard Control:** **Static**, **Breathing**, and **Rainbow** effects, interactive color wheel, backlight brightness (`0%–100%`), and idle sleep timer.
- **System Center (`Ctrl+I`):** Health diagnostics (`6/6` subsystem checks), GitHub update checker, system info export, and release notes.
- **Themes & Smooth UI:** **AMOLED Dark** and **Light** modes with four accent themes (**Cyber Lime**, **Sakura Pink**, **Synthwave**, **Ice Cyan**), UXF Mascot status indicator, and lightweight GPU-composited animations tuned for Wayland / WebKitGTK.
- **Side-by-Side Coexistence:** Uses isolated namespaces (`uxf-control-daemon`, `io.github.uxf.ControlCenter`, `uxf-acer-keyboard` DKMS, private `/usr/lib64/uxf-control-center/`) so it can coexist cleanly with other Acer utilities such as `acerctl`.

---

## Screenshots & Previews

*(Recorded on v2.0.2-6 prior to the v3.x visual refresh.)*

| System Dashboard | Dark & Light Mode |
| :---: | :---: |
| <img src="docs/media/system-dashboard.gif" alt="System Dashboard" width="100%" /> | <img src="docs/media/dark-light-mode.gif" alt="Dark and Light Mode" width="100%" /> |

| LED Keyboard | System Center (`Ctrl+I`) |
| :---: | :---: |
| <img src="docs/media/led-keyboard.gif" alt="LED Keyboard" width="100%" /> | <img src="docs/media/system-center.gif" alt="System Center" width="100%" /> |

> **Planned Features:** **Flexikey** and **FlexiCharger** are currently marked **Coming Soon** and are not active yet.

---

## Supported Hardware

| Model | Platform | Status |
| :--- | :--- | :--- |
| **Acer Aspire 7 A715-79G** | `AlgAl15g53` · Intel Core 5 210H · NVIDIA RTX 3050 · Fedora 45 (`x86_64`, GNOME Wayland) | **Verified** |
| **Other Acer Laptops** | ACPI / WMI safe probe | Experimental (untested) |

Non-Acer systems safely skip unsupported embedded-controller writes.

---

## Installation (Fedora 45 `x86_64`)

### Option 1 — Fedora COPR (Recommended)

```bash
sudo dnf copr enable uxf01/uxf-control-center
sudo dnf install uxf-control-center
```

### Option 2 — Direct RPM from GitHub Releases

Download `uxf-control-center-3.0.2-9.x86_64.rpm` from [GitHub Releases](https://github.com/UXF-Control-Center/UXF-Control-Center/releases/tag/v3.0.2-9):

```bash
sudo dnf upgrade --setopt=install_weak_deps=False ./uxf-control-center-3.0.2-9.x86_64.rpm
```

**SHA-256 (`v3.0.2-9`):**
```text
4bc6d0b9f9ea5108541fd38f40dcbf6e32a914ccd07f09ac9370502dd6c21716  uxf-control-center-3.0.2-9.x86_64.rpm
```

> [!NOTE]
> If **UEFI Secure Boot** is enabled on your laptop and this is your first DKMS install, enroll the DKMS MOK key (`sudo mokutil --import /var/lib/dkms/mok.pub`) when prompted so the kernel modules load after reboot.

### Launch

Open **UXF-Control-Center** from your GNOME application menu, or run:

```bash
uxf-control-center
```

---

## Build From Source & Troubleshooting

<details>
<summary>Expand build instructions & diagnostics</summary>

### Build Dependencies (Fedora)

```bash
sudo dnf install \
    gcc gcc-c++ make cmake meson ninja-build \
    kernel-devel-matched dkms \
    rust cargo nodejs npm \
    webkit2gtk4.1-devel openssl-devel libappindicator-gtk3-devel
```

### Build RPM

```bash
git clone https://github.com/UXF-Control-Center/UXF-Control-Center.git
cd UXF-Control-Center
LIBDIR=/usr/lib64 packaging/build-package.sh rpm
```

The package is written to `dist/uxf-control-center-3.0.2-9.x86_64.rpm`. COPR packaging files are maintained in [uxf-control-center.spec](./uxf-control-center.spec) and [.copr/Makefile](./.copr/Makefile), and version synchronization is verified by [scripts/validate-versions.sh](./scripts/validate-versions.sh).

### Quick Diagnostics

```bash
systemctl status uxf-control-daemon.service
dkms status uxf-acer-keyboard
lsmod | grep acer
rpm -V uxf-control-center
```

</details>

---

## Contributing

Bug reports, hardware compatibility logs, and pull requests are welcome:
- [Report a Bug](https://github.com/UXF-Control-Center/UXF-Control-Center/issues/new?template=bug_report.yml)
- [Submit Hardware Report](https://github.com/UXF-Control-Center/UXF-Control-Center/issues/new?template=hardware_report.yml)
- [Pull Requests](https://github.com/UXF-Control-Center/UXF-Control-Center/pulls)

---

## License & Attribution

- **License:** [GNU General Public License v3.0 or later (GPL-3.0-or-later)](./LICENSE)
- **Maintainer:** Urxfather (`UXF⚡`)
- **Upstream Attribution:** Derived from `acer-control-center` by Stanly Silas and contributors under GPL-3.0-or-later.
- **Bundled Fonts & Icons:** [Lucide Icons](./gui/resources/icons/LUCIDE-LICENSE), [Chakra Petch](./gui-tauri/src/assets/fonts/CHAKRA-PETCH-LICENSE), [Rajdhani](./gui-tauri/src/assets/fonts/RAJDHANI-LICENSE), and [JetBrains Mono](./gui-tauri/src/assets/fonts/JETBRAINS-MONO-LICENSE).
