import { useState } from "react";
import type { HealthStatus, SystemHealthReport } from "../../types/health";
import {
  formatClockUtc,
  formatUtcTimestamp,
  useCopyFeedback,
} from "../../hooks/useSystemCenter";
import { Button, Panel, PixelLoader, StatusDot, type StatusTone } from "../ui";
import { UxfMascot } from "../UxfMascot";
import { CopyIcon, RefreshIcon } from "./SystemCenterIcons";

interface HealthTabProps {
  report: SystemHealthReport | null;
  cached: boolean;
  refreshing: boolean;
  checkedAtMs: number | null;
  error: string | null;
  onRefresh: () => void;
}

function mapStatus(status: HealthStatus): {
  tone: StatusTone;
  text: string;
  label: string;
} {
  switch (status) {
    case "passed":
      return {
        tone: "lime",
        text: "text-[var(--uxf-accent-lime)]",
        label: "PASSED",
      };
    case "warning":
      return {
        tone: "amber",
        text: "text-[var(--uxf-accent-amber)]",
        label: "WARNING",
      };
    case "failed":
      return {
        tone: "red",
        text: "text-[var(--uxf-accent-red)]",
        label: "FAILED",
      };
    case "info":
      return {
        tone: "cyan",
        text: "text-[var(--uxf-accent-cyan)]",
        label: "INFO",
      };
  }
}

export function HealthTab({
  report,
  cached,
  refreshing,
  checkedAtMs,
  error,
  onRefresh,
}: HealthTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { status: copyStatus, copyText } = useCopyFeedback();

  const handleCopyDiagnostics = async () => {
    if (!report) return;
    const timestamp = formatUtcTimestamp(checkedAtMs ?? report.checked_at_ms);
    const lines: string[] = [
      `UXF Control Center — System Health Diagnostics`,
      `Timestamp:      ${timestamp}`,
      `Overall Status: ${report.overall_status.toUpperCase()} (${report.healthy_count}/${report.total_count} subsystems healthy)`,
      `Hardware Model: ${report.hardware_model}`,
      `Kernel:         ${report.kernel_version}`,
      `Daemon Version: ${report.daemon_version ?? "Unavailable"}`,
      `ACPI Interface: ${report.acpi_interface ?? "Unavailable"}`,
      ``,
      `Subsystems:`,
      ...report.subsystems.map(
        (sub) =>
          `  - ${sub.title} [${sub.status_label.toUpperCase()}]: ${sub.description}`
      ),
      ``,
      `Diagnostic Checks:`,
      ...report.items.map((item) => {
        const repair = item.repair_action
          ? `\n      Repair: ${item.repair_action}`
          : "";
        return `  - ${item.name} [${item.status.toUpperCase()}] (${formatClockUtc(item.checked_at_ms)})\n      Summary: ${item.summary}\n      Detail:  ${item.detail}${repair}`;
      }),
    ];

    await copyText(lines.join("\n"));
  };

  const sublineText = report
    ? `Last diagnostic run: ${formatUtcTimestamp(checkedAtMs ?? report.checked_at_ms)} · ${report.healthy_count}/${report.total_count} subsystems healthy`
    : refreshing
      ? "Running asynchronous hardware & subsystem diagnostics..."
      : "No diagnostic scan completed yet";

  return (
    <div className="uxf-tab-fade space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <UxfMascot size={56} />
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-[24px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[26px]">
                System Health
              </h2>
              {report && (
                <span
                  className={`border px-3 py-0.5 font-mono text-[11px] font-medium tracking-[0.08em] uppercase ${
                    refreshing
                      ? "border-[var(--uxf-badge-info-border)] bg-[var(--uxf-badge-info-bg)] text-[var(--uxf-accent-cyan)]"
                      : cached
                        ? "border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-card-inner)] text-[var(--uxf-text-muted)]"
                        : "border-[var(--uxf-badge-passed-border)] bg-[var(--uxf-badge-passed-bg)] text-[var(--uxf-accent-lime)]"
                  }`}
                >
                  {refreshing ? "REFRESHING" : cached ? "CACHED" : "FRESH"}
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-[12.5px] text-[var(--uxf-text-muted)] xl:text-[13px]">
              {sublineText}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {refreshing && (
            <PixelLoader
              variant="blink"
              color={error ? "red" : "lime"}
              label="Refreshing system health diagnostics"
            />
          )}
          <Button
            variant="default"
            size="md"
            onClick={() => void handleCopyDiagnostics()}
            disabled={!report}
            className={
              copyStatus === "copied"
                ? "border-[var(--uxf-accent-lime)] text-[var(--uxf-accent-lime)]"
                : copyStatus === "failed"
                  ? "border-[var(--uxf-accent-red)] text-[var(--uxf-accent-red)]"
                  : ""
            }
          >
            <CopyIcon className="h-4 w-4 text-[var(--uxf-text-muted)]" />
            <span>
              {copyStatus === "copied"
                ? "Copied Report!"
                : copyStatus === "failed"
                  ? "Copy Failed"
                  : "Copy Diagnostics Report"}
            </span>
          </Button>

          <Button
            variant="lime-outline"
            size="md"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshIcon
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh Diagnostics"}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Panel
          brackets={false}
          tone="red"
          className="bg-[var(--uxf-badge-fail-bg)] px-4 py-3 text-[13px] text-[var(--uxf-accent-red)]"
        >
          Diagnostic probe encountered an error: {error}
        </Panel>
      )}

      {/* 6 Subsystem Cards (3x2 Grid) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:gap-5">
        {!report
          ? Array.from({ length: 6 }, (_, idx) => (
              <Panel
                key={idx}
                className="min-h-[126px] animate-pulse p-5 xl:p-6"
              >
                <div className="flex items-center justify-between">
                  <div className="h-4 w-36 bg-[var(--uxf-bg-subtle)]" />
                  <div className="h-4 w-16 bg-[var(--uxf-bg-subtle)]" />
                </div>
                <div className="mt-4 h-3.5 w-full bg-[var(--uxf-bg-subtle)]" />
                <div className="mt-2 h-3.5 w-3/4 bg-[var(--uxf-bg-subtle)]" />
              </Panel>
            ))
          : report.subsystems.map((sub) => {
              const colors = mapStatus(sub.status);
              return (
                <Panel
                  key={sub.id}
                  className="flex min-h-[126px] flex-col justify-between p-5 xl:p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] leading-snug font-semibold text-[var(--uxf-text-primary)] xl:text-[16px]">
                      {sub.title}
                    </h3>
                    <StatusDot
                      tone={colors.tone}
                      label={sub.status_label}
                      className="shrink-0"
                    />
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-[var(--uxf-text-muted)] xl:text-[14px]">
                    {sub.description}
                  </p>
                </Panel>
              );
            })}
      </div>

      {/* Detailed Diagnostic Results Table */}
      <div className="space-y-3 pt-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[18px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[20px]">
            Diagnostic Results
          </h3>
          <span className="font-mono text-[12px] text-[var(--uxf-text-dim)]">
            Click any row to inspect verbose output
          </span>
        </div>

        <Panel className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--uxf-border-divider)] bg-[var(--uxf-bg-card-inner)]">
                  <th className="uxf-label-micro px-6 py-3.5">
                    Diagnostic Check
                  </th>
                  <th className="uxf-label-micro w-32 px-4 py-3.5">Status</th>
                  <th className="uxf-label-micro px-4 py-3.5">Details</th>
                  <th className="uxf-label-micro w-36 px-6 py-3.5 text-right">
                    Timestamp
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--uxf-border-divider)] text-[13.5px] xl:text-[14px]">
                {!report ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-6 py-8 text-center text-[var(--uxf-text-muted)]"
                    >
                      Running system diagnostics...
                    </td>
                  </tr>
                ) : (
                  report.items.map((item) => {
                    const colors = mapStatus(item.status);
                    const isExpanded = expandedId === item.id;
                    return (
                      <tr
                        key={item.id}
                        onClick={() =>
                          setExpandedId((prev) =>
                            prev === item.id ? null : item.id
                          )
                        }
                        aria-expanded={isExpanded}
                        className="group cursor-pointer transition-colors duration-[var(--uxf-dur-micro)] hover:bg-[var(--uxf-bg-hover)]"
                      >
                        <td className="px-6 py-4 align-top font-medium text-[var(--uxf-text-primary)]">
                          <span className="inline-flex items-center gap-2">
                            <span className="font-mono text-[11px] text-[var(--uxf-text-dim)]">
                              {isExpanded ? "[-]" : "[+]"}
                            </span>
                            <span>{item.name}</span>
                          </span>
                        </td>
                        <td
                          className={`px-4 py-4 align-top font-mono text-[12px] font-semibold tracking-[0.06em] ${colors.text}`}
                        >
                          {colors.label}
                        </td>
                        <td className="px-4 py-4 align-top font-mono text-[12.5px] text-[var(--uxf-text-muted)]">
                          <div className="text-[var(--uxf-text-secondary)]">
                            {item.summary}
                          </div>
                          {isExpanded && (
                            <div className="uxf-expand-enter mt-2.5 border border-[var(--uxf-border)] bg-[var(--uxf-bg-code)] p-3.5 text-[12px] leading-relaxed text-[var(--uxf-text-secondary)] whitespace-pre-wrap select-text">
                              {item.detail}
                            </div>
                          )}
                          {item.repair_action && (
                            <div className="mt-2 inline-block border border-[var(--uxf-badge-warn-border)] bg-[var(--uxf-badge-warn-bg)] px-2.5 py-1 text-[11.5px] text-[var(--uxf-accent-amber)] select-text">
                              Repair: {item.repair_action}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 align-top text-right font-mono text-[12.5px] text-[var(--uxf-text-muted)] tabular-nums">
                          {formatClockUtc(item.checked_at_ms)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
