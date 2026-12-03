import type { ButtonHTMLAttributes, ReactNode } from "react";

export interface TabProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  variant?: "fill" | "outline";
  children: ReactNode;
}

export function Tab({
  active = false,
  variant = "fill",
  children,
  className = "",
  type = "button",
  ...rest
}: TabProps) {
  const activeStyle =
    variant === "outline"
      ? "border border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent-text)] font-semibold"
      : "bg-[var(--accent-fill)] text-[var(--accent-fg)] font-semibold";

  const inactiveStyle =
    variant === "outline"
      ? "border border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-card)] text-[var(--uxf-text-muted)] font-medium hover:border-[var(--uxf-text-muted)] hover:text-[var(--uxf-text-primary)] hover:bg-[var(--uxf-bg-hover)]"
      : "bg-transparent text-[var(--uxf-text-muted)] font-medium hover:text-[var(--uxf-text-primary)] hover:bg-[var(--uxf-bg-hover)]";

  return (
    <button
      type={type}
      role="tab"
      aria-selected={active}
      className={`inline-flex cursor-pointer items-center justify-center rounded-none transition-[background-color,border-color,color,transform,opacity] duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0 ${
        active ? activeStyle : inactiveStyle
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function TabGroup({
  children,
  className = "",
  label = "Navigation tabs",
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`uxf-theme-surface inline-flex items-center rounded-none border border-[var(--uxf-border-card)] bg-[var(--uxf-bg-card)] p-0 ${className}`}
    >
      {children}
    </div>
  );
}
