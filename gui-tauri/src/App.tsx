import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AppHeader } from "./components/AppHeader";
import { ResizeHandles } from "./components/ResizeHandles";
import { Sidebar } from "./components/Sidebar";
import { SplashScreen } from "./components/SplashScreen";
import { UpdateNotificationModal } from "./components/UpdateNotificationModal";
import { ViewPlaceholder } from "./components/ViewPlaceholder";
import { KeyboardPage } from "./components/keyboard/KeyboardPage";
import { SystemDashboard } from "./components/system/SystemDashboard";
import { SystemCenterPage } from "./components/system-center/SystemCenterPage";
import { useMascot } from "./context/MascotContext";
import { useUpdateChecker } from "./hooks/useUpdateChecker";
import { hasSystemHealthFailure } from "./utils/mascotState";
import type {
  CachedHealthEnvelope,
  SystemCenterOverviewSnapshot,
} from "./types/health";
import {
  DEFAULT_SECTION,
  NAV_SECTIONS,
  type NavSectionId,
  type SystemCenterTabId,
} from "./types/navigation";

const SPLASH_SESSION_KEY = "uxf_splash_shown";

function readSessionSplashPending(enabled: boolean): boolean {
  if (!enabled) return false;
  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
  } catch {
    return true;
  }
}

export function App() {
  const { showSplashScreen, setWorriedCondition } = useMascot();
  const [showSplash, setShowSplash] = useState<boolean>(() =>
    readSessionSplashPending(showSplashScreen)
  );
  const [activeSectionId, setActiveSectionId] =
    useState<NavSectionId>(DEFAULT_SECTION);
  const [systemCenterTab, setSystemCenterTab] =
    useState<SystemCenterTabId>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [isMaximized, setIsMaximized] = useState(false);
  // Default to RPM release version 3.0.0-1
  const [appVersion, setAppVersion] = useState("3.0.0-1");

  const { updateInfo, showPopup, dismissPopup } = useUpdateChecker(appVersion);

  const dismissSplash = (openHealthDetails = false) => {
    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setShowSplash(false);
    if (openHealthDetails) {
      setActiveSectionId("system-center");
      setSystemCenterTab("health");
    }
  };

  useEffect(() => {
    let active = true;
    let unlistenResize: (() => void) | undefined;

    const initWindowState = async () => {
      try {
        const version = await invoke<string>("get_app_version");
        if (active && version && version !== "1.0.0") {
          setAppVersion(version);
        }
      } catch (err) {
        try {
          const tauriVer = await getVersion();
          if (active && tauriVer && tauriVer !== "1.0.0") {
            setAppVersion(tauriVer);
          }
        } catch {
          console.warn("Version detection unavailable outside Tauri runtime:", err);
        }
      }

      try {
        const win = getCurrentWindow();
        const max = await win.isMaximized();
        if (active) {
          setIsMaximized(max);
        }
        unlistenResize = await win.onResized(async () => {
          try {
            const currentMax = await win.isMaximized();
            if (active) {
              setIsMaximized(currentMax);
            }
          } catch {
            // ignore transient window queries during close
          }
        });
      } catch (err) {
        console.warn("Window state sync unavailable outside Tauri runtime:", err);
      }
    };

    void initWindowState();

    return () => {
      active = false;
      unlistenResize?.();
    };
  }, []);

  // Global keyboard shortcut: Ctrl+I opens / toggles UXF System Center
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "i") {
        event.preventDefault();
        setActiveSectionId((prev) =>
          prev === "system-center" ? "system" : "system-center"
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    let unlistenHealth: UnlistenFn | undefined;

    const syncHealthEnvelope = (env: CachedHealthEnvelope | null | undefined) => {
      if (!active || !env?.report) return;
      setWorriedCondition("health", hasSystemHealthFailure(env.report));
    };

    const initGlobalStatus = async () => {
      const ov = await invoke<SystemCenterOverviewSnapshot>(
        "get_system_center_overview"
      ).catch(() => null);
      if (active && ov) {
        syncHealthEnvelope(ov.health);
      }
      try {
        unlistenHealth = await listen<CachedHealthEnvelope>(
          "system-health-updated",
          (ev) => syncHealthEnvelope(ev.payload)
        );
      } catch {
        // ignore outside Tauri runtime
      }
    };

    void initGlobalStatus();

    return () => {
      active = false;
      unlistenHealth?.();
    };
  }, [setWorriedCondition]);

  useEffect(() => {
    let unmounted = false;
    const runCaptureSequence = async () => {
      const isCapture = await invoke<boolean>("get_capture_mode").catch(() => false);
      if (!isCapture) return;
      dismissSplash(false);

      const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

      await sleep(3000);
      if (unmounted) return;

      const notifyStep = async (step: string, delayAfter = 1500) => {
        if (unmounted) return;
        await invoke("report_capture_step", { step }).catch(() => {});
        await sleep(delayAfter);
      };

      setActiveSectionId("system");
      await sleep(800);
      await notifyStep("dashboard");

      setActiveSectionId("system-center");
      setSystemCenterTab("overview");
      await sleep(1200);
      await notifyStep("sc-overview");

      setSystemCenterTab("health");
      await sleep(1500);
      await notifyStep("sc-health");

      setSystemCenterTab("updates");
      await sleep(1800);
      await notifyStep("sc-updates");

      setSystemCenterTab("system-info");
      await sleep(1200);
      await notifyStep("sc-system-info");

      setSystemCenterTab("about");
      await sleep(1000);
      await notifyStep("sc-about");

      setActiveSectionId("system");
      await sleep(400);
      await notifyStep("DONE");
    };

    void runCaptureSequence();

    return () => {
      unmounted = true;
    };
  }, []);

  const handleSelectSection = (id: NavSectionId) => {
    setActiveSectionId(id);
  };

  const activePlaceholderSection =
    NAV_SECTIONS.find((section) => section.id === activeSectionId) ??
    NAV_SECTIONS[0];

  const isSystemActive = activeSectionId === "system";
  const isKeyboardActive = activeSectionId === "keyboard";

  return (
    <div
      className={`flex h-screen w-screen flex-col overflow-hidden bg-[var(--uxf-bg-app)] text-[var(--uxf-text-primary)] select-none ${
        isMaximized
          ? "rounded-none border-0"
          : "rounded-none border border-[var(--uxf-border-card)]"
      }`}
    >
      <ResizeHandles disabled={isMaximized} />

      <AppHeader
        sidebarCollapsed={sidebarCollapsed}
        isMaximized={isMaximized}
        onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          items={NAV_SECTIONS}
          activeId={activeSectionId}
          collapsed={sidebarCollapsed}
          onSelect={handleSelectSection}
        />

        <main
          className={`uxf-theme-surface min-w-0 flex-1 bg-[var(--uxf-bg-app)] select-none ${
            isSystemActive
              ? "overflow-hidden"
              : "overflow-x-hidden overflow-y-auto"
          }`}
        >
          {/* Keep System and LED Keyboard dashboards persistently mounted for 0ms switching while re-triggering CSS enter transitions */}
          <div
            className={
              isSystemActive
                ? "uxf-page-enter h-full min-h-0 w-full min-w-0 overflow-hidden"
                : "hidden"
            }
            aria-hidden={!isSystemActive}
          >
            <SystemDashboard isActive={isSystemActive} />
          </div>

          <div
            className={
              isKeyboardActive ? "uxf-page-enter h-full min-w-0 w-full" : "hidden"
            }
            aria-hidden={!isKeyboardActive}
          >
            <KeyboardPage isActive={isKeyboardActive} />
          </div>

          {activeSectionId === "system-center" && (
            <div className="uxf-page-enter h-full min-w-0 w-full">
              <SystemCenterPage
                appVersion={appVersion}
                activeTab={systemCenterTab}
                onSelectTab={setSystemCenterTab}
                onBackToDashboard={() => setActiveSectionId("system")}
              />
            </div>
          )}

          {activeSectionId !== "system" &&
            activeSectionId !== "keyboard" &&
            activeSectionId !== "system-center" && (
              <div
                key={activeSectionId}
                className="uxf-page-enter h-full p-6 sm:p-8 xl:p-10"
              >
                <ViewPlaceholder section={activePlaceholderSection} />
              </div>
            )}
        </main>
      </div>

      {showPopup && updateInfo && (
        <UpdateNotificationModal
          updateInfo={updateInfo}
          onDismiss={dismissPopup}
        />
      )}

      {showSplash && (
        <SplashScreen
          appVersion={appVersion}
          onComplete={() => dismissSplash(false)}
          onViewDetails={() => dismissSplash(true)}
        />
      )}
    </div>
  );
}

export default App;
