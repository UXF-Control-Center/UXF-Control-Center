import { invoke } from "@tauri-apps/api/core";
import { useCopyFeedback } from "../hooks/useSystemCenter";
import { CloseIcon, InfoIcon } from "./NavIcons";
import type { UpdateCheckResult } from "../types/health";
import { Button, Panel } from "./ui";

interface UpdateNotificationModalProps {
  updateInfo: UpdateCheckResult;
  onDismiss: (dontShowAgain: boolean) => void;
}

export function UpdateNotificationModal({
  updateInfo,
  onDismiss,
}: UpdateNotificationModalProps) {
  const { status: copyStatus, copyText } = useCopyFeedback();

  const handleCopyCommand = async () => {
    if (updateInfo.download_url) {
      const cmd = `curl -LO "${updateInfo.download_url}" && sudo dnf install "./${updateInfo.download_url.split("/").pop()}"`;
      await copyText(cmd);
    }
  };

  const handleOpenDownload = (url: string) => {
    void invoke("open_external_url", { url }).catch(() => {
      window.open(url, "_blank", "noopener,noreferrer");
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-dialog-title"
      className="uxf-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[var(--uxf-bg-modal-overlay)] p-5 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="uxf-modal-enter w-full max-w-xl"
      >
        <Panel tone="cyan" className="w-full p-6">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-[var(--uxf-border-divider)] pb-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-none border border-[var(--uxf-accent-cyan)] bg-[var(--uxf-badge-info-bg)] text-[var(--uxf-accent-cyan)]">
                <InfoIcon className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="update-dialog-title"
                  className="text-[16px] font-semibold tracking-tight text-[var(--uxf-text-primary)]"
                >
                  UXF Control Center Update Available
                </h2>
                <p className="text-[12px] text-[var(--uxf-text-muted)]">
                  A new official stable release is ready for installation
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(false)}
              aria-label="Dismiss notification"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-none text-[var(--uxf-text-muted)] transition-colors hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          {/* Version Information */}
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-none border border-[var(--uxf-border)] bg-[var(--uxf-bg-card-inner)] px-3.5 py-2.5">
              <div className="flex flex-col">
                <span className="uxf-label-micro">Installed Version</span>
                <span className="mt-0.5 font-mono text-[12px] text-[var(--uxf-text-secondary)]">
                  v{updateInfo.current_version.replace(/^v/, "")}
                </span>
              </div>
              <div className="flex flex-col text-right">
                <span className="uxf-label-micro">Latest Release</span>
                <span className="mt-0.5 font-mono text-[12px] font-semibold text-[var(--uxf-accent-cyan)]">
                  v{(updateInfo.latest_version || "").replace(/^v/, "")}
                </span>
              </div>
            </div>

            {/* Release Notes */}
            {updateInfo.release_notes && (
              <div className="rounded-none border border-[var(--uxf-border)] bg-[var(--uxf-bg-card-inner)] p-3 text-[12px] leading-relaxed text-[var(--uxf-text-secondary)]">
                <div className="uxf-label-micro mb-1.5">
                  Release Highlights
                </div>
                <p className="line-clamp-4 text-[var(--uxf-text-secondary)] whitespace-pre-line">
                  {updateInfo.release_notes}
                </p>
              </div>
            )}

            {/* Installation Instructions */}
            <div className="rounded-none border border-[var(--uxf-badge-passed-border)] bg-[var(--uxf-badge-passed-bg)] p-3 text-[var(--uxf-text-secondary)]">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[var(--uxf-text-primary)]">
                  Recommended Installation
                </span>
                {updateInfo.download_url && (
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
                    {copyStatus === "copied"
                      ? "Copied!"
                      : copyStatus === "failed"
                        ? "Copy Failed"
                        : "Copy Command"}
                  </Button>
                )}
              </div>

              {updateInfo.has_dnf_repo ? (
                <p className="mt-1.5 font-mono text-[11px] text-[var(--uxf-accent-lime)]">
                  sudo dnf upgrade uxf-control-center
                </p>
              ) : updateInfo.download_url ? (
                <div className="mt-2 space-y-1.5">
                  <p className="text-[11.5px] text-[var(--uxf-text-secondary)]">
                    Download the official RPM package from GitHub Releases and
                    install with DNF:
                  </p>
                  <div className="overflow-x-auto rounded-none border border-[var(--uxf-border)] bg-[var(--uxf-bg-code)] p-2 font-mono text-[10.5px] text-[var(--uxf-accent-lime)] select-text">
                    curl -LO &quot;{updateInfo.download_url}&quot; &amp;&amp; sudo dnf
                    install &quot;./{updateInfo.download_url.split("/").pop()}&quot;
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 text-[11.5px] text-[var(--uxf-text-secondary)]">
                  Please visit GitHub Releases to download the latest RPM asset.
                </p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="mt-5 flex items-center justify-between border-t border-[var(--uxf-border-divider)] pt-3.5">
            <button
              type="button"
              onClick={() => onDismiss(true)}
              className="cursor-pointer text-[11.5px] text-[var(--uxf-text-muted)] transition-colors hover:text-[var(--uxf-text-primary)]"
            >
              Don&apos;t show again for this version
            </button>

            <div className="flex items-center gap-2.5">
              <Button
                size="sm"
                variant="default"
                onClick={() => onDismiss(false)}
              >
                Later
              </Button>

              {updateInfo.download_url && (
                <Button
                  size="sm"
                  variant="lime-solid"
                  onClick={() => handleOpenDownload(updateInfo.download_url!)}
                >
                  Download RPM
                </Button>
              )}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
