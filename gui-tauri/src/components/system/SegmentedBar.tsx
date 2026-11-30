import {
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

interface SegmentedBarProps {
  label: string;
  valueText: string;
  percent: number;
  segments?: number;
  disabled?: boolean;
}

export function SegmentedBar({
  label,
  valueText,
  percent,
  segments = 42,
  disabled = false,
}: SegmentedBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const activeCount = disabled ? 0 : Math.round((clamped / 100) * segments);

  return (
    <div className={`space-y-1.5 ${disabled ? "opacity-60" : ""}`}>
      <div className="flex w-full items-center justify-between text-[13.5px]">
        <span
          className={
            disabled
              ? "text-[var(--uxf-text-dim)]"
              : "text-[var(--uxf-text-secondary)]"
          }
        >
          {label}
        </span>
        <span
          className={`tabular-nums ${
            disabled
              ? "text-[var(--uxf-text-dim)]"
              : "text-[var(--uxf-text-primary)]"
          }`}
        >
          {valueText}
        </span>
      </div>
      <div
        className={`flex h-2.5 w-full items-center gap-[1.5px] rounded-none border bg-[var(--uxf-segment-track)] px-0.5 py-0.5 ${
          disabled ? "border-[var(--uxf-border)]" : "border-[var(--uxf-border-card)]"
        }`}
        aria-label={`${label}: ${valueText}`}
      >
        {Array.from({ length: segments }, (_, i) => {
          const lit = i < activeCount;
          return (
            <span
              key={i}
              className={`h-full flex-1 ${
                lit
                  ? "bg-[var(--uxf-accent-lime)]"
                  : "bg-[var(--uxf-segment-off)]"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

interface ConfigSliderRowProps {
  icon: ReactNode;
  label: string;
  valueText?: string;
  minLabel: string;
  maxLabel: string;
  percent: number;
  segments?: number;
  disabled?: boolean;
  mutedTrack?: boolean;
  trackVariant?: "active" | "muted" | "standby";
  stepPercent?: number;
  ariaMin?: number;
  ariaMax?: number;
  ariaValueNow?: number;
  ariaValueText?: string;
  tooltip?: string;
  onChange?: (nextPercent: number, commit: boolean) => void;
}

export function ConfigSliderRow({
  icon,
  label,
  valueText,
  minLabel,
  maxLabel,
  percent,
  segments = 38,
  disabled = true,
  mutedTrack = false,
  trackVariant,
  stepPercent = 2,
  ariaMin = 0,
  ariaMax = 100,
  ariaValueNow,
  ariaValueText,
  tooltip,
  onChange,
}: ConfigSliderRowProps) {
  const tone = trackVariant ?? (mutedTrack ? "muted" : "active");
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const clamped = Math.max(0, Math.min(100, percent));
  const activeCount = disabled ? 0 : Math.round((clamped / 100) * segments);
  const isInteractive = !disabled && Boolean(onChange);

  const percentFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) {
      return clamped;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) {
      return clamped;
    }
    return Math.max(
      0,
      Math.min(100, ((clientX - rect.left) / rect.width) * 100)
    );
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!isInteractive || event.button !== 0) {
      return;
    }
    event.preventDefault();
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    onChange?.(percentFromClientX(event.clientX), false);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!isInteractive || !draggingRef.current) {
      return;
    }
    onChange?.(percentFromClientX(event.clientX), false);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!isInteractive || !draggingRef.current) {
      return;
    }
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    onChange?.(percentFromClientX(event.clientX), true);
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) {
      return;
    }
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    onChange?.(clamped, true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!isInteractive) {
      return;
    }
    let next: number | null = null;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = Math.min(100, clamped + stepPercent);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = Math.max(0, clamped - stepPercent);
        break;
      case "PageUp":
        next = Math.min(100, clamped + stepPercent * 5);
        break;
      case "PageDown":
        next = Math.max(0, clamped - stepPercent * 5);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 100;
        break;
    }
    if (next !== null) {
      event.preventDefault();
      onChange?.(next, true);
    }
  };

  return (
    <div
      className={`select-none ${
        disabled ? "pointer-events-none cursor-not-allowed opacity-65" : ""
      }`}
      title={tooltip ?? (disabled ? `${label} — Unavailable` : label)}
    >
      <div
        className={`flex items-center gap-1.5 text-[13.5px] ${
          disabled
            ? "text-[var(--uxf-text-dim)]"
            : "text-[var(--uxf-text-primary)]"
        }`}
      >
        <span
          className={
            disabled
              ? "text-[var(--uxf-text-dim)]"
              : "text-[var(--uxf-text-secondary)]"
          }
        >
          {icon}
        </span>
        <span>{label}</span>
        {valueText && (
          <span
            className={`ml-auto truncate text-[11px] font-normal tabular-nums ${
              disabled
                ? "text-[var(--uxf-text-dim)]"
                : tone === "muted"
                  ? "text-[var(--uxf-text-muted)]"
                  : tone === "standby"
                    ? "text-[var(--uxf-accent-warn-text)]"
                    : "text-[var(--uxf-text-secondary)]"
            }`}
          >
            {valueText}
          </span>
        )}
      </div>

      <div
        className={`mt-1 flex items-center justify-between text-[11px] font-medium tabular-nums ${
          disabled
            ? "text-[var(--uxf-text-dim)]"
            : "text-[var(--uxf-text-primary)]"
        }`}
      >
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={isInteractive ? 0 : -1}
        aria-label={label}
        aria-disabled={disabled}
        aria-valuemin={ariaMin}
        aria-valuemax={ariaMax}
        aria-valuenow={
          disabled ? ariaMin : Math.round(ariaValueNow ?? clamped)
        }
        aria-valuetext={ariaValueText ?? valueText}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={handleKeyDown}
        className={`relative mt-0.5 pb-[7px] touch-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff] ${
          isInteractive ? "cursor-ew-resize" : "cursor-not-allowed"
        }`}
      >
        <div
          className={`flex h-[10px] items-center gap-[1.5px] rounded-none border bg-[var(--uxf-segment-track)] px-0.5 py-[1px] ${
            disabled ? "border-[var(--uxf-border)]" : "border-[var(--uxf-border-card)]"
          }`}
        >
          {Array.from({ length: segments }, (_, i) => {
            const lit = i < activeCount;
            return (
              <span
                key={i}
                className={`h-[6px] flex-1 ${
                  disabled
                    ? "bg-[var(--uxf-segment-disabled)]"
                    : lit
                      ? tone === "muted"
                        ? "bg-[var(--uxf-text-dim)]/75"
                        : tone === "standby"
                          ? "bg-[#E5A000]/80"
                          : "bg-[var(--uxf-accent-lime)]"
                      : "bg-[var(--uxf-segment-off)]"
                }`}
              />
            );
          })}
        </div>

        {/* Upward-pointing triangular slider marker */}
        <span
          aria-hidden="true"
          style={{
            left: `clamp(0px, calc(${disabled ? 0 : clamped}% - 4px), calc(100% - 8px))`,
            borderBottomColor: disabled
              ? "var(--uxf-text-dim)"
              : "var(--uxf-slider-pointer)",
          }}
          className="absolute bottom-0 h-0 w-0 border-x-[4px] border-b-[6px] border-x-transparent"
        />
      </div>
    </div>
  );
}
