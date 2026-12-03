import { useEffect, useRef, useState } from "react";

export type SegmentTone = "lime" | "amber" | "cyan" | "red";

export interface SegmentedBarProps {
  /** Normalized percentage 0..100 */
  percent: number | null | undefined;
  tone?: SegmentTone;
  className?: string;
  ariaLabel?: string;
  heightPx?: number;
  blockWidthPx?: number;
  gapPx?: number;
}

const TONE_COLOR: Record<SegmentTone, string> = {
  lime: "var(--uxf-accent-lime)",
  amber: "var(--uxf-accent-amber)",
  cyan: "var(--uxf-accent-cyan)",
  red: "var(--uxf-accent-red)",
};

export function SegmentedBar({
  percent,
  tone = "lime",
  className = "",
  ariaLabel,
  heightPx = 12,
  blockWidthPx = 7,
  gapPx = 3,
}: SegmentedBarProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [segmentCount, setSegmentCount] = useState(44);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const measure = () => {
      const width = node.clientWidth;
      if (width > 0) {
        const count = Math.max(
          10,
          Math.floor((width + gapPx) / (blockWidthPx + gapPx))
        );
        setSegmentCount(count);
      }
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [blockWidthPx, gapPx]);

  const clamped =
    percent !== null && percent !== undefined && Number.isFinite(percent)
      ? Math.min(100, Math.max(0, percent))
      : 0;
  const activeCount =
    clamped > 0
      ? Math.max(1, Math.round((clamped / 100) * segmentCount))
      : 0;

  return (
    <div
      ref={containerRef}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ gap: `${gapPx}px` }}
      className={`flex w-full items-center overflow-hidden ${className}`}
    >
      {Array.from({ length: segmentCount }, (_, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          style={{
            width: `${blockWidthPx}px`,
            height: `${heightPx}px`,
            backgroundColor:
              idx < activeCount ? TONE_COLOR[tone] : "var(--uxf-segment-off)",
          }}
          className="shrink-0 rounded-none transition-colors duration-[var(--uxf-dur-micro)] ease-[var(--uxf-ease-out)]"
        />
      ))}
    </div>
  );
}
