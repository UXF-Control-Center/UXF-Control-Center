import { invoke } from "@tauri-apps/api/core";
import type {
  SystemHealthReport,
  SystemInformationReport,
} from "../../types/health";
import { useMascot } from "../../context/MascotContext";
import { useMascotDance } from "../../hooks/useMascotDance";
import { useCopyFeedback } from "../../hooks/useSystemCenter";
import { Button, DataRow, Panel, PixelLoader } from "../ui";
import { UxfMascot } from "../UxfMascot";
import { CopyIcon } from "./SystemCenterIcons";

interface AboutTabProps {
  appVersion: string;
  healthReport: SystemHealthReport | null;
  systemInfo: SystemInformationReport | null;
}

const REPO_URL = "https://github.com/UXF-Control-Center/UXF-Control-Center";
const ISSUES_URL = "https://github.com/UXF-Control-Center/UXF-Control-Center/issues";

export function AboutTab({
  appVersion,
  healthReport,
  systemInfo,
}: AboutTabProps) {
  const { prefersReducedMotion } = useMascot();
  const { status: copyStatus, copyText } = useCopyFeedback();
  const { isDancing, handleLogoClick } = useMascotDance(prefersReducedMotion);

  const cleanVersion = appVersion.replace(/^v/i, "");

  const handleOpenExternal = (url: string) => {
    void invoke("open_external_url", { url }).catch((err) => {
      console.warn("open_external_url failed:", err);
      window.open(url, "_blank", "noopener,noreferrer");
    });
  };

  const handleCopyVersion = async () => {
    const lines = [
      `UXF Control Center v${cleanVersion}`,
      `Architecture: Tauri v2 + React 19 + Rust`,
      `Daemon Version: ${healthReport?.daemon_version ?? "Unavailable"}`,
      `ACPI Backend: ${healthReport?.acpi_interface ?? "Unavailable"}`,
      `OS: ${systemInfo?.osKernel.distribution ?? "Linux"}`,
      `Kernel: ${systemInfo?.osKernel.kernelRelease ?? healthReport?.kernel_version ?? "Unknown"}`,
      `Repository: ${REPO_URL}`,
      `License: GPL-3.0-or-later`,
    ].join("\n");
    await copyText(lines);
  };

  return (
    <div className="uxf-tab-fade space-y-5">
      {/* Top Identity Hero Card */}
      <Panel className="p-6 xl:p-7">
        <div className="flex flex-wrap items-center justify-between gap-5 sm:flex-nowrap">
          <div className="flex min-w-0 items-center gap-5">
            <div className="flex shrink-0 flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={handleLogoClick}
                aria-label="UXF Mascot logo (click 7 times for dance Easter egg)"
                className="uxf-box-lines-dark flex h-[96px] w-[96px] cursor-pointer items-center justify-center rounded-none border border-[var(--uxf-border-strong)] bg-[#0B110C] transition-colors duration-[var(--uxf-dur-panel)] hover:border-[var(--accent)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
              >
                <UxfMascot
                  size={74}
                  dance={isDancing}
                  overrideEmotion={isDancing ? "happy" : undefined}
                />
              </button>
              <span className="text-[12px] text-[#8F9A95]">
                Click the logo 7 times
              </span>
            </div>

            <div className="min-w-0">
              <h2 className="text-[30px] leading-tight font-semibold tracking-tight text-[var(--uxf-text-primary)]">
                UXF Control Center
              </h2>
              <p className="mt-1 font-mono text-[13px] font-medium text-[var(--uxf-accent-cyan)] xl:text-[14px]">
                Version v{cleanVersion} · Tauri + React + Rust
              </p>
              <p className="mt-1.5 text-[13.5px] text-[var(--uxf-text-muted)] xl:text-[14.5px]">
                Linux hardware telemetry, cooling control, RGB lighting, and
                ACPI diagnostics utility.
              </p>
            </div>
          </div>

          <Button
            variant="lime-outline"
            size="md"
            onClick={() => void handleCopyVersion()}
            className="shrink-0 whitespace-nowrap"
          >
            <CopyIcon className="h-4 w-4 text-[var(--uxf-accent-lime)]" />
            <span>
              {copyStatus === "copied"
                ? "Copied!"
                : copyStatus === "failed"
                  ? "Copy Failed"
                  : "Copy Version Info"}
            </span>
          </Button>
        </div>

        {/* Bottom Decorative 5-Pattern Pixel Strip */}
        <div
          aria-hidden="true"
          className="mt-5 flex flex-wrap items-center gap-5 border-t border-[var(--uxf-border-divider)] pt-4"
        >
          <PixelLoader variant="blink" color="accent" label="Accent blink strip" />
          <PixelLoader variant="wave" color="cyan" label="Cyan wave strip" />
          <PixelLoader variant="chase" color="amber" label="Amber chase strip" />
          <PixelLoader variant="grid" color="pink" label="Pink 2x2 grid strip" />
          <PixelLoader variant="blink" color="purple" label="Purple blink strip" />
        </div>
      </Panel>

      {/* Bottom 2-Column Details */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:gap-6">
        {/* Project & Developer */}
        <Panel className="min-w-0 p-6 xl:p-7">
          <h3 className="mb-3.5 text-[17px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[18px]">
            Project & Developer
          </h3>

          <div>
            <DataRow
              label="Maintainer"
              value="Urxfather (UXF⚡)"
              valueClassName="font-medium text-[var(--uxf-text-primary)]"
            />
            <DataRow
              label="Repository"
              value={
                <button
                  type="button"
                  onClick={() => handleOpenExternal(REPO_URL)}
                  className="min-w-0 cursor-pointer truncate text-right font-mono text-[12.5px] text-[var(--uxf-accent-cyan)] transition-colors hover:underline focus:outline-none"
                  title={REPO_URL}
                >
                  github.com/UXF-Control-Center/UXF-Control-Center
                </button>
              }
            />
            <DataRow
              label="Issue Tracker"
              value={
                <button
                  type="button"
                  onClick={() => handleOpenExternal(ISSUES_URL)}
                  className="min-w-0 cursor-pointer truncate text-right font-mono text-[12.5px] text-[var(--uxf-accent-cyan)] transition-colors hover:underline focus:outline-none"
                  title={ISSUES_URL}
                >
                  /UXF-Control-Center/UXF-Control-Center/issues
                </button>
              }
            />
          </div>
        </Panel>

        {/* License & Acknowledgements */}
        <Panel className="p-6 xl:p-7">
          <h3 className="mb-3.5 text-[17px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[18px]">
            License & Acknowledgements
          </h3>

          <p className="text-[14px] font-medium text-[var(--uxf-text-primary)] xl:text-[15px]">
            Licensed under the{" "}
            <span className="font-mono text-[var(--uxf-accent-lime)]">
              GPL-3.0-or-later
            </span>{" "}
            (GNU General Public License v3.0 or later).
          </p>

          <p className="mt-3.5 text-[13.5px] leading-relaxed text-[var(--uxf-text-muted)] xl:text-[14px]">
            Built with Tauri v2, React, TypeScript, and Rust. Derived upstream
            from{" "}
            <span className="font-mono text-[var(--uxf-text-secondary)]">
              acer-control-center
            </span>{" "}
            by Stanly Silas & contributors under GPL-3.0-or-later. Uses Lucide
            iconography, Chakra Petch & JetBrains Mono typography, and Linux
            kernel{" "}
            <span className="font-mono text-[var(--uxf-text-secondary)]">
              acer_acpi
            </span>{" "}
            /{" "}
            <span className="font-mono text-[var(--uxf-text-secondary)]">
              acer_io
            </span>{" "}
            subsystems.
          </p>
        </Panel>
      </div>
    </div>
  );
}
