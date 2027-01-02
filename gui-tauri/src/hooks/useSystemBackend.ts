import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useMascot } from "../context/MascotContext";
import { useToast } from "../context/ToastContext";
import type {
  BackendCapabilities,
  FanStatus,
  SystemIdentity,
  TelemetrySnapshot,
} from "../types/system";

const DEFAULT_FAN_STATUS: FanStatus = {
  mode: "unavailable",
  daemonConnected: false,
  daemonVersion: null,
  error: null,
};

export interface FanFeedback {
  ok: boolean;
  message: string;
}

export function useSystemBackend(isActive = true) {
  const { setWorriedCondition, triggerHop, triggerTransientError } = useMascot();
  const { showToast } = useToast();
  const [identity, setIdentity] = useState<SystemIdentity | null>(null);
  const [capabilities, setCapabilities] = useState<BackendCapabilities | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [fanStatus, setFanStatus] = useState<FanStatus>(DEFAULT_FAN_STATUS);
  const [fanPending, setFanPending] = useState(false);
  const [fanFeedback, setFanFeedback] = useState<FanFeedback | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [polledOnce, setPolledOnce] = useState(false);

  const inFlightRef = useRef(false);
  const identityResolvedRef = useRef(false);
  const capsResolvedRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const activeViewRef = useRef(isActive);
  activeViewRef.current = isActive;

  const showFeedback = useCallback((feedback: FanFeedback) => {
    setFanFeedback(feedback);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFanFeedback(null);
      feedbackTimerRef.current = null;
    }, 3500);
  }, []);

  const pollBackend = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    try {
      const [snapshot, fan, refreshedIdentity, refreshedCaps] = await Promise.all([
        invoke<TelemetrySnapshot>("get_telemetry_snapshot"),
        invoke<FanStatus>("get_fan_status"),
        !identityResolvedRef.current
          ? invoke<SystemIdentity>("get_system_identity").catch(() => null)
          : Promise.resolve(null),
        !capsResolvedRef.current
          ? invoke<BackendCapabilities>("get_backend_capabilities").catch(() => null)
          : Promise.resolve(null),
      ]);
      setTelemetry(snapshot);
      setFanStatus(fan);
      if (refreshedCaps) {
        setCapabilities(refreshedCaps);
        capsResolvedRef.current = true;
      }
      setPolledOnce(true);
      if (refreshedIdentity) {
        setIdentity(refreshedIdentity);
        if (
          refreshedIdentity.gpuModel &&
          refreshedIdentity.gpuModel !== "Detecting GPU..."
        ) {
          identityResolvedRef.current = true;
        }
      }
      setBackendError(null);
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : String(err));
      setPolledOnce(true);
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadIdentity = async () => {
      try {
        const result = await invoke<SystemIdentity>("get_system_identity");
        if (active) {
          setIdentity(result);
          if (result.gpuModel && result.gpuModel !== "Detecting GPU...") {
            identityResolvedRef.current = true;
          }
        }
      } catch (err) {
        if (active) {
          setBackendError(err instanceof Error ? err.message : String(err));
        }
      }
    };

    void loadIdentity();

    return () => {
      active = false;
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Poll telemetry & fan mode ONLY while System dashboard is visible; preserves state when hidden.
  useEffect(() => {
    if (!isActive) {
      return;
    }
    void pollBackend();

    const intervalId = window.setInterval(() => {
      if (activeViewRef.current) {
        void pollBackend();
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isActive, pollBackend]);

  useEffect(() => {
    if (!polledOnce && !backendError) return;
    setWorriedCondition("daemon", Boolean(backendError) || !fanStatus.daemonConnected);
  }, [backendError, fanStatus.daemonConnected, polledOnce, setWorriedCondition]);

  const selectFanMode = useCallback(
    async (mode: "auto" | "max") => {
      setFanPending(true);
      try {
        const confirmed = await invoke<FanStatus>("set_fan_mode", { mode });
        setFanStatus(confirmed);
        triggerHop();
        showToast({
          tone: "lime",
          kaomoji: confirmed.mode === "max" ? "(≧▽≦)" : "(｀・ω・´)",
          message:
            confirmed.mode === "max"
              ? "Max fan speed lag gayi!"
              : "Auto fan mode set ho gaya!",
        });
        showFeedback({
          ok: true,
          message:
            confirmed.mode === "max"
              ? "Maximum fan mode confirmed by daemon"
              : "Auto fan mode confirmed by daemon",
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        triggerTransientError();
        showToast({
          tone: "red",
          kaomoji: "(╥﹏╥)",
          message: "Daemon band hai",
        });
        showFeedback({
          ok: false,
          message: msg,
        });
        try {
          const current = await invoke<FanStatus>("get_fan_status");
          setFanStatus(current);
        } catch {
          // keep last known status if daemon check also failed
        }
      } finally {
        setFanPending(false);
      }
    },
    [showFeedback, showToast, triggerHop, triggerTransientError]
  );

  return {
    identity,
    capabilities,
    telemetry,
    fanStatus,
    fanPending,
    fanFeedback,
    backendError,
    selectFanMode,
  };
}
