import { useMemo } from "react";
import type {
  ActivityLogEntry,
  SystemHealthReport,
  SystemInformationReport,
  UpdateCheckResult,
} from "../../types/health";
import type { PowerProfileState, TelemetrySnapshot } from "../../types/system";
import type { SystemCenterTabId } from "../../types/navigation";
import { formatRelativeTime } from "../../hooks/useSystemCenter";
import {
  Panel,
  SegmentedBar,
  StatusDot,
  type SegmentTone,
  type StatusTone,
} from "../ui";
import { UxfMascot } from "../UxfMascot";

interface OverviewTabProps {
  appVersion: string;
  telemetry: TelemetrySnapshot | null;
  healthReport: SystemHealthReport | null;
  healthCached: boolean;
  healthRefreshing: boolean;
  updateResult: UpdateCheckResult | null;
  updatesChecking: boolean;
  systemInfo: SystemInformationReport | null;
  activity: ActivityLogEntry[];
  powerProfile: PowerProfileState | null;
  onNavigateTab: (tab: SystemCenterTabId) => void;
}

const STATUS_TEXT_COLOR: Record<StatusTone, string> = {
  lime: "text-[var(--uxf-accent-lime)]",
  cyan: "text-[var(--uxf-accent-cyan)]",
  amber: "text-[var(--uxf-accent-amber)]",
  red: "text-[var(--uxf-accent-red)]",
  muted: "text-[var(--uxf-text-muted)]",
};

const METRIC_TEXT_COLOR: Record<SegmentTone, string> = {
  lime: "text-[var(--uxf-accent-lime)]",
  amber: "text-[var(--uxf-accent-amber)]",
  cyan: "text-[var(--uxf-accent-cyan)]",
  red: "text-[var(--uxf-accent-red)]",
};

function ServiceSubcard({
  label,
  statusText,
  tone,
}: {
  label: string;
  statusText: string;
  tone: StatusTone;
}) {
  return (
    <Panel
      variant="subcard"
      brackets={false}
      className="flex min-w-0 items-center justify-between gap-2 px-3.5 py-2.5 transition-colors duration-[var(--uxf-dur-micro)] hover:border-[var(--uxf-border-strong)] 2xl:gap-3 2xl:px-5 2xl:py-4"
    >
      <div className="flex min-w-0 items-center gap-2 2xl:gap-2.5">
        <StatusDot tone={tone} />
        <span className="truncate text-[13px] font-medium text-[var(--uxf-text-primary)] 2xl:text-[15px]">
          {label}
        </span>
      </div>
      <span
        className={`shrink-0 whitespace-nowrap font-mono text-[11px] font-medium tracking-[0.04em] 2xl:text-[13px] 2xl:tracking-[0.05em] ${STATUS_TEXT_COLOR[tone]}`}
      >
        {statusText}
      </span>
    </Panel>
  );
}

function HardwareSummaryRow({
  title,
  detail,
  metricText,
  fillPct,
  tone,
}: {
  title: string;
  detail: string;
  metricText: string;
  fillPct: number;
  tone: SegmentTone;
}) {
  return (
    <div className="flex flex-col gap-1.5 py-2.5 first:pt-1 last:pb-1 2xl:gap-2 2xl:py-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15.5px] font-semibold text-[var(--uxf-text-primary)] xl:text-[17px]">
          {title}
        </span>
        <span
          className={`shrink-0 font-mono text-[14.5px] font-medium tabular-nums xl:text-[16px] ${METRIC_TEXT_COLOR[tone]}`}
        >
          {metricText}
        </span>
      </div>

      <div className="truncate font-mono text-[12.5px] text-[var(--uxf-text-muted)] xl:text-[13px]">
        {detail}
      </div>

      <SegmentedBar
        percent={fillPct}
        tone={tone}
        ariaLabel={`${title} usage`}
        blockWidthPx={8}
        gapPx={4}
        heightPx={13}
      />
    </div>
  );
}

function formatCompactActivityTime(
  timeLabel: string | null | undefined,
  timestampMs: number | null | undefined
): string {
  const raw = timeLabel ?? formatRelativeTime(timestampMs);
  if (raw === "just now") return "now";
  return raw.replace(/\s+ago$/i, "");
}

function resolvePowerModeBadge(profile: PowerProfileState | null): {
  label: string;
  className: string;
  isHazard?: boolean;
} | null {
  if (!profile?.available || !profile.activeProfile) return null;
  switch (profile.activeProfile) {
    case "performance":
      return {
        label: "PERFORMANCE MODE: ENGAGED",
        className:
          "border-[#FFA51F] text-[#FFA51F] bg-[var(--uxf-badge-warn-bg)]",
        isHazard: true,
      };
    case "balanced":
      return {
        label: "BALANCED MODE",
        className:
          "border-[var(--uxf-accent-cyan)] text-[var(--uxf-accent-cyan)] bg-[var(--uxf-badge-info-bg)]",
      };
    case "power-saver":
      return {
        label: "POWER SAVER",
        className:
          "border-[var(--uxf-accent-lime)] text-[var(--uxf-accent-lime)] bg-[var(--uxf-badge-passed-bg)]",
      };
    default:
      return {
        label: profile.activeProfile.toUpperCase(),
        className:
          "border-[var(--uxf-border-strong)] text-[var(--uxf-text-muted)] bg-[var(--uxf-bg-card-inner)]",
      };
  }
}

export function OverviewTab({
  appVersion,
  telemetry,
  healthReport,
  healthRefreshing,
  updateResult,
  updatesChecking,
  systemInfo,
  activity,
  powerProfile,
  onNavigateTab,
}: OverviewTabProps) {
  const overallView = useMemo(() => {
    if (!healthReport && healthRefreshing) {
      return {
        label: "SCANNING",
        tone: "muted" as StatusTone,
        healthyCount: 0,
        totalCount: 6,
        hasFailed: false,
      };
    }
    if (!healthReport) {
      return {
        label: "PENDING",
        tone: "muted" as StatusTone,
        healthyCount: 0,
        totalCount: 6,
        hasFailed: false,
      };
    }

    if (healthReport.overall_status === "passed") {
      return {
        label: "HEALTHY",
        tone: "lime" as StatusTone,
        healthyCount: healthReport.healthy_count,
        totalCount: healthReport.total_count,
        hasFailed: false,
      };
    }
    if (healthReport.overall_status === "failed") {
      return {
        label: "ATTENTION",
        tone: "red" as StatusTone,
        healthyCount: healthReport.healthy_count,
        totalCount: healthReport.total_count,
        hasFailed: true,
      };
    }
    return {
      label: "DEGRADED",
      tone: "amber" as StatusTone,
      healthyCount: healthReport.healthy_count,
      totalCount: healthReport.total_count,
      hasFailed: false,
    };
  }, [healthReport, healthRefreshing]);

  const cpuPct = telemetry?.ready ? Math.round(telemetry.cpu.utilizationPct) : null;
  const cpuTemp =
    telemetry?.ready && telemetry.cpu.tempC !== null
      ? `${telemetry.cpu.tempC} °C`
      : null;
  const cpuModel = systemInfo?.processorGraphics.cpuModel ?? "Detecting CPU...";

  let gpuName = systemInfo?.processorGraphics.discreteGpu ?? "Detecting GPU...";
  let gpuMetricText = "--";
  let gpuFillPct = 0;
  if (telemetry?.ready) {
    const g = telemetry.gpu;
    if (g.state === "active") {
      gpuName = `${gpuName} · ${g.tempC} °C`;
      gpuMetricText =
        g.vramTotalMb > 0 ? `${g.vramUsedMb} MB` : `${g.utilizationPct}%`;
      gpuFillPct =
        g.vramTotalMb > 0
          ? Math.min(100, Math.round((g.vramUsedMb / g.vramTotalMb) * 100))
          : g.utilizationPct;
    } else if (g.state === "partial") {
      gpuName = `${gpuName} · ${g.tempC} °C`;
      gpuMetricText = "Temp Only";
      gpuFillPct = Math.min(100, g.tempC);
    } else if (g.state === "sleeping") {
      gpuMetricText = "Sleeping";
      gpuFillPct = 0;
    } else {
      gpuMetricText = "Unavailable";
      gpuFillPct = 0;
    }
  }

  const memPct =
    telemetry?.ready && telemetry.memory.ramTotalMb > 0
      ? Math.round(telemetry.memory.ramPercent)
      : null;
  const memDetail =
    telemetry?.ready && telemetry.memory.ramTotalMb > 0
      ? `${(telemetry.memory.ramUsedMb / 1024).toFixed(1)} / ${(telemetry.memory.ramTotalMb / 1024).toFixed(1)} GB`
      : systemInfo?.memoryStorage.ramTotalDisplay ?? "Unavailable";

  const diskPct =
    telemetry?.ready && telemetry.memory.diskTotalGb > 0
      ? Math.round(telemetry.memory.diskPercent)
      : null;
  const diskDetail =
    telemetry?.ready && telemetry.memory.diskTotalGb > 0
      ? `${telemetry.memory.diskUsedGb} / ${telemetry.memory.diskTotalGb} GB (${systemInfo?.memoryStorage.rootFilesystem.split(" ")[0] ?? "Root"})`
      : systemInfo?.memoryStorage.rootFilesystem ?? "Unavailable";

  const laptopLabel =
    systemInfo?.hardware.productModel &&
    systemInfo.hardware.productModel !== "Unavailable"
      ? `${systemInfo.hardware.manufacturer !== "Unavailable" ? `${systemInfo.hardware.manufacturer} ` : ""}${systemInfo.hardware.productModel}`
      : healthReport?.hardware_model || "Linux System";

  const subById = (id: string) =>
    healthReport?.subsystems.find((s) => s.id === id);

  const acpiSub = subById("acpi_backend");
  const dkmsSub = subById("dkms");
  const daemonSub = subById("daemon_dbus");

  const toneForSub = (status: string | undefined): StatusTone => {
    if (status === "passed") return "lime";
    if (status === "warning") return "amber";
    if (status === "failed") return "red";
    if (status === "info") return "cyan";
    return "muted";
  };

  const updateState = useMemo(() => {
    if (updatesChecking && !updateResult) {
      return { text: "CHECKING", tone: "muted" as StatusTone };
    }
    if (!updateResult) {
      return {
        text: `v${appVersion.replace(/^v/i, "")}`,
        tone: "cyan" as StatusTone,
      };
    }
    if (updateResult.error) {
      return { text: "OFFLINE", tone: "amber" as StatusTone };
    }
    if (updateResult.update_available && updateResult.latest_version) {
      return {
        text: `v${updateResult.latest_version.replace(/^v/i, "")}`,
        tone: "cyan" as StatusTone,
      };
    }
    return {
      text: `v${updateResult.current_version.replace(/^v/i, "")}`,
      tone: "cyan" as StatusTone,
    };
  }, [updatesChecking, updateResult, appVersion]);

  const powerBadge = resolvePowerModeBadge(powerProfile);
  const displayedActivity = activity.slice(0, 4);
  const blockCount = Math.max(1, overallView.totalCount);

  return (
    <div className="uxf-tab-fade grid min-w-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] 2xl:gap-6">
      {/* Left Column */}
      <div className="flex min-w-0 flex-col gap-4 2xl:gap-6">
        {/* Overall System Status Card */}
        <Panel className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 2xl:px-7 2xl:py-6">
          <div className="flex min-w-0 items-center gap-4 2xl:gap-5">
            <UxfMascot size={72} />

            <div className="min-w-0">
              <div className="uxf-label-micro">Overall Status</div>
              <div
                className={`mt-1 text-[32px] leading-none font-bold tracking-[0.04em] 2xl:text-[40px] ${STATUS_TEXT_COLOR[overallView.tone]}`}
              >
                {overallView.label}
              </div>
            </div>

            <div
              className="flex items-center gap-2 pt-3"
              aria-label={`${overallView.healthyCount} of ${blockCount} subsystems healthy`}
            >
              {Array.from({ length: blockCount }, (_, idx) => {
                const isFilled = idx < overallView.healthyCount;
                let bg = "bg-[var(--uxf-segment-off)]";
                if (isFilled) {
                  bg =
                    overallView.tone === "lime"
                      ? "bg-[var(--uxf-accent-lime)]"
                      : overallView.tone === "amber"
                        ? "bg-[var(--uxf-accent-amber)]"
                        : "bg-[var(--uxf-accent-red)]";
                } else if (overallView.hasFailed) {
                  bg = "bg-[var(--uxf-accent-red)]/35";
                }
                return (
                  <span
                    key={idx}
                    aria-hidden="true"
                    className={`h-8 w-4.5 rounded-none transition-colors duration-[var(--uxf-dur-panel)] xl:h-9 xl:w-5 ${bg}`}
                  />
                );
              })}
            </div>
          </div>

          {powerBadge && (
            <div className="flex flex-col items-end text-right">
              <span
                className={`inline-flex items-center gap-2 border font-mono text-[11px] font-medium tracking-[0.08em] uppercase ${
                  powerBadge.isHazard ? "py-0.5 pr-3 pl-0.5" : "px-3 py-1"
                } ${powerBadge.className}`}
              >
                {powerBadge.isHazard && (
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(135deg, #FFA51F 0 4px, #000000 4px 8px)",
                    }}
                    className="inline-block h-[22px] w-[22px] shrink-0"
                  />
                )}
                <span>{powerBadge.label}</span>
              </span>
            </div>
          )}
        </Panel>

        {/* Hardware Summary Card */}
        <Panel className="flex flex-1 flex-col p-5 2xl:p-7">
          <div className="mb-3 flex items-baseline justify-between gap-3 2xl:mb-4">
            <h2 className="whitespace-nowrap text-[18px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[20px]">
              Hardware Summary
            </h2>
            <span className="truncate font-mono text-[12.5px] text-[var(--uxf-text-muted)] xl:text-[13px]">
              {laptopLabel}
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-evenly divide-y divide-[var(--uxf-border-divider)]">
            <HardwareSummaryRow
              title="CPU"
              detail={`${cpuModel}${cpuTemp ? ` · ${cpuTemp}` : ""}`}
              metricText={cpuPct !== null ? `${cpuPct}%` : "--"}
              fillPct={Math.max(cpuPct ? 4 : 0, cpuPct ?? 0)}
              tone="amber"
            />
            <HardwareSummaryRow
              title="GPU"
              detail={gpuName}
              metricText={gpuMetricText}
              fillPct={Math.max(gpuFillPct > 0 ? 5 : 0, gpuFillPct)}
              tone="lime"
            />
            <HardwareSummaryRow
              title="Memory"
              detail={memDetail}
              metricText={memPct !== null ? `${memPct}%` : "--"}
              fillPct={memPct ?? 0}
              tone="lime"
            />
            <HardwareSummaryRow
              title="Storage"
              detail={diskDetail}
              metricText={diskPct !== null ? `${diskPct}%` : "--"}
              fillPct={diskPct ?? 0}
              tone="cyan"
            />
          </div>
        </Panel>
      </div>

      {/* Right Column */}
      <div className="flex min-w-0 flex-col gap-4 2xl:gap-6">
        {/* Services & Drivers Card */}
        <Panel className="min-w-0 p-5 2xl:p-7">
          <div className="mb-3 flex items-center justify-between gap-2 2xl:mb-4">
            <h2 className="whitespace-nowrap text-[18px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[20px]">
              Services & Drivers
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab("health")}
              className="shrink-0 cursor-pointer whitespace-nowrap text-[13px] font-medium text-[var(--uxf-accent-cyan)] transition-colors duration-[var(--uxf-dur-micro)] hover:underline focus:outline-none focus-visible:underline"
            >
              View Diagnostics
            </button>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:gap-3.5">
            <ServiceSubcard
              label="Acer ACPI"
              statusText={(acpiSub?.status_label ?? "Checking").toUpperCase()}
              tone={toneForSub(acpiSub?.status)}
            />
            <ServiceSubcard
              label="DKMS Module"
              statusText={(dkmsSub?.status_label ?? "Checking").toUpperCase()}
              tone={toneForSub(dkmsSub?.status)}
            />
            <ServiceSubcard
              label="D-Bus Daemon"
              statusText={(daemonSub?.status_label ?? "Checking").toUpperCase()}
              tone={toneForSub(daemonSub?.status)}
            />
            <ServiceSubcard
              label="UXF Update"
              statusText={updateState.text}
              tone={updateState.tone}
            />
          </div>
        </Panel>

        {/* Recent Activity Card */}
        <Panel className="flex min-w-0 flex-1 flex-col p-5 2xl:p-7">
          <div className="mb-3 flex items-baseline justify-between gap-2 2xl:mb-4">
            <h2 className="text-[18px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[20px]">
              Recent Activity
            </h2>
            <span className="font-mono text-[12px] text-[var(--uxf-text-muted)] xl:text-[13px]">
              Session Log
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-evenly divide-y divide-[var(--uxf-border-divider)]">
            {displayedActivity.length === 0 ? (
              <div className="flex flex-1 items-center justify-center py-8 text-[14px] text-[var(--uxf-text-muted)]">
                Recording system events...
              </div>
            ) : (
              displayedActivity.map((item) => {
                const dotTone: StatusTone =
                  item.tone === "healthy"
                    ? "lime"
                    : item.tone === "info"
                      ? "cyan"
                      : item.tone === "warning"
                        ? "amber"
                        : "red";
                const timeText = formatCompactActivityTime(
                  item.timeLabel,
                  item.timestampMs
                );
                return (
                  <div
                    key={item.id}
                    className="flex items-baseline gap-4 py-2.5 first:pt-1 last:pb-1 2xl:gap-5 2xl:py-3.5"
                  >
                    <span
                      className={`w-12 shrink-0 font-mono text-[12.5px] font-medium tabular-nums xl:text-[13px] ${STATUS_TEXT_COLOR[dotTone]}`}
                    >
                      {timeText}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] leading-snug font-medium text-[var(--uxf-text-primary)] xl:text-[15px]">
                        {item.message}
                      </p>
                      <p className="mt-1 font-mono text-[12px] text-[var(--uxf-text-dim)]">
                        {item.source}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
