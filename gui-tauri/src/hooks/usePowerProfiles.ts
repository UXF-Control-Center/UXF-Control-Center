import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useMascot } from "../context/MascotContext";
import { useToast } from "../context/ToastContext";
import type { PowerProfileId, PowerProfileState } from "../types/system";

const POWER_PROFILE_CHANGED_EVENT = "power-profile-changed";

export function usePowerProfiles() {
  const { triggerHop, triggerTransientError } = useMascot();
  const { showToast } = useToast();
  const [powerProfile, setPowerProfile] = useState<PowerProfileState | null>(null);
  const [powerPending, setPowerPending] = useState(false);
  const [powerError, setPowerError] = useState<string | null>(null);
  const errorTimerRef = useRef<number | null>(null);

  const showTransientError = useCallback((message: string | null) => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    setPowerError(message);
    if (message) {
      errorTimerRef.current = window.setTimeout(() => {
        setPowerError(null);
        errorTimerRef.current = null;
      }, 4000);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;

    const init = async () => {
      try {
        unlisten = await listen<PowerProfileState>(
          POWER_PROFILE_CHANGED_EVENT,
          (event) => {
            if (active && event.payload) {
              // Always accept authoritative external D-Bus updates immediately.
              setPowerProfile(event.payload);
              if (event.payload.available) {
                setPowerError(null);
              }
            }
          }
        );
      } catch {
        // Ignore outside Tauri runtime (e.g. headless SSR / unit test environments).
      }

      try {
        const initial = await invoke<PowerProfileState>("get_power_profile_state");
        if (active) {
          setPowerProfile(initial);
          if (!initial.available && initial.error) {
            setPowerError(null);
          }
        }
      } catch (err) {
        if (active) {
          setPowerProfile({
            available: false,
            activeProfile: null,
            availableProfiles: [],
            performanceSupported: false,
            balancedSupported: false,
            powerSaverSupported: false,
            performanceDegraded: null,
            activeHolds: [],
            backend: "unavailable",
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    };

    void init();

    return () => {
      active = false;
      unlisten?.();
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  const selectPowerProfile = useCallback(
    async (profile: PowerProfileId) => {
      setPowerPending(true);
      showTransientError(null);
      try {
        const confirmed = await invoke<PowerProfileState>("set_power_profile", {
          profile,
        });
        setPowerProfile(confirmed);
        triggerHop();
        const modeName =
          profile === "performance"
            ? "Performance mode"
            : profile === "balanced"
              ? "Balanced mode"
              : "Power Saving";
        showToast({
          tone: "lime",
          kaomoji: profile === "performance" ? "(≧▽≦)" : "(｀・ω・´)",
          message: `${modeName} lag gaya!`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        showTransientError(msg);
        triggerTransientError();
        showToast({
          tone: "red",
          kaomoji: "(╥﹏╥)",
          message: "Power mode change nahi hua",
        });
        try {
          const current = await invoke<PowerProfileState>("get_power_profile_state");
          setPowerProfile(current);
        } catch {
          // retain last known authoritative state
        }
      } finally {
        setPowerPending(false);
      }
    },
    [showToast, showTransientError, triggerHop, triggerTransientError]
  );

  return {
    powerProfile,
    powerPending,
    powerError,
    selectPowerProfile,
  };
}
