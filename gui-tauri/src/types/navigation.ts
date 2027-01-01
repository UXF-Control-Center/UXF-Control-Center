export type NavSectionId =
  | "system"
  | "keyboard"
  | "flexikey"
  | "flexicharger"
  | "system-center";

export type SystemCenterTabId =
  | "overview"
  | "health"
  | "updates"
  | "system-info"
  | "about";

export interface NavSection {
  id: Exclude<NavSectionId, "system-center">;
  label: string;
  placeholderHeading: string;
  placeholderNote: string;
}

export const DEFAULT_SECTION: NavSectionId = "system";

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: "system",
    label: "System",
    placeholderHeading: "System Dashboard",
    placeholderNote:
      "Telemetry, power profiles, and desktop controls powered by standard Linux userspace interfaces.",
  },
  {
    id: "keyboard",
    label: "LED Keyboard",
    placeholderHeading: "LED Keyboard — Kernel Module Required",
    placeholderNote:
      "RGB backlight zones, lighting modes, and brightness controls require the optional Acer DKMS kernel module (/dev/acer_io) and are unavailable in Userspace Mode.",
  },
  {
    id: "flexikey",
    label: "Flexikey",
    placeholderHeading: "Flexikey — Coming Soon",
    placeholderNote:
      "Key mapping and macro configuration support is not yet implemented in this release.",
  },
  {
    id: "flexicharger",
    label: "FlexiCharger",
    placeholderHeading: "FlexiCharger — Kernel Module Required",
    placeholderNote:
      "Battery charge threshold controls require hardware/kernel EC support (/dev/acer_io) not available in standard Linux userspace on this laptop.",
  },
];

export const SYSTEM_CENTER_TABS: readonly {
  id: SystemCenterTabId;
  label: string;
}[] = [
  { id: "overview", label: "Overview" },
  { id: "health", label: "Health" },
  { id: "updates", label: "Updates" },
  { id: "system-info", label: "System Info" },
  { id: "about", label: "About" },
];
