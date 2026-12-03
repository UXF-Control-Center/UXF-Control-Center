import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import { useMascot } from "../context/MascotContext";
import type {
  CachedHealthEnvelope,
  SystemCenterOverviewSnapshot,
  SystemHealthReport,
} from "../types/health";
import type { FanStatus, TelemetrySnapshot } from "../types/system";
import { UxfMascot } from "./UxfMascot";
import { Button, Panel, PixelLoader, SegmentedBar } from "./ui";

type BootCheckStatus = "pending" | "ok" | "fail";

interface BootCheckRow {
  id: "acpi" | "dbus" | "mok" | "telemetry";
  label: string;
  status: BootCheckStatus;
}

interface SplashScreenProps {
  appVersion: string;
  onComplete: () => void;
  onViewDetails: () => void;
}

const INITIAL_ROWS: BootCheckRow[] = [
  { id: "acpi", label: "acer_acpi ........ module", status: "pending" },
  {
    id: "dbus",
    label: "D-Bus daemon .... io.github.stanlysilas.AcerControl",
    status: "pending",
  },
  { id: "mok", label: "Secure Boot ..... MOK key", status: "pending" },
  { id: "telemetry", label: "Telemetry ....... ready", status: "pending" },
];

function evaluateHealthRows(
  report: SystemHealthReport | null,
  fanConnected: boolean | null
): { acpi: BootCheckStatus; dbus: BootCheckStatus; mok: BootCheckStatus } {
  if (!report) {
    return {
      acpi: "fail",
      dbus: fanConnected === true ? "ok" : "fail",
      mok: "fail",
    };
  }

  const acpiSub = report.subsystems.find((s) => s.id === "acpi_backend");
  const acpiStatus: BootCheckStatus =
    acpiSub?.status === "passed" || acpiSub?.status === "info" ? "ok" : "fail";

  const dbusSub = report.subsystems.find((s) => s.id === "daemon_dbus");
  const dbusStatus: BootCheckStatus =
    dbusSub?.status === "passed" || fanConnected === true ? "ok" : "fail";

  const sbItem = report.items.find((i) => i.id === "secure_boot");
  const mokStatus: BootCheckStatus = !sbItem
    ? "ok"
    : sbItem.status === "passed" || sbItem.status === "info"
      ? "ok"
      : "fail";

  return { acpi: acpiStatus, dbus: dbusStatus, mok: mokStatus };
}

export function SplashScreen({
  appVersion,
  onComplete,
  onViewDetails,
}: SplashScreenProps) {
  const { setWorriedCondition, prefersReducedMotion } = useMascot();
  const [rows, setRows] = useState<BootCheckRow[]>(INITIAL_ROWS);
  const [fadingOut, setFadingOut] = useState(false);

  const dismissedRef = useRef(false);
  const minElapsedRef = useRef(false);
  const allResolvedRef = useRef(false);
  const hasFailureRef = useRef(false);

  const cleanVersion = appVersion.replace(/^v/i, "");

  const hasFailure = useMemo(
    () => rows.some((r) => r.status === "fail"),
    [rows]
  );
  const completedCount = useMemo(
    () => rows.filter((r) => r.status !== "pending").length,
    [rows]
  );
  const progressPct = Math.round((completedCount / rows.length) * 100);

  hasFailureRef.current = hasFailure;

  const beginDismiss = useCallback(
    (goToDetails = false) => {
      if (dismissedRef.current) return;
      dismissedRef.current = true;
      setWorriedCondition("splash", false);

      if (prefersReducedMotion) {
        if (goToDetails) {
          onViewDetails();
        } else {
          onComplete();
        }
        return;
      }

      setFadingOut(true);
      window.setTimeout(() => {
        if (goToDetails) {
          onViewDetails();
        } else {
          onComplete();
        }
      }, 150);
    },
    [onComplete, onViewDetails, prefersReducedMotion, setWorriedCondition]
  );

  // Sync splash failure status into global mascot condition
  useEffect(() => {
    setWorriedCondition("splash", hasFailure);
    return () => setWorriedCondition("splash", false);
  }, [hasFailure, setWorriedCondition]);

  // Execute real startup checks with 0.8s minimum and 3s maximum duration (unless failed)
  useEffect(() => {
    let active = true;

    const tryAutoFinish = () => {
      if (!active || dismissedRef.current || hasFailureRef.current) return;
      if (minElapsedRef.current && allResolvedRef.current) {
        beginDismiss(false);
      }
    };

    const minTimer = window.setTimeout(() => {
      minElapsedRef.current = true;
      tryAutoFinish();
    }, 800);

    const maxTimer = window.setTimeout(() => {
      if (!active || dismissedRef.current || hasFailureRef.current) return;
      beginDismiss(false);
    }, 3000);

    const runChecks = async () => {
      let fanConnected: boolean | null = null;

      const telemetryPromise = invoke<TelemetrySnapshot>("get_telemetry_snapshot")
        .then((snap) => Boolean(snap?.ready))
        .catch(() => false);

      const fanPromise = invoke<FanStatus>("get_fan_status")
        .then((fan) => Boolean(fan?.daemonConnected))
        .catch(() => false);

      const healthPromise = invoke<CachedHealthEnvelope>("refresh_system_health", {
        force: false,
      })
        .then((env) => env?.report ?? null)
        .catch(async () => {
          const ov = await invoke<SystemCenterOverviewSnapshot>(
            "get_system_center_overview"
          ).catch(() => null);
          return ov?.health?.report ?? null;
        });

      const [telemetryReady, fanOk] = await Promise.all([
        telemetryPromise,
        fanPromise,
      ]);
      if (!active) return;

      fanConnected = fanOk;
      setRows((prev) =>
        prev.map((r) => {
          if (r.id === "telemetry") {
            return { ...r, status: telemetryReady ? "ok" : "fail" };
          }
          if (r.id === "dbus" && fanOk) {
            return { ...r, status: "ok" };
          }
          return r;
        })
      );

      const report = await healthPromise;
      if (!active) return;

      const evaluated = evaluateHealthRows(report, fanConnected);
      allResolvedRef.current = true;

      setRows((prev) =>
        prev.map((r) => {
          if (r.id === "acpi") return { ...r, status: evaluated.acpi };
          if (r.id === "dbus") return { ...r, status: evaluated.dbus };
          if (r.id === "mok") return { ...r, status: evaluated.mok };
          return r;
        })
      );

      const willFail =
        !telemetryReady ||
        evaluated.acpi === "fail" ||
        evaluated.dbus === "fail" ||
        evaluated.mok === "fail";
      hasFailureRef.current = willFail;

      if (!willFail && minElapsedRef.current) {
        beginDismiss(false);
      }
    };

    void runChecks();

    return () => {
      active = false;
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [beginDismiss]);

  // Click or any key skips during normal splash loading
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (hasFailureRef.current || dismissedRef.current) return;
      if (
        event.key === "Meta" ||
        event.key === "Control" ||
        event.key === "Alt" ||
        event.key === "Shift"
      ) {
        return;
      }
      event.preventDefault();
      beginDismiss(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [beginDismiss]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="UXF Control Center startup screen"
      onClick={() => {
        if (!hasFailure) {
          beginDismiss(false);
        }
      }}
      style={
        {
          "--accent": "var(--accent-bright)",
          "--accent-text": "var(--accent-bright)",
          "--accent-border": "var(--accent-bright)",
          "--uxf-border-corner": "var(--accent-bright)",
          "--uxf-bg-card": "#050706",
          "--uxf-border-card": "#242D28",
          "--uxf-segment-off": "#171F1A",
          "--uxf-box-lines": "var(--uxf-box-lines-dark)",
        } as CSSProperties
      }
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#000000] px-6 py-8 text-[#F2F2F2] select-none transition-opacity ${
        prefersReducedMotion ? "duration-0" : "duration-150"
      } ${fadingOut ? "opacity-0" : "opacity-100"}`}
    >
      <div aria-hidden="true" className="h-4" />

      {/* Centered column */}
      <div className="relative z-20 flex w-full max-w-[460px] flex-col items-center">
        <UxfMascot
          size={150}
          overrideEmotion={hasFailure ? "worried" : "happy"}
          splashHop={!hasFailure}
        />

        <div className="mt-4 text-center text-[54px] leading-none font-semibold tracking-[0.12em] text-[var(--accent)]">
          UXF
        </div>
        <div className="mt-2 text-center text-[15px] font-medium tracking-[0.5em] text-[#F2F2F2] uppercase">
          CONTROL CENTER
        </div>
        <div className="font-devanagari mt-2.5 text-center text-[20px] font-semibold text-[#8F9A95]">
          आपके लैपटॉप का कंट्रोल रूम
        </div>

        {/* 420px sharp panel with accent corner brackets & box-only scanlines */}
        <Panel
          brackets={true}
          tone={hasFailure ? "red" : "default"}
          className="mt-6 w-full max-w-[420px] bg-[#050706] px-4 py-4"
        >
          <div className="space-y-2.5 font-mono text-[10.5px]">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate text-[#8F9A95]">{row.label}</span>
                <span
                  className={`shrink-0 font-semibold tracking-wider ${
                    row.status === "ok"
                      ? "text-[var(--accent)]"
                      : row.status === "fail"
                        ? "text-[#FF4D4D]"
                        : "text-[#8F9A95]"
                  }`}
                >
                  {row.status === "ok"
                    ? "OK"
                    : row.status === "fail"
                      ? "FAIL"
                      : "..."}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-[#242D28]">
            <SegmentedBar
              percent={progressPct}
              tone={hasFailure ? "red" : "lime"}
              blockWidthPx={6}
              gapPx={3}
              heightPx={10}
              ariaLabel="Startup verification progress"
            />
          </div>
        </Panel>

        {/* Below panel: loading status OR failure controls */}
        {hasFailure ? (
          <div
            className="mt-5 flex flex-wrap items-center justify-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="lime-outline"
              size="md"
              onClick={() => beginDismiss(false)}
            >
              Continue
            </Button>
            <Button
              variant="cyan-outline"
              size="md"
              onClick={() => beginDismiss(true)}
            >
              View details
            </Button>
          </div>
        ) : (
          <div className="mt-5 flex items-center justify-center gap-3">
            <span className="font-devanagari text-[17px] font-semibold text-[var(--accent)]">
              शुरू हो रहा है…
            </span>
            <PixelLoader
              variant="grid"
              color="accent"
              label="शुरू हो रहा है…"
            />
          </div>
        )}
      </div>

      {/* Bottom serial tag (sole serial tag in the entire application) */}
      <div className="relative z-20 font-mono text-[12px] text-[#8F9A95]">
        v{cleanVersion} · UXF-00 // BOOT
      </div>
    </div>
  );
}
