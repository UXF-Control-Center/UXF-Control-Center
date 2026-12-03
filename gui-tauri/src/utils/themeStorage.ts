export type UiTheme = "dark" | "light";
export type AccentTheme = "lime" | "pink" | "synthwave" | "cyan";

export interface AccentThemeOption {
  id: AccentTheme;
  name: string;
  hexDark: string;
  hexLightText: string;
}

export const ACCENT_THEMES: readonly AccentThemeOption[] = [
  { id: "lime", name: "Cyber Lime", hexDark: "#9BF000", hexLightText: "#5E9A00" },
  { id: "pink", name: "Sakura Pink", hexDark: "#FF4F9A", hexLightText: "#D6246E" },
  { id: "synthwave", name: "Synthwave", hexDark: "#B967FF", hexLightText: "#7B3FE4" },
  { id: "cyan", name: "Ice Cyan", hexDark: "#4DD8FF", hexLightText: "#0A8CB5" },
] as const;

export const THEME_STORAGE_KEY = "uxf_theme_mode";
export const ACCENT_STORAGE_KEY = "uxf_accent_theme";
export const SHOW_SPLASH_STORAGE_KEY = "uxf_show_splash";
export const SYSTEM_HEADER_COLLAPSED_KEY = "uxf_system_header_collapsed";

export function parseStoredTheme(raw: string | null | undefined): UiTheme | null {
  if (typeof raw !== "string") {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === "dark" || normalized === "light") {
    return normalized;
  }
  return null;
}

export function parseStoredAccent(
  raw: string | null | undefined
): AccentTheme | null {
  if (typeof raw !== "string") {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if (
    normalized === "lime" ||
    normalized === "pink" ||
    normalized === "synthwave" ||
    normalized === "cyan"
  ) {
    return normalized;
  }
  return null;
}

export function parseStoredBoolean(
  raw: string | null | undefined
): boolean | null {
  if (typeof raw !== "string") {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return null;
}

export function readInitialTheme(
  storage?: Pick<Storage, "getItem"> | null
): UiTheme {
  try {
    const target =
      storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    const stored = parseStoredTheme(target?.getItem(THEME_STORAGE_KEY));
    if (stored) {
      return stored;
    }
  } catch {
    // Ignore outside browser / restricted storage environments.
  }
  return "dark";
}

export function readInitialAccent(
  storage?: Pick<Storage, "getItem"> | null
): AccentTheme {
  try {
    const target =
      storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    const stored = parseStoredAccent(target?.getItem(ACCENT_STORAGE_KEY));
    if (stored) {
      return stored;
    }
  } catch {
    // Ignore outside browser / restricted storage environments.
  }
  return "lime";
}

export function readInitialShowSplash(
  storage?: Pick<Storage, "getItem"> | null
): boolean {
  try {
    const target =
      storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    const stored = parseStoredBoolean(target?.getItem(SHOW_SPLASH_STORAGE_KEY));
    if (stored !== null) {
      return stored;
    }
  } catch {
    // Ignore outside browser / restricted storage environments.
  }
  return true;
}

export function readInitialSystemHeaderCollapsed(
  storage?: Pick<Storage, "getItem"> | null
): boolean {
  try {
    const target =
      storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    const stored = parseStoredBoolean(
      target?.getItem(SYSTEM_HEADER_COLLAPSED_KEY)
    );
    if (stored !== null) {
      return stored;
    }
  } catch {
    // Ignore outside browser / restricted storage environments.
  }
  return false;
}
