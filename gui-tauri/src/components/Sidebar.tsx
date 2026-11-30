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
      className={`flex shrink-0 flex-col justify-between border-r border-[var(--uxf-border)] bg-[var(--uxf-bg-sidebar)] transition-[width] duration-150 select-none ${
        collapsed ? "w-[88px]" : "w-52"
      }`}
    >
      <nav className="flex flex-col gap-3 pt-2.5">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={`group relative flex h-[74px] w-full cursor-pointer items-center transition-colors duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff] ${
                collapsed ? "justify-center px-0" : "gap-3 px-4"
              } ${
                isActive
                  ? "relative z-10 -mr-px pr-px bg-[var(--uxf-bg-sidebar-active)] text-[var(--uxf-accent-lime)]"
                  : "bg-transparent text-[var(--uxf-text-secondary)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)]"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-0 w-[3px] bg-[var(--uxf-accent-lime)]"
                />
              )}

              <NavSectionIcon
                id={item.id}
                className={`h-9 w-9 shrink-0 transition-colors duration-150 ${
                  isActive
                    ? "text-[var(--uxf-accent-lime)]"
                    : "text-[var(--uxf-text-secondary)] group-hover:text-[var(--uxf-text-primary)]"
                }`}
              />

              {!collapsed && (
                <span
                  className={`truncate text-[13px] tracking-wide ${
                    isActive
                      ? "font-semibold text-[var(--uxf-text-primary)]"
                      : "font-medium text-[var(--uxf-text-secondary)]"
                  }`}
                >
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom section: Option B System Center button + UXF footer */}
      <div className="flex flex-col">
        <div className="relative pb-2.5">
          <button
            type="button"
            onClick={() => onSelect("system-center")}
            aria-current={isSystemCenterActive ? "page" : undefined}
            aria-label="Open UXF System Center (Ctrl+I)"
            title="Open UXF System Center (Ctrl+I)"
            className={`group relative flex w-full cursor-pointer items-center px-1.5 transition-colors duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff] ${
              isSystemCenterActive
                ? "z-10 -mr-px bg-[var(--uxf-bg-sidebar-active)]"
                : "bg-transparent"
            }`}
          >
            {isSystemCenterActive && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r bg-gradient-to-b from-[#00d8ff] to-[#9be000] shadow-[0_0_10px_rgba(155,224,0,0.45)]"
              />
            )}

            <div
              className={`flex w-full min-w-0 items-center rounded-xl transition-colors duration-150 ${
                collapsed
                  ? "flex-col justify-center gap-1.5 px-1.5 py-2.5"
                  : "justify-between gap-1 px-2 py-2"
              } ${
                isSystemCenterActive
                  ? "bg-transparent text-[var(--uxf-accent-lime)]"
                  : "bg-[var(--uxf-bg-sidebar-pill)] text-[var(--uxf-text-muted)] group-hover:bg-[var(--uxf-bg-hover)] group-hover:text-[var(--uxf-text-primary)]"
              }`}
            >
              <div
                className={`flex min-w-0 items-center ${
                  collapsed ? "flex-col gap-1.5" : "gap-1.5"
                }`}
              >
                <SystemCenterInfoIcon
                  className={`shrink-0 transition-colors duration-150 ${
                    collapsed ? "h-[22px] w-[22px]" : "h-[18px] w-[18px]"
                  } ${
                    isSystemCenterActive
                      ? "text-[var(--uxf-accent-lime)]"
                      : "text-[var(--uxf-text-muted)] group-hover:text-[var(--uxf-text-primary)]"
                  }`}
                />

                {collapsed ? (
                  <span
                    className={`text-center text-[10.5px] leading-[1.18] font-medium tracking-tight transition-colors duration-150 ${
                      isSystemCenterActive
                        ? "font-semibold text-[var(--uxf-accent-lime)]"
                        : "text-[var(--uxf-text-muted)] group-hover:text-[var(--uxf-text-primary)]"
                    }`}
                  >
                    System
                    <br />
                    Center
                  </span>
                ) : (
                  <span
                    className={`whitespace-nowrap text-[11.5px] font-medium transition-colors duration-150 ${
                      isSystemCenterActive
                        ? "font-semibold text-[var(--uxf-accent-lime)]"
                        : "text-[var(--uxf-text-secondary)] group-hover:text-[var(--uxf-text-primary)]"
                    }`}
                  >
                    System Center
                  </span>
                )}
              </div>

              {!collapsed && (
                <span
                  className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] transition-colors duration-150 ${
                    isSystemCenterActive
                      ? "bg-[var(--uxf-accent-lime-bg)] text-[var(--uxf-accent-lime)]"
                      : "bg-[var(--uxf-bg-subtle)] text-[var(--uxf-text-dim)] group-hover:bg-[var(--uxf-bg-elevated)] group-hover:text-[var(--uxf-text-secondary)]"
                  }`}
                >
                  Ctrl+I
                </span>
              )}
            </div>

            {/* Option B styled floating tooltip on hover */}
            <div
              role="tooltip"
              className="pointer-events-none absolute top-1/2 left-full z-40 ml-2.5 -translate-y-1/2 whitespace-nowrap rounded-md border border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-tooltip)] px-2.5 py-1.5 text-left text-[11px] leading-snug text-[var(--uxf-text-primary)] opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100"
            >
              Open UXF System Center
              <span className="ml-1.5 font-mono text-[10px] text-[var(--uxf-accent-lime)]">
                (Ctrl+I)
              </span>
            </div>
          </button>
        </div>

        <div className="border-t border-[var(--uxf-border)] px-2 py-2.5">
          {collapsed ? (
            <span
              className="block text-center font-mono text-[10px] text-[var(--uxf-text-dim)]"
              title="UXF-Control-Center"
            >
              UXF
            </span>
          ) : (
            <div className="flex flex-col px-1">
              <span className="text-[11px] font-medium text-[var(--uxf-text-secondary)]">
                UXF-Control-Center
              </span>
              <span className="font-mono text-[10px] text-[var(--uxf-text-dim)]">
                Linux Control
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
