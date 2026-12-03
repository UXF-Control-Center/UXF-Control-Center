import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  ACCENT_STORAGE_KEY,
  parseStoredAccent,
  parseStoredTheme,
  readInitialAccent,
  readInitialTheme,
  THEME_STORAGE_KEY,
  type AccentTheme,
  type UiTheme,
} from "../utils/themeStorage";

export {
  ACCENT_STORAGE_KEY,
  parseStoredAccent,
  parseStoredTheme,
  readInitialAccent,
  readInitialTheme,
  THEME_STORAGE_KEY,
};
export type { AccentTheme, UiTheme };

function applyDocumentTheme(theme: UiTheme) {
  if (typeof document === "undefined") {
    return;
  }
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
}

function applyDocumentAccent(accent: AccentTheme) {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.setAttribute("data-accent", accent);
}

interface ThemeContextValue {
  theme: UiTheme;
  accent: AccentTheme;
  setTheme: (next: UiTheme) => void;
  toggleTheme: () => void;
  setAccent: (next: AccentTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  accent: "lime",
  setTheme: () => {},
  toggleTheme: () => {},
  setAccent: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<UiTheme>(() => {
    const initial = readInitialTheme();
    applyDocumentTheme(initial);
    return initial;
  });

  const [accent, setAccentState] = useState<AccentTheme>(() => {
    const initial = readInitialAccent();
    applyDocumentAccent(initial);
    return initial;
  });

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  useEffect(() => {
    applyDocumentAccent(accent);
  }, [accent]);

  // Hydrate dark/light theme from on-disk config ONLY if localStorage has no saved preference yet.
  useEffect(() => {
    let active = true;
    let hasLocal = false;
    try {
      hasLocal =
        parseStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY)) !==
        null;
    } catch {
      hasLocal = false;
    }

    if (hasLocal) {
      // Ensure disk config matches localStorage if missing on disk.
      void invoke<string | null>("get_ui_theme")
        .then((diskTheme) => {
          if (active && diskTheme === null) {
            void invoke("set_ui_theme", { theme }).catch(() => {});
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }

    void invoke<string | null>("get_ui_theme")
      .then((diskTheme) => {
        const parsed = parseStoredTheme(diskTheme);
        if (active && parsed) {
          setThemeState(parsed);
          applyDocumentTheme(parsed);
          try {
            window.localStorage.setItem(THEME_STORAGE_KEY, parsed);
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const persistTheme = useCallback((next: UiTheme) => {
    setThemeState(next);
    applyDocumentTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    void invoke("set_ui_theme", { theme: next }).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: UiTheme = prev === "dark" ? "light" : "dark";
      applyDocumentTheme(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      void invoke("set_ui_theme", { theme: next }).catch(() => {});
      return next;
    });
  }, []);

  const persistAccent = useCallback((next: AccentTheme) => {
    applyDocumentAccent(next);
    setAccentState(next);
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        accent,
        setTheme: persistTheme,
        toggleTheme,
        setAccent: persistAccent,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
