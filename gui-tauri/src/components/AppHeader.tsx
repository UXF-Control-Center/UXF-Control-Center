import { type MouseEvent } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTheme } from "../context/ThemeContext";
import {
  CloseIcon,
  MaximizeIcon,
  MenuIcon,
  MinimizeIcon,
  MoonIcon,
  RestoreIcon,
  SunIcon,
} from "./NavIcons";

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
      className="relative z-30 flex h-10 shrink-0 items-center justify-between border-b border-[var(--uxf-border)] bg-[var(--uxf-bg-header)] select-none"
    >
      {/* Left slot aligned cleanly above the navigation rail */}
      <div
        className={`flex h-full shrink-0 items-center border-r border-[var(--uxf-border)] bg-[var(--uxf-bg-sidebar)] transition-[width] duration-150 ${
          sidebarCollapsed ? "w-[88px] justify-center" : "w-52 justify-between px-3"
        }`}
      >
        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
          className="flex h-11 w-11 items-center justify-center rounded text-[var(--uxf-text-primary)] transition-all duration-100 hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-accent-lime)] active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff]"
        >
          <MenuIcon className="h-9 w-9" />
        </button>

        {!sidebarCollapsed && (
          <span
            data-tauri-drag-region="deep"
            className="text-[11px] font-semibold tracking-[0.16em] text-[var(--uxf-text-dim)] uppercase"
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
        <h1 className="pointer-events-none text-[13px] font-medium tracking-[0.04em] text-[var(--uxf-text-primary)]">
          Control Center
        </h1>
      </div>

      {/* Right Title Bar Controls: [Theme Switcher] | [Min] [Max/Restore] [Close] */}
      <div className="flex h-full shrink-0 items-center gap-1 pr-2 pt-0.5">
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
          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded transition-colors duration-100 active:scale-[0.96] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A000] ${
            isLight
              ? "text-amber-600 hover:bg-[var(--uxf-bg-hover)] hover:text-amber-700"
              : "text-amber-300/90 hover:bg-[var(--uxf-bg-hover)] hover:text-[#FFC247]"
          }`}
        >
          {isLight ? (
            <SunIcon className="h-3.5 w-3.5" />
          ) : (
            <MoonIcon className="h-3.5 w-3.5" />
          )}
        </button>

        <span
          aria-hidden="true"
          className="mx-0.5 h-3.5 w-px bg-[var(--uxf-border)]"
        />

        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={handleMinimize}
          aria-label="Minimize window"
          title="Minimize"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--uxf-text-secondary)] transition-colors duration-100 hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)] active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff]"
        >
          <MinimizeIcon className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={handleToggleMaximize}
          aria-label={isMaximized ? "Restore window" : "Maximize window"}
          title={isMaximized ? "Restore" : "Maximize"}
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--uxf-text-secondary)] transition-colors duration-100 hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)] active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff]"
        >
          {isMaximized ? (
            <RestoreIcon className="h-3.5 w-3.5" />
          ) : (
            <MaximizeIcon className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onMouseDown={stopDragPropagation}
          onClick={handleClose}
          aria-label="Close window"
          title="Close"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--uxf-text-secondary)] transition-colors duration-100 hover:bg-[#c42b1c]/85 hover:text-white active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-red-400"
        >
          <CloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
