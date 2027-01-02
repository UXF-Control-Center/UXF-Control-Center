import { useState, type ReactNode } from "react";
import { useTheme } from "../../context/ThemeContext";
import { useDesktopControls } from "../../hooks/useDesktopControls";
import { usePowerProfiles } from "../../hooks/usePowerProfiles";
import { usePreferences } from "../../hooks/usePreferences";
import { useSystemBackend } from "../../hooks/useSystemBackend";
import {
  describeFanCapabilityStatus,
  evaluateFanIndicator,
  FAN_CLEAR_THRESHOLD_RATIO,
  FAN_HIGH_THRESHOLD_RATIO,
  getCpuMeterTheme,
  getPowerPillClassName,
  HARDWARE_FAN_MAX_RPM,
  isPowerProfileOptionSupported,
  MEMORY_CLEAR_THRESHOLD_PCT,
  MEMORY_HIGH_THRESHOLD_PCT,
  POWER_PROFILE_OPTIONS,
  resolvePowerModeVisualState,
  STORAGE_CLEAR_THRESHOLD_PCT,
  STORAGE_HIGH_THRESHOLD_PCT,
  updateThresholdWarningState,
} from "../../utils/dashboardIndicators";
import {
  readInitialSystemHeaderCollapsed,
  SYSTEM_HEADER_COLLAPSED_KEY,
} from "../../utils/themeStorage";
import type { DesktopControlsState } from "../../types/system";
import { CpuTachometer } from "./CpuTachometer";
import { MiniRadialGauge } from "./MiniRadialGauge";
import {
  AirplaneIcon,
  BlueLightIcon,
  BrightnessIcon,
  CameraIcon,
  FnLockIcon,
  KeycapBadgeIcon,
  SuperFnSwapIcon,
  SuperLockIcon,
  TouchpadIcon,
  VolumeIcon,
} from "./PreferenceIcons";
import { ConfigSliderRow, SegmentedBar } from "./SegmentedBar";
import { Panel, PixelLoader } from "../ui";
import { UxfMascot } from "../UxfMascot";

const PREFERENCE_TILES = [
  { id: "super-lock", fallbackLabel: "Super Lock" },
  { id: "super-fn-swap", fallbackLabel: "Super-Fn Swap" },
  { id: "fn-lock", fallbackLabel: "Fn Lock" },
  { id: "camera", fallbackLabel: "Camera" },
  { id: "touchpad", fallbackLabel: "Touchpad" },
  { id: "airplane", fallbackLabel: "Airplane" },
  { id: "num-lock", fallbackLabel: "Num Lock" },
  { id: "scr-lock", fallbackLabel: "Scroll Lock" },
  { id: "caps-lock", fallbackLabel: "Caps Lock" },
] as const;

type PreferenceTileId = (typeof PREFERENCE_TILES)[number]["id"];

function renderPreferenceIcon(id: PreferenceTileId, active: boolean): ReactNode {
  switch (id) {
    case "super-lock":
      return <SuperLockIcon active={active} />;
    case "super-fn-swap":
      return <SuperFnSwapIcon active={active} />;
    case "fn-lock":
      return <FnLockIcon active={active} />;
    case "camera":
      return <CameraIcon active={active} />;
    case "touchpad":
      return <TouchpadIcon active={active} />;
    case "airplane":
      return <AirplaneIcon active={active} />;
    case "num-lock":
      return <KeycapBadgeIcon text="Num" active={active} />;
    case "scr-lock":
      return <KeycapBadgeIcon text="Scr" active={active} />;
    case "caps-lock":
      return <KeycapBadgeIcon text="Caps" active={active} />;
  }
}

const FAN_MODES = [
  { id: "auto", label: "Auto", supported: true },
  { id: "max", label: "Max", supported: true },
  { id: "custom", label: "Custom", supported: false },
  { id: "iqst", label: "IQST", supported: false },
] as const;

function useThresholdWarning(
  value: number | null | undefined,
  triggerThreshold: number,
  clearThreshold: number
): boolean {
  const [warningActive, setWarningActive] = useState<boolean>(() =>
    updateThresholdWarningState(value, false, triggerThreshold, clearThreshold)
  );
  const nextWarning = updateThresholdWarningState(
    value,
    warningActive,
    triggerThreshold,
    clearThreshold
  );
  if (nextWarning !== warningActive) {
    setWarningActive(nextWarning);
  }
  return nextWarning;
}

function describeBlueLightControl(
  blueLight: DesktopControlsState["blueLight"] | undefined,
  liveLevel: number
) {
  const available = Boolean(blueLight?.available);
  const isAtZero = liveLevel <= 0.05;
  const draftKelvin = Math.round(4700 - liveLevel * 300);
  const kelvin =
    blueLight &&
    blueLight.enabled &&
    Math.abs(blueLight.level - liveLevel) < 0.05
      ? blueLight.kelvin
      : draftKelvin;

  const isDisabledState =
    available &&
    ((!blueLight?.enabled && isAtZero) ||
      (blueLight?.statusReason === "disabled" && isAtZero) ||
      isAtZero);
  const isActive = available && !isAtZero && blueLight?.statusReason === "active";

  const valueText = !available
    ? "Unavailable"
    : isDisabledState
      ? "Off"
      : isActive
        ? `${kelvin}K`
        : blueLight?.statusReason === "paused_until_tomorrow"
          ? `Paused · ${kelvin}K`
          : blueLight?.statusReason === "schedule_inactive"
            ? `Scheduled · ${kelvin}K`
            : `${kelvin}K`;

  return {
    available,
    valueText,
    percent: available ? (isDisabledState ? 0 : (liveLevel / 10) * 100) : 0,
    trackVariant: (isActive ? "active" : "standby") as "active" | "standby",
  };
}

function DashboardCard({
  title,
  headerRight,
  className = "",
  children,
}: {
  title: string;
  headerRight?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Panel className={`min-h-0 px-4 py-2 2xl:px-5 2xl:py-3.5 ${className}`}>
      <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2 border-b border-[var(--uxf-border-divider)] pb-1 2xl:mb-3 2xl:pb-2">
        <span className="text-[15px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[16px] 2xl:text-[18px]">
          {title}
        </span>
        {headerRight}
      </div>
      {children}
    </Panel>
  );
}

export function SystemDashboard({ isActive = true }: { isActive?: boolean }) {
  const { theme: uiTheme } = useTheme();
  const [headerCollapsed, setHeaderCollapsed] = useState<boolean>(() =>
    readInitialSystemHeaderCollapsed()
  );

  const toggleHeaderCollapsed = () => {
    setHeaderCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          SYSTEM_HEADER_COLLAPSED_KEY,
          next ? "true" : "false"
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const {
    identity,
    capabilities,
    telemetry,
    fanStatus,
    fanPending,
    fanFeedback,
    backendError,
    selectFanMode,
  } = useSystemBackend(isActive);

  const {
    controls,
    controlsError,
    brightnessPercent,
    blueLightLevel,
    volumePercent,
    setBrightnessPercent,
    setBlueLightLevel,
    setVolumePercent,
  } = useDesktopControls();

  const {
    preferences,
    pendingIds: prefPendingIds,
    error: preferencesError,
    togglePreference,
  } = usePreferences(isActive);

  const {
    powerProfile,
    powerPending,
    powerError,
    selectPowerProfile,
  } = usePowerProfiles();

  const powerVisual = resolvePowerModeVisualState(powerProfile, uiTheme);
  const meterTheme = getCpuMeterTheme(powerVisual.accent, uiTheme);

  const isLiveConnected = Boolean(telemetry?.ready) && !backendError;

  const cpuFanRpm = telemetry?.ready ? telemetry.fans.cpuFanRpm : null;
  const gpuFanRpm = telemetry?.ready ? telemetry.fans.gpuFanRpm : null;

  const ramPercent =
    telemetry?.ready && telemetry.memory.ramTotalMb > 0
      ? telemetry.memory.ramPercent
      : null;
  const memoryWarning = useThresholdWarning(
    ramPercent,
    MEMORY_HIGH_THRESHOLD_PCT,
    MEMORY_CLEAR_THRESHOLD_PCT
  );
  const ramSubtitle =
    telemetry?.ready && telemetry.memory.ramTotalMb > 0
      ? `${Math.round(telemetry.memory.ramUsedMb / 1024)}/${Math.round(telemetry.memory.ramTotalMb / 1024)}GB`
      : "Unavailable";

  const diskPercent =
    telemetry?.ready && telemetry.memory.diskTotalGb > 0
      ? telemetry.memory.diskPercent
      : null;
  const storageWarning = useThresholdWarning(
    diskPercent,
    STORAGE_HIGH_THRESHOLD_PCT,
    STORAGE_CLEAR_THRESHOLD_PCT
  );
  const diskSubtitle =
    telemetry?.ready && telemetry.memory.diskTotalGb > 0
      ? `${telemetry.memory.diskUsedGb}/${telemetry.memory.diskTotalGb}GB`
      : "Unavailable";

  const cpuFanWarning = useThresholdWarning(
    cpuFanRpm,
    HARDWARE_FAN_MAX_RPM * FAN_HIGH_THRESHOLD_RATIO,
    HARDWARE_FAN_MAX_RPM * FAN_CLEAR_THRESHOLD_RATIO
  );
  const gpuFanWarning = useThresholdWarning(
    gpuFanRpm,
    HARDWARE_FAN_MAX_RPM * FAN_HIGH_THRESHOLD_RATIO,
    HARDWARE_FAN_MAX_RPM * FAN_CLEAR_THRESHOLD_RATIO
  );
  const cpuFanEval = evaluateFanIndicator(cpuFanRpm, cpuFanWarning, HARDWARE_FAN_MAX_RPM);
  const gpuFanEval = evaluateFanIndicator(gpuFanRpm, gpuFanWarning, HARDWARE_FAN_MAX_RPM);

  const gpu = telemetry?.ready ? telemetry.gpu : null;

  let gpuHeaderBadge: ReactNode = null;
  let gpuClock = { text: "--", pct: 0, disabled: true };
  let gpuTemp = { text: "--", pct: 0, disabled: true };
  let gpuUtil = { text: "--", pct: 0, disabled: true };

  if (gpu) {
    switch (gpu.state) {
      case "active": {
        const maxClk = gpu.maxClockMhz > 0 ? gpu.maxClockMhz : 2100;
        gpuHeaderBadge =
          gpu.vramTotalMb > 0 ? (
            <span className="font-mono text-[10.5px] text-[var(--uxf-text-muted)] tabular-nums">
              {gpu.vramUsedMb}/{gpu.vramTotalMb} MB
            </span>
          ) : null;
        gpuClock = {
          text: `${gpu.coreClockMhz} MHz`,
          pct: (gpu.coreClockMhz / maxClk) * 100,
          disabled: false,
        };
        gpuTemp = {
          text: `${gpu.tempC} °C`,
          pct: gpu.tempC,
          disabled: false,
        };
        gpuUtil = {
          text: `${gpu.utilizationPct} %`,
          pct: gpu.utilizationPct,
          disabled: false,
        };
        break;
      }
      case "partial":
        gpuHeaderBadge = (
          <span
            className="font-mono text-[10.5px] text-[var(--uxf-text-dim)]"
            title={gpu.reason}
          >
            Temp Only
          </span>
        );
        gpuClock = { text: "Unavailable", pct: 0, disabled: true };
        gpuTemp = { text: `${gpu.tempC} °C`, pct: gpu.tempC, disabled: false };
        gpuUtil = { text: "Unavailable", pct: 0, disabled: true };
        break;
      case "sleeping":
        gpuHeaderBadge = (
          <span
            className="font-mono text-[10.5px] text-[var(--uxf-text-dim)]"
            title="dGPU runtime suspended to conserve power; polling paused"
          >
            Sleeping
          </span>
        );
        gpuClock = { text: "Sleeping", pct: 0, disabled: true };
        gpuTemp = { text: "Sleeping", pct: 0, disabled: true };
        gpuUtil = { text: "Sleeping", pct: 0, disabled: true };
        break;
      case "unavailable":
        gpuHeaderBadge = (
          <span className="font-mono text-[10.5px] text-[var(--uxf-text-dim)]" title={gpu.reason}>
            Unavailable
          </span>
        );
        gpuClock = { text: "Unavailable", pct: 0, disabled: true };
        gpuTemp = { text: "Unavailable", pct: 0, disabled: true };
        gpuUtil = { text: "Unavailable", pct: 0, disabled: true };
        break;
    }
  }

  return (
    <div className="uxf-theme-surface flex h-full min-h-0 flex-col justify-between overflow-hidden bg-[var(--uxf-bg-app)] px-4 py-2.5 select-none lg:px-6 lg:py-3 2xl:px-9 2xl:py-4">
      {/* 3-Column Reference Workspace */}
      <div className="mx-auto grid min-h-0 w-full max-w-[1680px] flex-1 grid-cols-1 gap-3.5 lg:grid-cols-[1.34fr_1.22fr_0.94fr] 2xl:gap-6">
        {/* LEFT COLUMN: Open Hero Column (Collapsible System Header + Profiles + CPU Dial + Fan Modes) */}
        <section className="flex min-h-0 flex-col justify-between overflow-hidden bg-[var(--uxf-bg-app)]">
          {/* Header Row + Collapsible Container + Chevron Handle + Power Pills */}
          <div className="shrink-0">
            <div
              id="uxf-system-info-header"
              aria-hidden={headerCollapsed}
              className={`grid transition-[grid-template-rows,opacity,transform] duration-[180ms] ease-[var(--uxf-ease-out)] ${
                headerCollapsed
                  ? "pointer-events-none grid-rows-[0fr] -translate-y-2 opacity-0"
                  : "grid-rows-[1fr] translate-y-0 opacity-100"
              }`}
            >
              <div className="min-h-0 overflow-hidden pb-2">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <div className="flex items-center gap-3">
                    <UxfMascot size={54} />
                    <h2 className="text-[21px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[24px]">
                      System
                    </h2>

                    {!isLiveConnected && !backendError && (
                      <span className="inline-flex items-center gap-2 rounded-none border border-[var(--uxf-border-card)] bg-[var(--uxf-bg-card)] px-2 py-0.5 font-mono text-[10px] tracking-wider text-[var(--uxf-text-dim)] uppercase">
                        <PixelLoader variant="blink" color="accent" label="Connecting" />
                        <span>Connecting...</span>
                      </span>
                    )}

                    {(backendError || (isLiveConnected && !fanStatus.daemonConnected)) && (() => {
                      const capBadge = describeFanCapabilityStatus(fanStatus, capabilities);
                      const isFail = Boolean(backendError) || capBadge.tone === "fail";
                      return (
                        <span
                          title={backendError ?? capBadge.reason ?? undefined}
                          className={`inline-flex items-center gap-2 rounded-none border px-2 py-0.5 font-mono text-[10px] tracking-wider uppercase ${
                            isFail
                              ? "border-[var(--uxf-badge-fail-border)] bg-[var(--uxf-badge-fail-bg)] text-[var(--uxf-accent-red)]"
                              : "border-[var(--uxf-badge-warn-border)] bg-[var(--uxf-badge-warn-bg)] text-[var(--uxf-accent-amber)]"
                          }`}
                        >
                          <PixelLoader
                            variant="blink"
                            color={isFail ? "red" : "amber"}
                            label={backendError ? "Backend offline" : capBadge.label}
                          />
                          <span>{backendError ? "Backend Offline" : capBadge.label}</span>
                        </span>
                      );
                    })()}
                  </div>

                  <div className="space-y-0.5 pt-0.5 font-mono text-[12px] leading-snug text-[var(--uxf-text-secondary)] xl:text-[13px]">
                    <div>{identity?.cpuModel ?? "Detecting CPU..."}</div>
                    <div className="text-[var(--uxf-text-muted)]">
                      {identity?.gpuModel ?? "Detecting GPU..."}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Hairline divider with interactive chevron handle (Hide / Show system info) */}
            <div className="relative flex items-center">
              <div className="h-[1px] flex-1 bg-[var(--uxf-border-divider)]" />
              <div
                className={`h-[1px] w-20 transition-colors duration-[var(--uxf-dur-panel)] ${
                  powerVisual.accent === "amber"
                    ? "bg-[var(--uxf-accent-amber)]"
                    : powerVisual.accent === "blue"
                      ? "bg-[var(--uxf-accent-cyan)]"
                      : powerVisual.accent === "light-green"
                        ? "bg-[var(--accent)]"
                        : "bg-[var(--uxf-border-strong)]"
                }`}
              />
              <button
                type="button"
                data-testid="system-header-toggle"
                onClick={toggleHeaderCollapsed}
                aria-expanded={!headerCollapsed}
                aria-controls="uxf-system-info-header"
                aria-label={headerCollapsed ? "Show system info" : "Hide system info"}
                className="group relative mx-1 flex h-6 w-10 shrink-0 cursor-pointer items-center justify-center rounded-none hover:bg-[var(--uxf-bg-hover)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
              >
                <svg
                  viewBox="0 0 16 8"
                  className={`h-2.5 w-4.5 shrink-0 transition-[transform,color] duration-[180ms] ease-[var(--uxf-ease-out)] ${
                    headerCollapsed ? "rotate-180" : "rotate-0"
                  } ${powerVisual.chevronClass}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path
                    d="M2 1.5L8 6.5L14 1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                <span
                  role="tooltip"
                  className="uxf-tooltip pointer-events-none absolute top-full left-1/2 z-40 mt-1.5 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  {headerCollapsed ? "Show system info" : "Hide system info"}
                </span>
              </button>
              <div
                className={`h-[1px] w-20 transition-colors duration-[var(--uxf-dur-panel)] ${
                  powerVisual.accent === "amber"
                    ? "bg-[var(--uxf-accent-amber)]"
                    : powerVisual.accent === "blue"
                      ? "bg-[var(--uxf-accent-cyan)]"
                      : powerVisual.accent === "light-green"
                        ? "bg-[var(--accent)]"
                        : "bg-[var(--uxf-border-strong)]"
                }`}
              />
              <div className="h-[1px] flex-1 bg-[var(--uxf-border-divider)]" />
            </div>

            {/* System Power Mode Pills */}
            <div className="mt-2.5 flex flex-col items-center xl:mt-3">
              <div
                className="flex items-center gap-4 sm:gap-5 xl:gap-6"
                role="group"
                aria-label="System Power Mode"
              >
                {POWER_PROFILE_OPTIONS.map((opt) => {
                  const available = Boolean(powerProfile?.available);
                  const supported = isPowerProfileOptionSupported(powerProfile, opt.id);
                  const isActiveOption = available && powerProfile?.activeProfile === opt.id;
                  const isDegradedPerf =
                    opt.id === "performance" && Boolean(powerVisual.degradedReasonLabel);
                  const isClickable = available && supported && !powerPending;

                  const degradedOrUnavailReason = !powerProfile
                    ? undefined
                    : !available
                      ? (powerProfile.error ?? undefined)
                      : !supported
                        ? `${opt.label} power mode is not supported on this system`
                        : isDegradedPerf
                          ? `Performance mode degraded: ${powerVisual.degradedReasonLabel}`
                          : undefined;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isClickable}
                      tabIndex={available && supported ? 0 : -1}
                      aria-disabled={!available || !supported}
                      aria-pressed={isActiveOption}
                      title={degradedOrUnavailReason}
                      onClick={() => void selectPowerProfile(opt.id)}
                      className={`${getPowerPillClassName({
                        id: opt.id,
                        available,
                        supported,
                        isActive: isActiveOption,
                        isDegradedPerformance: isDegradedPerf,
                        uiTheme,
                      })} ${powerPending && available && supported ? "opacity-75" : ""}`}
                    >
                      <span className="inline-flex skew-x-12 items-center gap-2">
                        {opt.id === "performance" && isActiveOption && (
                          <span
                            aria-hidden="true"
                            style={{
                              backgroundImage:
                                "repeating-linear-gradient(135deg, #FFA51F 0 4px, #000000 4px 8px)",
                            }}
                            className="inline-block h-[20px] w-[20px] shrink-0 border border-black/35"
                          />
                        )}
                        <span>{opt.label}</span>
                      </span>
                    </button>
                  );
                })}
                {powerPending && (
                  <PixelLoader
                    variant="chase"
                    color="amber"
                    label="Applying power mode"
                  />
                )}
              </div>

              <div className="mt-1 min-h-[14px] text-center text-[10px]">
                {powerError ? (
                  <span className="text-[var(--uxf-accent-warn-text)]">{powerError}</span>
                ) : powerProfile && !powerProfile.available && powerProfile.error !== "Initializing power profiles..." ? (
                  <span
                    className="text-[var(--uxf-text-dim)]"
                    title={powerProfile.error ?? undefined}
                  >
                    Power profile service unavailable
                  </span>
                ) : powerVisual.degradedReasonLabel &&
                  powerProfile?.activeProfile === "performance" ? (
                  <span className="text-[var(--uxf-accent-warn-text)]">
                    Performance degraded ({powerVisual.degradedReasonLabel})
                  </span>
                ) : powerVisual.holdSummary ? (
                  <span className="text-[var(--uxf-text-muted)]">{powerVisual.holdSummary}</span>
                ) : powerProfile?.available && powerProfile.activeProfile === "unknown" ? (
                  <span className="text-[var(--uxf-text-dim)]">
                    Custom system power profile active
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Centerpiece CPU Hero Speedometer Dial with mode-synchronized ambient glow */}
          <div
            className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden py-0.5 transition-[background] duration-300"
            style={{
              background: meterTheme.ambientBackground,
            }}
          >
            <CpuTachometer
              clockMhz={telemetry?.ready ? telemetry.cpu.avgFreqMhz : null}
              maxGhz={identity?.cpuMaxGhz ?? 5}
              utilizationPct={
                telemetry?.ready ? telemetry.cpu.utilizationPct : null
              }
              tempC={telemetry?.ready ? telemetry.cpu.tempC : null}
              accent={powerVisual.accent}
              expandedSpace={headerCollapsed}
            />
          </div>

          {/* Bottom Fan Mode Selector Bar */}
          <div className="flex shrink-0 flex-col items-center pt-1 pb-0.5">
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
              {FAN_MODES.map((mode) => {
                if (!mode.supported) {
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      disabled
                      tabIndex={-1}
                      aria-disabled="true"
                      className="pointer-events-none cursor-not-allowed px-4 py-1 text-[13px] text-[var(--uxf-text-dim)] opacity-55 xl:px-5 xl:py-1.5 xl:text-[14px]"
                    >
                      {mode.label}
                    </button>
                  );
                }

                const isSelected =
                  fanStatus.daemonConnected && fanStatus.mode === mode.id;
                const isInteractive = fanStatus.daemonConnected && !fanPending;

                return (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={!isInteractive}
                    aria-pressed={isSelected}
                    title={
                      !fanStatus.daemonConnected
                        ? (fanStatus.error ?? "Fan daemon unreachable")
                        : undefined
                    }
                    onClick={() => void selectFanMode(mode.id)}
                    style={
                      fanStatus.daemonConnected && isSelected
                        ? {
                            backgroundColor: "var(--uxf-fan-selected-bg)",
                            color: "var(--uxf-fan-selected-fg)",
                            boxShadow: "var(--uxf-fan-selected-shadow)",
                          }
                        : fanStatus.daemonConnected
                          ? {
                              color: "var(--uxf-fan-unselected-fg)",
                            }
                          : undefined
                    }
                    className={`-skew-x-12 rounded-none px-4 py-1 text-[13px] font-medium transition-[background-color,color,transform,opacity] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] xl:px-5 xl:py-1.5 xl:text-[14px] ${
                      !fanStatus.daemonConnected
                        ? "cursor-not-allowed text-[var(--uxf-text-dim)] opacity-45"
                        : isSelected
                          ? ""
                          : "cursor-pointer hover:bg-[var(--uxf-bg-hover)]"
                    } ${fanPending ? "opacity-75" : ""}`}
                  >
                    <span className="inline-block skew-x-12">
                      {mode.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-1 min-h-[16px] text-center text-[11px]">
              {fanPending ? (
                <span className="text-[var(--uxf-accent-sky)]">
                  Applying fan mode...
                </span>
              ) : fanFeedback ? (
                <span
                  className={
                    fanFeedback.ok
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--uxf-accent-warn-text)]"
                  }
                >
                  {fanFeedback.message}
                </span>
              ) : !fanStatus.daemonConnected && isLiveConnected ? (
                <span className="text-[var(--uxf-text-dim)]">
                  {capabilities?.userspaceMode
                    ? "Kernel module required — Auto/Max fan controls unavailable in Userspace Mode"
                    : "Daemon offline — Auto/Max fan controls unavailable"}
                </span>
              ) : null}
            </div>
          </div>
        </section>

        {/* MIDDLE COLUMN: Memory & Storage, Fan Speed, Preferences */}
        <section className="flex min-h-0 flex-col gap-2.5 2xl:gap-4">
          <DashboardCard title="Memory & Storage" className="shrink-0">
            <div className="grid grid-cols-2 gap-3 py-0.5 xl:gap-4">
              <MiniRadialGauge
                percent={ramPercent}
                title="Memory"
                subtitle={ramSubtitle}
                warning={memoryWarning}
              />
              <MiniRadialGauge
                percent={diskPercent}
                title="Storage"
                subtitle={diskSubtitle}
                warning={storageWarning}
              />
            </div>
          </DashboardCard>

          <DashboardCard
            title="Fan Speed"
            className="shrink-0"
            headerRight={
              telemetry?.fans.error && cpuFanRpm === null && gpuFanRpm === null ? (
                <span
                  className="font-mono text-[11px] text-[var(--uxf-accent-warn-text)]"
                  title={telemetry.fans.error}
                >
                  Unavailable
                </span>
              ) : undefined
            }
          >
            <div className="grid grid-cols-2 gap-3 py-0.5 xl:gap-4">
              <MiniRadialGauge
                percent={cpuFanEval.percent}
                title="CPU Fan"
                subtitle={cpuFanEval.available ? `${cpuFanRpm} RPM` : "Unavailable"}
                numericValue={
                  cpuFanEval.available
                    ? { value: cpuFanRpm, unit: "RPM" }
                    : undefined
                }
                warning={cpuFanEval.highActivity}
              />
              <MiniRadialGauge
                percent={gpuFanEval.percent}
                title="GPU Fan"
                subtitle={gpuFanEval.available ? `${gpuFanRpm} RPM` : "Unavailable"}
                numericValue={
                  gpuFanEval.available
                    ? { value: gpuFanRpm, unit: "RPM" }
                    : undefined
                }
                warning={gpuFanEval.highActivity}
              />
            </div>
          </DashboardCard>

          <DashboardCard
            title="Preferences"
            className="flex min-h-0 flex-1 flex-col"
            headerRight={
              preferencesError ? (
                <span
                  title={preferencesError}
                  className="font-mono text-[10px] text-[var(--uxf-accent-warn-text)]"
                >
                  Sync issue
                </span>
              ) : undefined
            }
          >
            <div className="grid min-h-0 flex-1 grid-cols-3 place-items-center gap-x-2 gap-y-1 py-0.5 2xl:gap-x-3 2xl:gap-y-2.5">
              {PREFERENCE_TILES.map((tile) => {
                const state = preferences?.items.find((i) => i.id === tile.id);
                const label = state?.label ?? tile.fallbackLabel;
                const supported = state?.supported ?? false;
                const isPrefActive = state?.active === true;
                const isPending = Boolean(prefPendingIds[tile.id]);

                if (!supported) {
                  return (
                    <div
                      key={tile.id}
                      title={state?.reason ?? undefined}
                      className="flex w-full cursor-not-allowed justify-center"
                    >
                      <button
                        type="button"
                        disabled
                        tabIndex={-1}
                        aria-disabled="true"
                        aria-label={`${label} (Unsupported)`}
                        className="pointer-events-none flex w-full flex-col items-center justify-center gap-1 rounded-none py-1 text-[var(--uxf-text-dim)] opacity-45 2xl:gap-2 2xl:py-1.5"
                      >
                        <span className="flex h-8 w-8 items-center justify-center lg:h-9 lg:w-9 2xl:h-11 2xl:w-11">
                          {renderPreferenceIcon(tile.id, false)}
                        </span>
                        <span className="text-[12px] leading-tight tracking-tight text-[var(--uxf-text-dim)] 2xl:text-[14px]">
                          {label}
                        </span>
                      </button>
                    </div>
                  );
                }

                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={isPending}
                    aria-pressed={isPrefActive}
                    onClick={() => void togglePreference(tile.id)}
                    className={`flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-none py-1 transition-[background-color,color,transform,opacity] duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] 2xl:gap-2 2xl:py-1.5 ${
                      isPending ? "opacity-70" : "hover:bg-[var(--uxf-bg-hover)]"
                    } ${
                      isPrefActive
                        ? "text-[var(--accent-text)]"
                        : "text-[var(--uxf-text-secondary)] hover:text-[var(--uxf-text-primary)]"
                    }`}
                  >
                    <span className="flex h-8 w-8 items-center justify-center transition-transform duration-[var(--uxf-dur-micro)] lg:h-9 lg:w-9 2xl:h-11 2xl:w-11">
                      {renderPreferenceIcon(tile.id, isPrefActive)}
                    </span>
                    <span
                      className={`text-[12px] leading-tight tracking-tight 2xl:text-[14px] ${
                        isPrefActive
                          ? "font-medium text-[var(--accent-text)]"
                          : "text-[var(--uxf-text-secondary)]"
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </DashboardCard>
        </section>

        {/* RIGHT COLUMN: GPU Info (top), Configuration (bottom) */}
        <section className="flex min-h-0 flex-col gap-2.5 2xl:gap-4">
          <DashboardCard
            title="GPU Info"
            headerRight={gpuHeaderBadge}
            className="flex min-h-0 flex-[0.82] flex-col justify-between"
          >
            <div className="flex min-h-0 flex-1 flex-col justify-evenly gap-2 py-1 2xl:gap-4 2xl:py-2">
              <SegmentedBar
                label="Clock"
                valueText={gpuClock.text}
                percent={gpuClock.pct}
                disabled={gpuClock.disabled}
              />
              <SegmentedBar
                label="Temperature"
                valueText={gpuTemp.text}
                percent={gpuTemp.pct}
                disabled={gpuTemp.disabled}
              />
              <SegmentedBar
                label="Utilization"
                valueText={gpuUtil.text}
                percent={gpuUtil.pct}
                disabled={gpuUtil.disabled}
              />
            </div>
          </DashboardCard>

          <DashboardCard
            title="Configuration"
            headerRight={
              controlsError ? (
                <span
                  className="max-w-[115px] truncate font-mono text-[10px] text-[var(--uxf-accent-warn-text)]"
                  title={controlsError}
                >
                  {controlsError}
                </span>
              ) : undefined
            }
            className="flex min-h-0 flex-[1.18] flex-col justify-between"
          >
            <div className="flex min-h-0 flex-1 flex-col justify-evenly gap-2 py-1 2xl:gap-3.5 2xl:py-2">
              {(() => {
                const blueView = describeBlueLightControl(
                  controls?.blueLight,
                  blueLightLevel
                );
                const brightness = controls?.brightness;
                const brightAvailable = Boolean(brightness?.available);
                const brightText = brightAvailable
                  ? `${brightnessPercent}%`
                  : "Unavailable";

                const volume = controls?.volume;
                const volAvailable = Boolean(volume?.available);
                const volText = !volAvailable
                  ? "Unavailable"
                  : volume?.muted
                    ? `Muted (${volumePercent}%)`
                    : `${volumePercent}%`;

                return (
                  <>
                    <ConfigSliderRow
                      icon={<BlueLightIcon />}
                      label="Blue Light Filter"
                      valueText={blueView.valueText}
                      minLabel="0"
                      maxLabel="10"
                      percent={blueView.percent}
                      disabled={!blueView.available}
                      trackVariant={blueView.trackVariant}
                      stepPercent={5}
                      ariaMin={0}
                      ariaMax={10}
                      ariaValueNow={blueLightLevel}
                      ariaValueText={blueView.valueText}
                      onChange={(pct, commit) =>
                        setBlueLightLevel((pct / 100) * 10, commit)
                      }
                    />

                    <ConfigSliderRow
                      icon={<BrightnessIcon />}
                      label="Brightness"
                      valueText={brightText}
                      minLabel="0"
                      maxLabel="100"
                      percent={brightAvailable ? brightnessPercent : 0}
                      disabled={!brightAvailable}
                      stepPercent={2}
                      ariaMin={0}
                      ariaMax={100}
                      ariaValueNow={brightnessPercent}
                      ariaValueText={brightText}
                      onChange={(pct, commit) =>
                        setBrightnessPercent(pct, commit)
                      }
                    />

                    <ConfigSliderRow
                      icon={<VolumeIcon />}
                      label="Volume"
                      valueText={volText}
                      minLabel="0"
                      maxLabel="100"
                      percent={volAvailable ? volumePercent : 0}
                      disabled={!volAvailable}
                      mutedTrack={Boolean(volAvailable && volume?.muted)}
                      stepPercent={2}
                      ariaMin={0}
                      ariaMax={100}
                      ariaValueNow={volumePercent}
                      ariaValueText={volText}
                      onChange={(pct, commit) => setVolumePercent(pct, commit)}
                    />
                  </>
                );
              })()}
            </div>
          </DashboardCard>
        </section>
      </div>
    </div>
  );
}
