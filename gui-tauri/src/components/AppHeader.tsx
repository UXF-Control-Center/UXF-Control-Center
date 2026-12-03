import { useState, type MouseEvent } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTheme } from "../context/ThemeContext";
import {
  CloseIcon,
  MaximizeIcon,
  MenuIcon,
  MinimizeIcon,
  MoonIcon,
  RestoreIcon,
  SettingsGearIcon,
  SunIcon,
} from "./NavIcons";
import { SettingsModal } from "./SettingsModal";

interface AppHeaderProps {
  sidebarCollapsed: boolean;
  isMaximized: boolean;
  onToggleSidebar: () => void;
}

export function AppHeader({
  sidebarCollapsed,
  isMaximized,
  onToggleSidebar,
}: AppHeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isLight = theme === "light";

  const stopDragPropagation = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  const handleMinimize = () => {
    void getCurrentWindow()
      .minimize()
      .catch((err) => console.error("minimize() failed:", err));
  };

  const handleToggleMaximize = () => {
    void getCurrentWindow()
      .toggleMaximize()
      .catch((err) => console.error("toggleMaximize() failed:", err));
  };

  const handleClose = () => {
    void getCurrentWindow()
      .close()
      .catch((err) => console.error("close() failed:", err));
  };

  return (
    <header
      data-tauri-drag-region="deep"
      className="uxf-theme-surface relative z-30 flex h-11 shrink-0 items-center justify-between border-b border-[var(--uxf-border-divider)] bg-[var(--uxf-bg-header)] select-none"
    >
      {/* Left slot aligned above the 92px navigation rail */}
      <div
        className={`flex h-full shrink-0 items-center bg-[var(--uxf-bg-sidebar)] transition-[width,background-color] duration-200 ease-[var(--uxf-ease-out)] ${
          sidebarCollapsed ? "w-[92px] justify-center" : "w-56 justify-between px-4"
        }`}
      >
        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? "Expand navigation" : undefined}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-none text-[var(--uxf-text-primary)] transition-[background-color,color,transform] duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--accent-text)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
        >
          <MenuIcon className="h-8 w-8" />
        </button>

        {!sidebarCollapsed && (
          <span
            data-tauri-drag-region="deep"
            className="uxf-label-micro text-[var(--uxf-text-dim)]"
          >
            UXF
          </span>
        )}
      </div>

      {/* Centered Title (draggable across full middle span) */}
      <div
        data-tauri-drag-region="deep"
        className="flex h-full flex-1 items-center justify-center px-4"
      >
        <h1 className="pointer-events-none text-[14px] font-medium tracking-[0.06em] text-[var(--uxf-text-primary)]">
          Control Center
        </h1>
      </div>

      {/* Right Title Bar Controls: [Settings] [Theme Switcher] | [Min] [Max/Restore] [Close] */}
      <div className="flex h-full shrink-0 items-center gap-1.5 pr-2.5">
        <button
          type="button"
          data-testid="settings-btn"
          onMouseDown={stopDragPropagation}
          onClick={() => setSettingsOpen(true)}
          aria-label="Settings"
          aria-expanded={settingsOpen}
          title={settingsOpen ? undefined : "Settings"}
          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-none border transition-[background-color,border-color,color,transform] duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)] hover:border-[var(--accent)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--accent-text)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] ${
            settingsOpen
              ? "border-[var(--accent)] text-[var(--accent-text)]"
              : "border-[var(--uxf-border-strong)] text-[var(--uxf-text-muted)]"
          }`}
        >
          <SettingsGearIcon className="h-[18px] w-[18px]" />
        </button>

        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />

        <button
          type="button"
          data-testid="theme-switcher-btn"
          onMouseDown={stopDragPropagation}
          onClick={toggleTheme}
          aria-label={
            isLight
              ? "Light theme active — switch to Dark AMOLED theme"
              : "Dark AMOLED theme active — switch to Light theme"
          }
          aria-pressed={isLight}
          title={
            isLight
              ? "Light Mode (click to switch to Dark AMOLED)"
              : "Dark AMOLED Mode (click to switch to Light Mode)"
          }
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-none text-[var(--uxf-accent-amber)] transition-[background-color,color,transform] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] hover:bg-[var(--uxf-bg-hover)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--uxf-accent-amber)]"
        >
          {isLight ? (
            <SunIcon className="h-4 w-4" />
          ) : (
            <MoonIcon className="h-4 w-4" />
          )}
        </button>

        <span
          aria-hidden="true"
          className="mx-0.5 h-4 w-px bg-[var(--uxf-border)]"
        />

        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={handleMinimize}
          aria-label="Minimize window"
          title="Minimize"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-none text-[var(--uxf-text-secondary)] transition-[background-color,color,transform] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
        >
          <MinimizeIcon className="h-4 w-4" />
        </button>

        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={handleToggleMaximize}
          aria-label={isMaximized ? "Restore window" : "Maximize window"}
          title={isMaximized ? "Restore" : "Maximize"}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-none text-[var(--uxf-text-secondary)] transition-[background-color,color,transform] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
        >
          {isMaximized ? (
            <RestoreIcon className="h-4 w-4" />
          ) : (
            <MaximizeIcon className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={handleClose}
          aria-label="Close window"
          title="Close"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-none text-[var(--uxf-text-secondary)] transition-[background-color,color,transform] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] hover:bg-[var(--uxf-accent-red)] hover:text-white active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--uxf-accent-red)]"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
