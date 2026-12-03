import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMascot } from "../context/MascotContext";
import { useToast } from "../context/ToastContext";
import type { PreferencesState } from "../types/preferences";

export function usePreferences(isActive = true) {
  const { triggerHop, triggerTransientError } = useMascot();
  const { showToast } = useToast();
  const [preferences, setPreferences] = useState<PreferencesState | null>(null);
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;
  const lastRefreshMsRef = useRef(0);

  const refresh = useCallback(async () => {
    const now = Date.now();
    lastRefreshMsRef.current = now;
    try {
      const next = await invoke<PreferencesState>("get_preferences_state");
      setPreferences(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unlisten: UnlistenFn | null = null;

    const init = async () => {
      try {
        unlisten = await listen<PreferencesState>(
          "preferences-updated",
          (event) => {
            if (active && event.payload) {
              setPreferences(event.payload);
              setError(null);
            }
          }
        );
      } catch (err) {
        console.warn("Preferences event listener unavailable:", err);
      }

      if (active) {
        await refresh();
      }
    };

    const onWindowFocus = () => {
      if (active && isActiveRef.current && Date.now() - lastRefreshMsRef.current > 1500) {
        void refresh();
      }
    };

    void init();
    window.addEventListener("focus", onWindowFocus);

    return () => {
      active = false;
      window.removeEventListener("focus", onWindowFocus);
      if (unlisten) {
        unlisten();
      }
    };
  }, [refresh]);

  const togglePreference = useCallback(
    async (id: string) => {
      setPendingIds((prev) => ({ ...prev, [id]: true }));
      setError(null);
      try {
        const next = await invoke<PreferencesState>("toggle_preference", { id });
        setPreferences(next);
        const item = next.items.find((i) => i.id === id);
        triggerHop();
        showToast({
          tone: "lime",
          kaomoji: "(｀・ω・´)",
          message: `${item?.label ?? id} ${item?.active ? "on" : "off"} ho gaya!`,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        triggerTransientError();
        showToast({
          tone: "red",
          kaomoji: "(╥﹏╥)",
          message: "Daemon band hai",
        });
        void refresh();
      } finally {
        setPendingIds((prev) => {
          const updated = { ...prev };
          delete updated[id];
          return updated;
        });
      }
    },
    [refresh, showToast, triggerHop, triggerTransientError]
  );

  return {
    preferences,
    pendingIds,
    error,
    refresh,
    togglePreference,
  };
}
