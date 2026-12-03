import type { SystemInformationReport } from "../../types/health";
import { useCopyFeedback } from "../../hooks/useSystemCenter";
import { Button, DataRow, Panel } from "../ui";
import { CopyIcon } from "./SystemCenterIcons";

interface SystemInfoTabProps {
  info: SystemInformationReport | null;
  loading: boolean;
  appVersion: string;
}

export function SystemInfoTab({
  info,
  loading,
  appVersion,
}: SystemInfoTabProps) {
  const { status: copyStatus, copyText } = useCopyFeedback();

  const formatReportText = () => {
    if (!info) return "";
    const pg = info.processorGraphics;
    const coresLabel =
      pg.physicalCores && pg.logicalThreads
        ? `${pg.physicalCores} Cores / ${pg.logicalThreads} Threads${
            pg.maxClockGhz ? ` (${pg.maxClockGhz.toFixed(2)} GHz max)` : ""
          }`
        : "Unavailable";

    return [
      `UXF-Control-Center System Report (v${appVersion})`,
      `==================================================`,
      `Manufacturer:     ${info.hardware.manufacturer}`,
      `Product Model:    ${info.hardware.productModel}`,
      `BIOS Version:     ${info.hardware.biosVersion}${
        info.hardware.biosDate ? ` (${info.hardware.biosDate})` : ""
      }`,
      `Boot Mode:        ${info.hardware.bootMode} (Secure Boot: ${info.hardware.secureBoot})`,
      `Distribution:     ${info.osKernel.distribution}`,
      `Kernel Release:   ${info.osKernel.kernelRelease}`,
      `Display Server:   ${info.osKernel.displayServer}`,
      `Hostname:         ${info.osKernel.hostname}`,
      `CPU:              ${pg.cpuModel}`,
      `CPU Topology:     ${coresLabel}`,
      `Discrete GPU:     ${pg.discreteGpu}${
        pg.discreteGpuDriver ? ` [${pg.discreteGpuDriver}]` : ""
      }`,
      `Integrated GPU:   ${pg.integratedGpu}`,
      `Installed RAM:    ${info.memoryStorage.ramTotalDisplay}`,
      `Swap:             ${info.memoryStorage.swapDisplay}`,
      `Primary Storage:  ${info.memoryStorage.primaryDrive}`,
      `Root Filesystem:  ${info.memoryStorage.rootFilesystem}`,
    ].join("\n");
  };

  const handleCopyReport = async () => {
    const text = formatReportText();
    if (!text) return;
    await copyText(text);
  };

  const pg = info?.processorGraphics;
  const coresDisplay =
    pg?.physicalCores && pg?.logicalThreads
      ? `${pg.physicalCores} Cores / ${pg.logicalThreads} Threads${
          pg.maxClockGhz ? ` · ${pg.maxClockGhz.toFixed(1)} GHz` : ""
        }`
      : pg?.logicalThreads
        ? `${pg.logicalThreads} Threads`
        : "Unavailable";

  const dgpuDisplay = pg
    ? `${pg.discreteGpu}${pg.discreteGpuDriver ? ` (${pg.discreteGpuDriver})` : ""}`
    : "Detecting...";

  const bootDisplay = info
    ? `${info.hardware.bootMode} (Secure Boot ${info.hardware.secureBoot})`
    : "Detecting...";

  const bootColor =
    info?.hardware.secureBoot === "Enabled" || info?.hardware.bootMode === "UEFI"
      ? "text-[var(--uxf-accent-lime)]"
      : "text-[var(--uxf-text-primary)]";

  return (
    <div className="uxf-tab-fade space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[26px]">
            System Information
          </h2>
          <p className="mt-1 text-[13px] text-[var(--uxf-text-muted)] xl:text-[14px]">
            Hardware specifications, firmware, and Linux kernel environment
          </p>
        </div>

        <Button
          variant="default"
          size="md"
          onClick={() => void handleCopyReport()}
          disabled={!info}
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
                : "Copy System Report"}
          </span>
        </Button>
      </div>

      {/* 2x2 Grid */}
      {!info && loading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:gap-6">
          {Array.from({ length: 4 }, (_, idx) => (
            <Panel key={idx} className="h-56 animate-pulse p-6 xl:p-7">
              <div className="h-4 w-40 bg-[var(--uxf-bg-subtle)]" />
            </Panel>
          ))}
        </div>
      ) : info ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:gap-6">
          {/* Card 1: Hardware Model & BIOS */}
          <Panel className="p-6 xl:p-7">
            <h3 className="mb-3.5 text-[17px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[18px]">
              Hardware Model & BIOS
            </h3>
            <div>
              <DataRow label="Manufacturer" value={info.hardware.manufacturer} />
              <DataRow label="Product Model" value={info.hardware.productModel} />
              <DataRow
                label="BIOS Version"
                value={
                  info.hardware.biosDate
                    ? `${info.hardware.biosVersion} (${info.hardware.biosDate})`
                    : info.hardware.biosVersion
                }
              />
              <DataRow
                label="Boot Mode"
                value={bootDisplay}
                valueClassName={bootColor}
              />
            </div>
          </Panel>

          {/* Card 2: Operating System & Kernel */}
          <Panel className="p-6 xl:p-7">
            <h3 className="mb-3.5 text-[17px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[18px]">
              Operating System & Kernel
            </h3>
            <div>
              <DataRow label="Distribution" value={info.osKernel.distribution} />
              <DataRow label="Kernel Release" value={info.osKernel.kernelRelease} />
              <DataRow label="Display Server" value={info.osKernel.displayServer} />
              <DataRow label="Hostname" value={info.osKernel.hostname} />
            </div>
          </Panel>

          {/* Card 3: Processor & Graphics */}
          <Panel className="p-6 xl:p-7">
            <h3 className="mb-3.5 text-[17px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[18px]">
              Processor & Graphics
            </h3>
            <div>
              <DataRow label="CPU" value={info.processorGraphics.cpuModel} />
              <DataRow label="Cores / Max Clock" value={coresDisplay} />
              <DataRow
                label="Discrete GPU"
                value={dgpuDisplay}
                valueClassName={
                  dgpuDisplay.includes("Unavailable")
                    ? "text-[var(--uxf-text-muted)]"
                    : "text-[var(--uxf-text-primary)]"
                }
              />
              <DataRow
                label="Integrated GPU"
                value={info.processorGraphics.integratedGpu}
                valueClassName={
                  info.processorGraphics.integratedGpu === "Unavailable"
                    ? "text-[var(--uxf-text-muted)]"
                    : "text-[var(--uxf-text-primary)]"
                }
              />
            </div>
          </Panel>

          {/* Card 4: Memory & Storage */}
          <Panel className="p-6 xl:p-7">
            <h3 className="mb-3.5 text-[17px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[18px]">
              Memory & Storage
            </h3>
            <div>
              <DataRow
                label="Installed RAM"
                value={info.memoryStorage.ramTotalDisplay}
              />
              <DataRow label="Swap" value={info.memoryStorage.swapDisplay} />
              <DataRow
                label="Primary Drive"
                value={info.memoryStorage.primaryDrive}
                valueClassName={
                  info.memoryStorage.primaryDrive === "Unavailable"
                    ? "text-[var(--uxf-text-muted)]"
                    : "text-[var(--uxf-text-primary)]"
                }
              />
              <DataRow
                label="Root Filesystem"
                value={info.memoryStorage.rootFilesystem}
              />
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
