import { useEffect, useRef } from "react";
import { useMascot } from "../context/MascotContext";
import { useTheme } from "../context/ThemeContext";
import { useMascotDance } from "../hooks/useMascotDance";
import { ACCENT_THEMES } from "../utils/themeStorage";
import { CloseIcon } from "./NavIcons";
import { Panel, PixelLoader } from "./ui";
import { UxfMascot } from "./UxfMascot";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const THEME_BAR_BLOCKS = 18;

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { theme, accent, setAccent } = useTheme();
  const { showSplashScreen, setShowSplashScreen, prefersReducedMotion } =
    useMascot();
  const { isDancing, handleLogoClick } = useMascotDance(prefersReducedMotion);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isLight = theme === "light";

  // Capture focus before opening, move focus inside, trap Tab/Shift+Tab, Esc to close, restore focus
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTimer = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (!active || !dialogRef.current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", onKeyDown, true);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="uxf-settings-modal-title"
      onClick={onClose}
      className="uxf-backdrop-enter fixed inset-0 z-[60] flex items-center justify-center bg-[var(--uxf-bg-modal-overlay)] p-3 sm:p-5 select-none"
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="uxf-modal-enter w-[90vw] max-w-[1260px] max-h-[90vh] overflow-y-auto"
      >
        <Panel className="w-full p-4 sm:p-5 xl:p-6">
          {/* Header Row */}
          <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--uxf-border-divider)] pb-2.5 xl:mb-4 xl:pb-3">
            <h2
              id="uxf-settings-modal-title"
              className="text-[16px] font-semibold tracking-[0.1em] text-[var(--uxf-text-primary)] uppercase xl:text-[18px]"
            >
              Settings
            </h2>

            <button
              ref={closeBtnRef}
              type="button"
              data-testid="settings-close-btn"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-none border border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-card-inner)] text-[var(--uxf-text-muted)] transition-colors duration-[var(--uxf-dur-panel)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          {/* Cards 1-4 in compact 2-column grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:gap-4">
            {/* 1. Mascot */}
            <Panel variant="subcard" className="px-4 py-3 xl:px-5 xl:py-4">
              <div className="uxf-label-micro mb-2.5">Mascot</div>
              <div className="grid grid-cols-3 gap-2 text-center sm:gap-3">
                <div className="flex flex-col items-center">
                  <UxfMascot size={50} overrideEmotion="happy" />
                  <div className="mt-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--accent-text)]">
                    HAPPY
                  </div>
                  <div className="text-[11.5px] text-[var(--uxf-text-muted)]">
                    All healthy
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <UxfMascot size={50} overrideEmotion="worried" />
                  <div className="mt-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--uxf-accent-red)]">
                    WORRIED
                  </div>
                  <div className="text-[11.5px] text-[var(--uxf-text-muted)]">
                    Check failed
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <UxfMascot size={50} overrideEmotion="wink" />
                  <div className="mt-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--uxf-accent-cyan)]">
                    WINK
                  </div>
                  <div className="text-[11.5px] text-[var(--uxf-text-muted)]">
                    Up to date
                  </div>
                </div>
              </div>
            </Panel>

            {/* 2. About Logo + Easter Egg */}
            <Panel variant="subcard" className="px-4 py-3 xl:px-5 xl:py-4">
              <div className="uxf-label-micro mb-2.5">
                About Logo + Easter Egg
              </div>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  data-testid="settings-easter-egg-btn"
                  onClick={handleLogoClick}
                  aria-label="UXF Mascot logo (click 7 times for dance Easter egg)"
                  className="uxf-box-lines-dark flex h-[78px] w-[78px] shrink-0 cursor-pointer items-center justify-center rounded-none border border-[var(--uxf-border-strong)] bg-[#0B110C] transition-colors duration-[var(--uxf-dur-panel)] hover:border-[var(--accent)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] xl:h-[86px] xl:w-[86px]"
                >
                  <UxfMascot
                    size={58}
                    dance={isDancing}
                    overrideEmotion={isDancing ? "happy" : undefined}
                  />
                </button>

                <div className="min-w-0">
                  <div className="text-[19px] font-semibold leading-tight tracking-tight text-[var(--uxf-text-primary)] xl:text-[22px]">
                    UXF Control Center
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] font-medium text-[var(--uxf-accent-cyan)] xl:text-[13px]">
                    Tauri + React + Rust
                  </div>
                  <div className="mt-1 text-[12px] text-[var(--uxf-text-muted)] xl:text-[12.5px]">
                    Click the logo 7 times: the mascot dances.
                  </div>
                </div>
              </div>
            </Panel>

            {/* 3. Splash screen (replaces Toasts card) */}
            <Panel variant="subcard" className="px-4 py-3 xl:px-5 xl:py-4">
              <div className="uxf-label-micro mb-2">Splash Screen</div>
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[var(--uxf-text-primary)] xl:text-[15px]">
                    Splash screen
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--uxf-text-muted)] xl:text-[12.5px]">
                    Show the startup screen when the app opens
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={showSplashScreen}
                  aria-label="Splash screen"
                  data-testid="settings-splash-toggle"
                  onClick={() => setShowSplashScreen(!showSplashScreen)}
                  className={`flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-none border p-0.5 transition-colors duration-[var(--uxf-dur-panel)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] ${
                    showSplashScreen
                      ? "justify-end border-[var(--accent)] bg-[var(--accent-bg)]"
                      : "justify-start border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-card)]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 rounded-none transition-colors duration-[var(--uxf-dur-panel)] ${
                      showSplashScreen
                        ? "bg-[var(--accent)]"
                        : "bg-[var(--uxf-text-dim)]"
                    }`}
                  />
                </button>
              </div>
            </Panel>

            {/* 4. Small details */}
            <Panel variant="subcard" className="px-4 py-3 xl:px-5 xl:py-4">
              <div className="uxf-label-micro mb-2">Small Details</div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 border border-[#FFA51F] bg-[var(--uxf-badge-warn-bg)] py-0.5 pr-3 pl-0.5 font-mono text-[11px] font-medium tracking-[0.08em] text-[#FFA51F] uppercase">
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(135deg, #FFA51F 0 4px, #000000 4px 8px)",
                    }}
                    className="inline-block h-[22px] w-[22px] shrink-0"
                  />
                  <span>PERFORMANCE MODE: ENGAGED</span>
                </span>

                <div className="flex items-center gap-3.5">
                  <PixelLoader
                    variant="blink"
                    color="accent"
                    label="Accent pixel spinner"
                  />
                  <PixelLoader
                    variant="wave"
                    color="cyan"
                    label="Cyan pixel spinner"
                  />
                  <PixelLoader
                    variant="chase"
                    color="amber"
                    label="Amber pixel spinner"
                  />
                  <PixelLoader
                    variant="grid"
                    color="red"
                    label="Red pixel spinner"
                  />
                </div>
              </div>
            </Panel>
          </div>

          {/* 5. Themes (Full-width row, 4 cards) */}
          <div className="mt-3 xl:mt-4">
            <div className="uxf-label-micro mb-2">Themes</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:gap-4">
              {ACCENT_THEMES.map((opt) => {
                const isApplied = opt.id === accent;
                const displayColor = isLight ? opt.hexLightText : opt.hexDark;

                return (
                  <Panel
                    key={opt.id}
                    variant="subcard"
                    bracketColor={
                      isApplied ? displayColor : "var(--uxf-border-strong)"
                    }
                    className={`flex flex-col justify-between gap-3 px-4 py-3 transition-opacity duration-[var(--uxf-dur-panel)] xl:py-3.5 ${
                      isApplied ? "opacity-100" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          style={{ color: displayColor }}
                          className="text-[12.5px] font-semibold tracking-[0.08em] uppercase"
                        >
                          {opt.name}
                        </span>
                        <span className="font-mono text-[10.5px] text-[var(--uxf-text-dim)]">
                          {opt.hexDark}
                        </span>
                      </div>

                      {/* Segmented pixel bar in theme color */}
                      <div
                        aria-hidden="true"
                        className="mt-2.5 flex items-center gap-[3px]"
                      >
                        {Array.from({ length: THEME_BAR_BLOCKS }, (_, i) => (
                          <span
                            key={i}
                            style={{ backgroundColor: displayColor }}
                            className="h-[9px] flex-1 rounded-none"
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span
                        style={
                          isApplied
                            ? {
                                color: displayColor,
                                borderColor: displayColor,
                              }
                            : undefined
                        }
                        className={`border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] uppercase ${
                          isApplied
                            ? "bg-[var(--accent-bg)]"
                            : "border-[var(--uxf-border-strong)] text-[var(--uxf-text-dim)]"
                        }`}
                      >
                        {isApplied ? "ACTIVE" : "INACTIVE"}
                      </span>

                      <button
                        type="button"
                        data-testid={`theme-card-btn-${opt.id}`}
                        disabled={isApplied}
                        onClick={() => setAccent(opt.id)}
                        style={
                          !isApplied
                            ? {
                                color: displayColor,
                                borderColor: displayColor,
                              }
                            : undefined
                        }
                        className={`rounded-none border px-3 py-1 font-mono text-[11.5px] font-medium transition-[background-color,color,opacity] duration-[var(--uxf-dur-panel)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] ${
                          isApplied
                            ? "cursor-not-allowed border-[var(--uxf-border)] text-[var(--uxf-text-dim)] opacity-70"
                            : "cursor-pointer bg-transparent hover:bg-[var(--uxf-bg-hover)]"
                        }`}
                      >
                        {isApplied ? "Applied" : "Apply"}
                      </button>
                    </div>
                  </Panel>
                );
              })}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
