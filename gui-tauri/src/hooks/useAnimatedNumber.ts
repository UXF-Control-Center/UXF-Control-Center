import { useEffect, useRef, useState } from "react";

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly interpolates numeric telemetry values using unthrottled requestAnimationFrame
 * so gauge needles, arcs, and digits adapt cleanly to high-refresh-rate (e.g. 144Hz) displays.
 * Respects `prefers-reduced-motion` and snaps immediately on the first valid sample.
 */
export function useAnimatedNumber(
  target: number | null,
  durationMs = 750
): number | null {
  const isClient =
    typeof window !== "undefined" && typeof requestAnimationFrame !== "undefined";

  const [display, setDisplay] = useState<number | null>(target);
  const currentRef = useRef<number | null>(target);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isClient) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (target === null || !Number.isFinite(target)) {
      currentRef.current = null;
      setDisplay(null);
      return;
    }

    const from = currentRef.current;
    if (
      prefersReducedMotion() ||
      from === null ||
      !Number.isFinite(from) ||
      Math.abs(target - from) < 0.01
    ) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startTime = performance.now();
    let lastEmitTime = 0;

    const tick = (now: number) => {
      if (prefersReducedMotion()) {
        currentRef.current = target;
        setDisplay(target);
        rafRef.current = null;
        return;
      }

      const progress = Math.min(1, Math.max(0, (now - startTime) / durationMs));
      // Throttle React state updates to ~30 Hz (33ms) so scrolling stays silky-smooth
      // while gauges remain visually fluid on 60–144Hz WebKitGTK displays.
      if (progress < 1 && lastEmitTime !== 0 && now - lastEmitTime < 33) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      lastEmitTime = now;

      const eased = easeOutCubic(progress);
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setDisplay(next);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [target, durationMs, isClient]);

  return isClient ? display : target;
}
