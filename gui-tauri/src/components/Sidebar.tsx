import type { NavSection, NavSectionId } from "../types/navigation";
import { NavSectionIcon, SystemCenterInfoIcon } from "./NavIcons";

interface SidebarProps {
  items: readonly NavSection[];
  activeId: NavSectionId;
  collapsed: boolean;
  onSelect: (id: NavSectionId) => void;
}

export function Sidebar({
  items,
  activeId,
  collapsed,
  onSelect,
}: SidebarProps) {
  const isSystemCenterActive = activeId === "system-center";

  return (
    <aside
      aria-label="Primary navigation"
      className={`uxf-theme-surface flex shrink-0 flex-col justify-between border-r border-[var(--uxf-border-divider)] bg-[var(--uxf-bg-sidebar)] transition-[width,background-color,border-color] duration-200 ease-[var(--uxf-ease-out)] select-none ${
        collapsed ? "w-[92px]" : "w-56"
      }`}
    >
      <nav className="flex flex-col gap-2.5 pt-3">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
              className={`group relative flex h-[68px] w-full cursor-pointer items-center rounded-none transition-[background-color,color,transform] duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] xl:h-[74px] ${
                collapsed ? "justify-center px-0" : "gap-3.5 px-4"
              } ${
                isActive
                  ? "relative z-10 bg-[var(--uxf-bg-sidebar-active)] text-[var(--uxf-accent-lime)]"
                  : "bg-transparent text-[var(--uxf-text-muted)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)]"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="uxf-nav-bar-enter absolute top-0 bottom-0 left-0 w-[4px] bg-[var(--uxf-accent-lime)]"
                />
              )}

              <NavSectionIcon
                id={item.id}
                className={`h-9 w-9 shrink-0 transition-[color,transform] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] group-hover:scale-[1.04] ${
                  isActive
                    ? "text-[var(--uxf-accent-lime)]"
                    : "text-[var(--uxf-text-muted)] group-hover:text-[var(--uxf-text-primary)]"
                }`}
              />

              {!collapsed && (
                <span
                  className={`truncate text-[14px] tracking-wide ${
                    isActive
                      ? "font-semibold text-[var(--uxf-text-primary)]"
                      : "font-medium text-[var(--uxf-text-secondary)]"
                  }`}
                >
                  {item.label}
                </span>
              )}

              {collapsed && (
                <div
                  role="tooltip"
                  className="uxf-tooltip uxf-tooltip-right pointer-events-none absolute top-1/2 left-full z-50 ml-2.5 whitespace-nowrap px-3 py-1.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom anchored System Center button */}
      <div className="flex flex-col border-t border-[var(--uxf-border-divider)]">
        <button
          type="button"
          onClick={() => onSelect("system-center")}
          aria-current={isSystemCenterActive ? "page" : undefined}
          aria-label="System Center (Ctrl+I)"
          className={`group relative flex w-full cursor-pointer items-center rounded-none transition-[background-color,color,transform] duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] ${
            collapsed
              ? "flex-col justify-center gap-1.5 px-1.5 py-4"
              : "justify-between gap-2 px-4 py-4"
          } ${
            isSystemCenterActive
              ? "bg-[var(--uxf-accent-lime-fill)] text-[var(--uxf-accent-lime-fg)]"
              : "bg-transparent text-[var(--uxf-text-muted)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)]"
          }`}
        >
          <div
            className={`flex min-w-0 items-center ${
              collapsed ? "flex-col gap-1.5" : "gap-3"
            }`}
          >
            <SystemCenterInfoIcon
              className={`shrink-0 transition-[color,transform] duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)] group-hover:scale-[1.04] ${
                collapsed ? "h-6 w-6" : "h-5 w-5"
              } ${
                isSystemCenterActive
                  ? "text-[var(--uxf-accent-lime-fg)]"
                  : "text-[var(--uxf-text-muted)] group-hover:text-[var(--uxf-text-primary)]"
              }`}
            />

            {collapsed ? (
              <span
                className={`text-center text-[11.5px] leading-[1.15] font-medium tracking-[0.02em] ${
                  isSystemCenterActive
                    ? "font-semibold text-[var(--uxf-accent-lime-fg)]"
                    : "text-[var(--uxf-text-muted)] group-hover:text-[var(--uxf-text-primary)]"
                }`}
              >
                System
                <br />
                Center
              </span>
            ) : (
              <span
                className={`whitespace-nowrap text-[13.5px] ${
                  isSystemCenterActive
                    ? "font-semibold text-[var(--uxf-accent-lime-fg)]"
                    : "font-medium text-[var(--uxf-text-secondary)] group-hover:text-[var(--uxf-text-primary)]"
                }`}
              >
                System Center
              </span>
            )}
          </div>

          {!collapsed && (
            <span
              className={`shrink-0 border px-1.5 py-0.5 font-mono text-[10px] ${
                isSystemCenterActive
                  ? "border-black/25 bg-black/10 text-black"
                  : "border-[var(--uxf-border)] bg-[var(--uxf-bg-card)] text-[var(--uxf-text-dim)]"
              }`}
            >
              Ctrl+I
            </span>
          )}

          {collapsed && (
            <div
              role="tooltip"
              className="uxf-tooltip uxf-tooltip-right pointer-events-none absolute top-1/2 left-full z-50 ml-2.5 whitespace-nowrap px-3 py-1.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              System Center{" "}
              <span className="font-mono text-[11px] text-[var(--accent-text)]">
                (Ctrl + I)
              </span>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
}
