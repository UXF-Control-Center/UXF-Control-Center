import type { CSSProperties, ReactNode } from "react";

export interface PanelProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Render 12px x 12px 2px accent corner brackets on top-left and bottom-right only. */
  brackets?: boolean;
  /** Optional custom bracket color override (e.g. theme preview cards). */
  bracketColor?: string;
  /** Panel visual hierarchy. */
  variant?: "default" | "subcard";
  /** Optional semantic border tone override. */
  tone?: "default" | "lime" | "amber" | "red" | "cyan";
}

const TONE_BORDER: Record<NonNullable<PanelProps["tone"]>, string> = {
  default: "border-[var(--uxf-border-card)]",
  lime: "border-[var(--accent)]",
  amber: "border-[var(--uxf-accent-amber)]",
  red: "border-[var(--uxf-accent-red)]",
  cyan: "border-[var(--uxf-accent-cyan)]",
};

export function Panel({
  children,
  className = "",
  style,
  brackets = true,
  bracketColor,
  variant = "default",
  tone = "default",
}: PanelProps) {
  const bgClass =
    variant === "subcard"
      ? "bg-[var(--uxf-bg-card-inner)]"
      : "bg-[var(--uxf-bg-card)]";

  const bracketStyle = bracketColor ? { borderColor: bracketColor } : undefined;

  return (
    <div
      style={style}
      className={`uxf-theme-surface uxf-box-lines relative rounded-none border ${TONE_BORDER[tone]} ${bgClass} ${className}`}
    >
      {brackets && (
        <>
          <span
            aria-hidden="true"
            style={bracketStyle}
            className="pointer-events-none absolute -top-px -left-px z-10 h-3 w-3 border-t-2 border-l-2 border-[var(--uxf-border-corner)] transition-colors duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)]"
          />
          <span
            aria-hidden="true"
            style={bracketStyle}
            className="pointer-events-none absolute -right-px -bottom-px z-10 h-3 w-3 border-r-2 border-b-2 border-[var(--uxf-border-corner)] transition-colors duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)]"
          />
        </>
      )}
      {children}
    </div>
  );
}
