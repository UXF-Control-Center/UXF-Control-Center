export type PixelVariant = "blink" | "wave" | "chase" | "grid";
export type PixelColor =
  | "accent"
  | "lime"
  | "cyan"
  | "amber"
  | "red"
  | "pink"
  | "purple";

export interface PixelLoaderProps {
  variant?: PixelVariant;
  color?: PixelColor;
  label?: string;
  className?: string;
}

const COLOR_VALUE: Record<PixelColor, string> = {
  accent: "var(--accent)",
  lime: "var(--accent)",
  cyan: "#00C8D4",
  amber: "#FFA51F",
  red: "#FF4D4D",
  pink: "#FF4F9A",
  purple: "#B967FF",
};

const DELAYS_MS = [0, 250, 500, 750] as const;

export function PixelLoader({
  variant = "blink",
  color = "accent",
  label,
  className = "",
}: PixelLoaderProps) {
  const fill = COLOR_VALUE[color];
  const animClass =
    variant === "wave"
      ? "uxf-px-wave"
      : variant === "chase"
        ? "uxf-px-chase"
        : "uxf-px-blink";

  return (
    <span
      role="status"
      aria-label={label ?? "Loading"}
      className={`${
        variant === "grid"
          ? "inline-grid grid-cols-2 gap-[4px]"
          : "inline-flex items-center gap-[4px]"
      } shrink-0 select-none ${className}`}
    >
      {DELAYS_MS.map((delayMs, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          style={{
            backgroundColor: fill,
            animationDelay: `${delayMs}ms`,
          }}
          className={`block h-[10px] w-[10px] rounded-none transition-colors duration-[var(--uxf-dur-panel)] ${animClass}`}
        />
      ))}
    </span>
  );
}
