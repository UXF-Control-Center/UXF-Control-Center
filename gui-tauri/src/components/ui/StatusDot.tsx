export type StatusTone = "lime" | "amber" | "red" | "cyan" | "muted";

export interface StatusDotProps {
  tone?: StatusTone;
  label?: string;
  className?: string;
  labelClassName?: string;
}

const DOT_BG: Record<StatusTone, string> = {
  lime: "bg-[var(--uxf-accent-lime)]",
  amber: "bg-[var(--uxf-accent-amber)]",
  red: "bg-[var(--uxf-accent-red)]",
  cyan: "bg-[var(--uxf-accent-cyan)]",
  muted: "bg-[var(--uxf-text-dim)]",
};

const LABEL_COLOR: Record<StatusTone, string> = {
  lime: "text-[var(--uxf-accent-lime)]",
  amber: "text-[var(--uxf-accent-amber)]",
  red: "text-[var(--uxf-accent-red)]",
  cyan: "text-[var(--uxf-accent-cyan)]",
  muted: "text-[var(--uxf-text-muted)]",
};

export function StatusDot({
  tone = "lime",
  label,
  className = "",
  labelClassName = "",
}: StatusDotProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-none ${DOT_BG[tone]}`}
      />
      {label !== undefined && (
        <span
          className={`font-mono text-[11px] font-medium tracking-[0.06em] uppercase ${LABEL_COLOR[tone]} ${labelClassName}`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
