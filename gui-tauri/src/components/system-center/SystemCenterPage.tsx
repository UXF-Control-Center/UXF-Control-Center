import { useEffect, useRef } from "react";
import { SYSTEM_CENTER_TABS, type SystemCenterTabId } from "../../types/navigation";
import { usePowerProfiles } from "../../hooks/usePowerProfiles";
import { useSystemCenter } from "../../hooks/useSystemCenter";
import { Button, StatusDot, Tab, TabGroup } from "../ui";
import { ArrowLeftIcon } from "./SystemCenterIcons";
import { OverviewTab } from "./OverviewTab";
import { HealthTab } from "./HealthTab";
import { UpdatesTab } from "./UpdatesTab";
import { SystemInfoTab } from "./SystemInfoTab";
import { AboutTab } from "./AboutTab";

interface SystemCenterPageProps {
  appVersion: string;
  activeTab: SystemCenterTabId;
  onSelectTab: (tab: SystemCenterTabId) => void;
  onBackToDashboard: () => void;
}

export function SystemCenterPage({
  appVersion,
  activeTab,
  onSelectTab,
  onBackToDashboard,
}: SystemCenterPageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mainEl = containerRef.current?.closest("main");
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
  }, [activeTab]);

  const {
    telemetry,
    healthReport,
    healthCached,
    healthRefreshing,
    healthCheckedAtMs,
    healthError,
    refreshHealth,
    updateResult,
    updatesCached,
    updatesChecking,
    updatesCheckedAtMs,
    checkUpdates,
    systemInfo,
    systemInfoLoading,
    activity,
  } = useSystemCenter(appVersion, activeTab);

  const { powerProfile } = usePowerProfiles();

  return (
    <div
      ref={containerRef}
      className="uxf-theme-surface flex min-h-full w-full min-w-0 flex-col bg-[var(--uxf-bg-app)]"
    >
      {/* Persistent System Center Header Bar */}
      <div className="uxf-theme-surface sticky top-0 z-20 border-b border-[var(--uxf-border-divider)] bg-[var(--uxf-bg-app)] px-5 py-4 lg:px-8 xl:px-10">
        <div className="mx-auto flex w-full max-w-[1640px] flex-wrap items-center justify-between gap-3">
          {/* Left: Return to Dashboard + Title */}
          <div className="flex shrink-0 items-center gap-4">
            <Button
              variant="default"
              size="md"
              onClick={onBackToDashboard}
              aria-label="Return to Dashboard"
              className="text-[var(--uxf-text-muted)]"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              <span>Dashboard</span>
            </Button>

            <span className="whitespace-nowrap text-[20px] font-semibold tracking-tight text-[var(--uxf-text-primary)] xl:text-[22px]">
              System Center
            </span>
          </div>

          {/* Right/Center: Segmented Sharp Tabs + Version */}
          <div className="flex flex-wrap items-center gap-4 xl:gap-5">
            <TabGroup label="System Center sections">
              {SYSTEM_CENTER_TABS.map((tab) => {
                const isSelected = tab.id === activeTab;
                const showHealthErr =
                  tab.id === "health" && healthReport?.overall_status === "failed";
                const showHealthWarn =
                  tab.id === "health" && healthReport?.overall_status === "warning";
                const showUpdateDot =
                  tab.id === "updates" && Boolean(updateResult?.update_available);

                return (
                  <Tab
                    key={tab.id}
                    active={isSelected}
                    onClick={() => onSelectTab(tab.id)}
                    aria-current={isSelected ? "page" : undefined}
                    className="gap-1.5 whitespace-nowrap px-4 py-2 text-[12.5px] xl:px-5 xl:text-[13.5px]"
                  >
                    <span>{tab.label}</span>
                    {showHealthErr && <StatusDot tone="red" />}
                    {showHealthWarn && <StatusDot tone="amber" />}
                    {showUpdateDot && <StatusDot tone="cyan" />}
                  </Tab>
                );
              })}
            </TabGroup>

            <span className="hidden font-mono text-[12px] text-[var(--uxf-text-muted)] sm:inline xl:text-[13px]">
              v{appVersion.replace(/^v/i, "")}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mx-auto flex w-full max-w-[1640px] flex-1 flex-col px-5 py-5 lg:px-8 lg:py-6 xl:px-10 xl:py-7">
        {activeTab === "overview" && (
          <OverviewTab
            key="overview"
            appVersion={appVersion}
            telemetry={telemetry}
            healthReport={healthReport}
            healthCached={healthCached}
            healthRefreshing={healthRefreshing}
            updateResult={updateResult}
            updatesChecking={updatesChecking}
            systemInfo={systemInfo}
            activity={activity}
            powerProfile={powerProfile}
            onNavigateTab={onSelectTab}
          />
        )}

        {activeTab === "health" && (
          <HealthTab
            key="health"
            report={healthReport}
            cached={healthCached}
            refreshing={healthRefreshing}
            checkedAtMs={healthCheckedAtMs}
            error={healthError}
            onRefresh={() => void refreshHealth(true)}
          />
        )}

        {activeTab === "updates" && (
          <UpdatesTab
            key="updates"
            appVersion={appVersion}
            updateResult={updateResult}
            cached={updatesCached}
            checking={updatesChecking}
            checkedAtMs={updatesCheckedAtMs}
            onCheckAgain={() => void checkUpdates(true)}
          />
        )}

        {activeTab === "system-info" && (
          <SystemInfoTab
            key="system-info"
            info={systemInfo}
            loading={systemInfoLoading}
            appVersion={appVersion}
          />
        )}

        {activeTab === "about" && (
          <AboutTab
            key="about"
            appVersion={appVersion}
            healthReport={healthReport}
            systemInfo={systemInfo}
          />
        )}
      </div>
    </div>
  );
}
