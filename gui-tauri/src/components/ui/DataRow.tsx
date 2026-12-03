import type { ReactNode } from "react";

export interface DataRowProps {
  label: ReactNode;
  value: ReactNode;
  valueClassName?: string;
  labelClassName?: string;
  className?: string;
}

export function DataRow({
  label,
  value,
  valueClassName = "text-[var(--uxf-text-primary)]",
  labelClassName = "",
  className = "",
}: DataRowProps) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 border-b border-[var(--uxf-border-divider)] py-3 last:border-b-0 ${className}`}
    >
      <span
        className={`shrink-0 text-[13.5px] font-medium text-[var(--uxf-text-muted)] ${labelClassName}`}
      >
        {label}
      </span>
      <span
        className={`text-right font-mono text-[13px] ${valueClassName}`}
      >
        {value}
      </span>
    </div>
  );
}
