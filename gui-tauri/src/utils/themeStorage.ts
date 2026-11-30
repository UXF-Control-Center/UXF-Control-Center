export type UiTheme = "dark" | "light";

export const THEME_STORAGE_KEY = "uxf_theme_mode";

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

export function readInitialTheme(storage?: Pick<Storage, "getItem"> | null): UiTheme {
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
