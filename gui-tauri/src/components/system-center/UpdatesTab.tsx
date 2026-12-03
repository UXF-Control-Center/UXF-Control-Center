import { useMemo } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { UpdateCheckResult } from "../../types/health";
import {
  formatUtcTimestamp,
  useCopyFeedback,
} from "../../hooks/useSystemCenter";
import { Button, Panel, PixelLoader, StatusDot, type StatusTone } from "../ui";
import { UxfMascot } from "../UxfMascot";
import { CopyIcon, RefreshIcon } from "./SystemCenterIcons";

interface UpdatesTabProps {
  appVersion: string;
  updateResult: UpdateCheckResult | null;
  cached: boolean;
  checking: boolean;
  checkedAtMs: number | null;
  onCheckAgain: () => void;
}

function parseReleaseBullets(notes: string | null | undefined): string[] {
  if (!notes) return [];
  const bullets: string[] = [];
  for (const rawLine of notes.split("\n")) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (
      trimmed.startsWith("#") ||
      trimmed.startsWith("```") ||
      trimmed.startsWith("sudo ")
    ) {
      continue;
    }
    if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
      const cleaned = trimmed
        .replace(/^[-*]\s+/, "")
        .replace(/\*\*/g, "")
        .replace(/`/g, "")
        .trim();
      if (
        cleaned.length > 6 &&
        !cleaned.startsWith("File:") &&
        !cleaned.startsWith("Target OS:") &&
        !cleaned.startsWith("SHA-256:")
      ) {
        bullets.push(cleaned);
      }
    }
  }
  return bullets.slice(0, 6);
}

function formatBytesMb(bytes: number | null | undefined): string | null {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export function UpdatesTab({
  appVersion,
  updateResult,
  cached,
  checking,
  checkedAtMs,
  onCheckAgain,
}: UpdatesTabProps) {
  const { status: copyStatus, copyText } = useCopyFeedback();

  const installedDisplay = (updateResult?.current_version || appVersion).replace(
    /^v/i,
    ""
  );
  const latestDisplay =
    updateResult?.latest_version?.replace(/^v/i, "") ?? null;
  const updateAvailable = Boolean(
    updateResult?.update_available && latestDisplay
  );
  const hasError = Boolean(updateResult?.error);
  const sizeLabel = formatBytesMb(updateResult?.asset_size_bytes);

  const parsedBullets = useMemo(
    () => parseReleaseBullets(updateResult?.release_notes),
    [updateResult?.release_notes]
  );

  const handleOpenUrl = (url: string) => {
    void invoke("open_external_url", { url }).catch((err) => {
      console.warn("open_external_url failed:", err);
      window.open(url, "_blank", "noopener,noreferrer");
    });
  };

  const handleCopyCommand = async () => {
    if (!updateResult?.update_command) return;
    await copyText(updateResult.update_command);
  };

  const statusBadge: {
    label: string;
    tone: StatusTone;
    border: string;
    bg: string;
  } =
    checking && !updateResult
      ? {
          label: "CHECKING",
          tone: "cyan",
          border: "border-[var(--uxf-badge-info-border)]",
          bg: "bg-[var(--uxf-badge-info-bg)]",
        }
      : hasError
        ? {
            label: "CHECK FAILED",
            tone: "amber",
            border: "border-[var(--uxf-badge-warn-border)]",
            bg: "bg-[var(--uxf-badge-warn-bg)]",
          }
        : updateAvailable
          ? {
              label: "UPDATE AVAILABLE",
              tone: "cyan",
              border: "border-[var(--uxf-badge-info-border)]",
              bg: "bg-[var(--uxf-badge-info-bg)]",
            }
          : {
              label: "UP TO DATE",
              tone: "lime",
              border: "border-[var(--uxf-badge-passed-border)]",
              bg: "bg-[var(--uxf-badge-passed-bg)]",
            };

  const heroTitleVersion =
    updateAvailable && latestDisplay ? latestDisplay : installedDisplay;
  const heroSubtitle = hasError
    ? updateResult?.error ??
      "Unable to contact GitHub Releases. Showing local package version."
    : updateAvailable && latestDisplay
      ? `Stable release v${latestDisplay} is published on GitHub Releases for Fedora Linux x86_64.`
      : `UXF-Control-Center v${installedDisplay} matches the latest stable release on GitHub.`;

  const historyList = updateResult?.history?.length
    ? updateResult.history
    : [
        {
          version: installedDisplay,
          name: `UXF-Control-Center v${installedDisplay}`,
          published_at: null,
          is_installed: true,
          notes_summary: "Current installed build",
          html_url:
            "https://github.com/Urxfather/UXF-Control-Center/releases",
        },
      ];

  return (
    <div className="uxf-tab-fade space-y-5">
      {/* Top Release Hero Card */}
      <Panel className="p-6 xl:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center border px-3 py-1 ${statusBadge.border} ${statusBadge.bg}`}
            >
              <StatusDot tone={statusBadge.tone} label={statusBadge.label} />
            </span>

            <span className="font-mono text-[12.5px] text-[var(--uxf-text-muted)] xl:text-[13px]">
              Installed: v{installedDisplay}
              {latestDisplay ? ` -> Latest: v${latestDisplay}` : ""}
            </span>
          </div>

          <span className="font-mono text-[12px] text-[var(--uxf-text-dim)] xl:text-[12.5px]">
            Last checked:{" "}
            {formatUtcTimestamp(checkedAtMs ?? updateResult?.checked_at_ms)} ·{" "}
            {checking ? "Checking..." : cached ? "Cached" : "Fresh"}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-[28px] font-bold tracking-tight text-[var(--uxf-text-primary)] xl:text-[32px]">
              UXF Control Center v{heroTitleVersion}
            </h2>

            <p className="mt-2 max-w-4xl text-[14px] leading-relaxed text-[var(--uxf-text-muted)] xl:text-[15px]">
              {heroSubtitle}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3.5">
              <Button
                variant="default"
                size="md"
                onClick={onCheckAgain}
                disabled={checking}
              >
                {checking && <RefreshIcon className="h-4 w-4 animate-spin" />}
                <span>{checking ? "Checking..." : "Check Again"}</span>
              </Button>

              {checking && (
                <PixelLoader
                  variant="chase"
                  color={hasError ? "red" : "cyan"}
                  label="Checking for updates"
                />
              )}

              {updateAvailable && updateResult?.download_url ? (
                <Button
                  variant="lime-outline"
                  size="md"
                  onClick={() => handleOpenUrl(updateResult.download_url!)}
                >
                  Download Update v{latestDisplay}
                </Button>
              ) : (
                <Button
                  variant="cyan-outline"
                  size="md"
                  onClick={() =>
                    handleOpenUrl(
                      "https://github.com/Urxfather/UXF-Control-Center/releases"
                    )
                  }
                >
                  View GitHub Releases
                </Button>
              )}
            </div>
          </div>

          <UxfMascot size={72} className="shrink-0" />
        </div>
      </Panel>

      {/* Bottom 2-Column Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.24fr_0.96fr] xl:gap-6">
        {/* Release Notes Card */}
        <Panel className="flex flex-col p-6 xl:p-7">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[20px]">
              Release Notes
            </h3>
            <span className="font-mono text-[12.5px] text-[var(--uxf-accent-cyan)] xl:text-[13px]">
              v{heroTitleVersion}
              {sizeLabel ? ` · ${sizeLabel}` : ""}
            </span>
          </div>

          {parsedBullets.length > 0 ? (
            <ul className="space-y-3.5 text-[13.5px] leading-relaxed text-[var(--uxf-text-secondary)] xl:text-[14.5px]">
              {parsedBullets.map((line, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-2 w-2 shrink-0 rounded-none bg-[var(--uxf-accent-lime)]"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          ) : updateResult?.release_notes ? (
            <p className="text-[13.5px] leading-relaxed text-[var(--uxf-text-muted)] whitespace-pre-line xl:text-[14.5px]">
              {updateResult.release_notes}
            </p>
          ) : (
            <p className="text-[13.5px] text-[var(--uxf-text-muted)] xl:text-[14.5px]">
              {hasError
                ? "Release notes are unavailable while offline. Click Check Again when connected."
                : "No release notes available for this build."}
            </p>
          )}

          {updateAvailable && updateResult?.update_command && (
            <div className="mt-5 border border-[var(--uxf-border)] bg-[var(--uxf-bg-code)] p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="uxf-label-micro">
                  DNF Installation Command
                </span>
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => void handleCopyCommand()}
                  className={
                    copyStatus === "copied"
                      ? "border-[var(--uxf-accent-lime)] text-[var(--uxf-accent-lime)]"
                      : copyStatus === "failed"
                        ? "border-[var(--uxf-accent-red)] text-[var(--uxf-accent-red)]"
                        : ""
                  }
                >
                  <CopyIcon className="h-3.5 w-3.5" />
                  <span>
                    {copyStatus === "copied"
                      ? "Copied!"
                      : copyStatus === "failed"
                        ? "Copy Failed"
                        : "Copy"}
                  </span>
                </Button>
              </div>
              <pre className="overflow-x-auto font-mono text-[11.5px] text-[var(--uxf-accent-lime)] select-text">
                {updateResult.update_command}
              </pre>
            </div>
          )}
        </Panel>

        {/* Update History Card */}
        <Panel className="flex flex-col p-6 xl:p-7">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[20px]">
              Update History
            </h3>
            <span className="font-mono text-[12.5px] text-[var(--uxf-text-muted)]">
              {historyList.length}{" "}
              {historyList.length === 1 ? "entry" : "entries"}
            </span>
          </div>

          <div className="flex flex-col divide-y divide-[var(--uxf-border-divider)]">
            {historyList.map((entry) => (
              <div
                key={entry.version}
                className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <div
                    className={`font-mono text-[14px] font-semibold ${
                      entry.is_installed
                        ? "text-[var(--uxf-accent-lime)]"
                        : "text-[var(--uxf-text-primary)]"
                    }`}
                  >
                    v{entry.version}
                  </div>
                  <div className="mt-1 truncate text-[13px] text-[var(--uxf-text-muted)] xl:text-[13.5px]">
                    {entry.notes_summary ?? entry.name}
                  </div>
                </div>
                <span
                  className={`shrink-0 font-mono text-[12px] xl:text-[12.5px] ${
                    entry.is_installed
                      ? "font-medium text-[var(--uxf-accent-lime)]"
                      : "text-[var(--uxf-text-dim)]"
                  }`}
                >
                  {entry.published_at ??
                    (entry.is_installed ? "Installed" : "--")}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
