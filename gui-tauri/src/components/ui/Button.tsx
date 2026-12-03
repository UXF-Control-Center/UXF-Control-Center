import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant =
  | "default"
  | "lime-outline"
  | "lime-solid"
  | "cyan-outline"
  | "amber-outline"
  | "ghost";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default:
    "border border-[var(--uxf-border-strong)] bg-[var(--uxf-bg-card-inner)] text-[var(--uxf-text-primary)] hover:border-[var(--uxf-text-muted)] hover:bg-[var(--uxf-bg-hover)]",
  "lime-outline":
    "border border-[var(--accent)] bg-transparent text-[var(--accent-text)] hover:bg-[var(--accent-bg)]",
  "lime-solid":
    "border border-[var(--accent-fill)] bg-[var(--accent-fill)] text-[var(--accent-fg)] font-semibold hover:brightness-95",
  "cyan-outline":
    "border border-[var(--uxf-accent-cyan)] bg-transparent text-[var(--uxf-accent-cyan)] hover:bg-[var(--uxf-badge-info-bg)]",
  "amber-outline":
    "border border-[var(--uxf-accent-amber)] bg-transparent text-[var(--uxf-accent-amber)] hover:bg-[var(--uxf-badge-warn-bg)]",
  ghost:
    "border border-transparent bg-transparent text-[var(--uxf-text-muted)] hover:bg-[var(--uxf-bg-hover)] hover:text-[var(--uxf-text-primary)]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3.5 py-1.5 text-[12.5px]",
  md: "px-4 py-2 text-[13px]",
  lg: "px-5 py-2.5 text-[13.5px]",
};

export function Button({
  children,
  variant = "default",
  size = "md",
  className = "",
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-none font-medium tracking-[0.02em] transition-[background-color,border-color,color,transform,opacity] duration-[var(--uxf-dur-panel)] ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
