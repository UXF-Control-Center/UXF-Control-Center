import type { CSSProperties } from "react";
import type { KeyboardState } from "../types/system";
import type { UiThemeMode } from "./dashboardIndicators";

export const FADE_DURATION_MS = 900;
export const RAINBOW_CYCLE_MS = 5000;
export const BREATH_CYCLE_MS = 2000;

export interface AnimatedKeyboardFrame {
  rgb: [number, number, number];
  effectiveRaw: number;
  levelFactor: number;
  isLit: boolean;
  animating: boolean;
}

/** Pure full-saturation RGB spectrum cycling matching daemon/src/animation.rs::rainbow_rgb. */
export function rainbowRgb(elapsedMs: number): [number, number, number] {
  const modMs = ((elapsedMs % RAINBOW_CYCLE_MS) + RAINBOW_CYCLE_MS) % RAINBOW_CYCLE_MS;
  const phase = modMs / RAINBOW_CYCLE_MS;
  const scaled = phase * 6;
  const sector = Math.floor(scaled) % 6;
  const fraction = Math.max(0, Math.min(255, Math.round((scaled - Math.floor(scaled)) * 255)));

  switch (sector) {
    case 0:
      return [255, fraction, 0];
    case 1:
      return [255 - fraction, 255, 0];
    case 2:
      return [0, 255, fraction];
    case 3:
      return [0, 255 - fraction, 255];
    case 4:
      return [fraction, 0, 255];
    default:
      return [255, 0, 255 - fraction];
  }
}

/** Cosine breathing modulation matching daemon/src/animation.rs::breathing_scale. */
export function breathingScale(elapsedMs: number): number {
  const modMs = ((elapsedMs % BREATH_CYCLE_MS) + BREATH_CYCLE_MS) % BREATH_CYCLE_MS;
  const phase = modMs / BREATH_CYCLE_MS;
  const cosine = 0.5 + 0.5 * Math.cos(2 * Math.PI * phase);
  return 0.06 + 0.94 * cosine;
}

/** Shared ease-in-out cosine fade curve matching daemon/src/animation.rs::smooth_fade_value. */
export function smoothFadeValue(
  from: number,
  to: number,
  elapsedMs: number,
  durationMs: number
): number {
  if (durationMs <= 0 || elapsedMs >= durationMs) {
    return to;
  }
  const t = Math.max(0, Math.min(1, elapsedMs / durationMs));
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
  const val = from + (to - from) * eased;
  return Math.max(0, Math.min(255, Math.round(val)));
}

/**
 * Evaluates the live visual keyboard state phase-locked to daemon CLOCK_MONOTONIC.
 */
export function evaluateKeyboardFrame(
  keyboard: KeyboardState | null,
  draftColor: [number, number, number] | null,
  draftBrightnessRaw: number | null,
  approxMonoNowMs: number
): AnimatedKeyboardFrame {
  const maxBrightness = Math.max(1, keyboard?.maxBrightness ?? 255);
  const baseRgb: [number, number, number] = draftColor ?? keyboard?.color ?? [255, 0, 0];
  const effect = keyboard?.effect ?? "static";

  let effectiveRaw = 0;
  let isFading = false;

  if (draftBrightnessRaw !== null) {
    effectiveRaw = Math.max(0, Math.min(maxBrightness, draftBrightnessRaw));
  } else if (
    keyboard &&
    keyboard.fadeDurationMs > 0 &&
    approxMonoNowMs < keyboard.fadeStartMonoMs + keyboard.fadeDurationMs
  ) {
    const elapsedFade = Math.max(0, approxMonoNowMs - keyboard.fadeStartMonoMs);
    effectiveRaw = smoothFadeValue(
      keyboard.fadeFrom,
      keyboard.fadeTo,
      elapsedFade,
      keyboard.fadeDurationMs
    );
    isFading = true;
  } else if (keyboard) {
    effectiveRaw = keyboard.idleDimmed ? 0 : keyboard.brightnessRaw;
  }

  let levelFactor = Math.max(0, Math.min(1, effectiveRaw / maxBrightness));
  let rgb: [number, number, number] = baseRgb;
  let animating = isFading;

  if (levelFactor > 0) {
    const animElapsed = Math.max(0, approxMonoNowMs - (keyboard?.animEpochMs ?? 0));
    if (effect === "rainbow") {
      rgb = rainbowRgb(animElapsed);
      animating = true;
    } else if (effect === "breathing") {
      rgb = baseRgb;
      levelFactor = Math.max(0, Math.min(1, levelFactor * breathingScale(animElapsed)));
      animating = true;
    }
  }

  return {
    rgb,
    effectiveRaw,
    levelFactor,
    isLit: effectiveRaw > 0.5 && levelFactor > 0.002,
    animating,
  };
}

/** Computes exact CSS variable tokens applied to the keyboard page container. */
export function buildKeyboardCssVars(
  frame: AnimatedKeyboardFrame,
  uiTheme: UiThemeMode = "dark"
): Record<string, string> {
  const [r, g, b] = frame.rgb;
  const f = frame.levelFactor;
  const isLit = frame.isLit;
  const isLight = uiTheme === "light";

  // In light mode, darken overly bright yellow/cyan/lime legends slightly so keycap text stays legible against light keycaps.
  const lr = isLight ? Math.round(r * 0.68) : r;
  const lg = isLight ? Math.round(g * 0.68) : g;
  const lb = isLight ? Math.round(b * 0.68) : b;

  const glowBorderAlpha = isLit ? 0.28 + f * 0.62 : isLight ? 0.85 : 0.2;
  const glowTextAlpha = isLit ? (isLight ? 0.65 + f * 0.35 : 0.45 + f * 0.52) : 0.7;
  const glowHaloAlpha = isLit ? 0.1 + f * 0.42 : 0;
  const glowFillAlpha = isLit ? 0.04 + f * 0.24 : 0;

  if (isLight) {
    return {
      "--uxf-kbd-border": isLit
        ? `rgba(${lr}, ${lg}, ${lb}, ${glowBorderAlpha.toFixed(3)})`
        : "rgba(148, 163, 184, 0.72)",
      "--uxf-kbd-text": isLit
        ? `rgba(${lr}, ${lg}, ${lb}, ${glowTextAlpha.toFixed(3)})`
        : "#475569",
      "--uxf-kbd-key-bg": isLit
        ? `radial-gradient(ellipse at center, rgba(${r}, ${g}, ${b}, ${(glowFillAlpha * 0.6).toFixed(
            3
          )}) 0%, rgba(255, 255, 255, 0.98) 84%)`
        : "linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)",
      "--uxf-kbd-key-shadow": isLit
        ? `0 0 ${Math.round(3 + f * 6)}px rgba(${r}, ${g}, ${b}, ${(
            glowHaloAlpha * 0.52
          ).toFixed(3)}), 0 1px 1px rgba(15, 23, 42, 0.06)`
        : "0 1px 1px rgba(15, 23, 42, 0.06), inset 0 1px 0 #ffffff",
      "--uxf-kbd-wrap-shadow": isLit
        ? `0 0 ${Math.round(12 + f * 14)}px rgba(${r}, ${g}, ${b}, ${(0.08 + f * 0.2).toFixed(
            3
          )}), 0 6px 20px rgba(15, 23, 42, 0.08)`
        : "0 6px 20px rgba(15, 23, 42, 0.08)",
      "--uxf-wheel-bg": `radial-gradient(circle, rgba(${r}, ${g}, ${b}, ${(
        isLit ? 0.08 + f * 0.16 : 0
      ).toFixed(3)}) 0%, rgba(255, 255, 255, 0) 65%)`,
      "--uxf-wheel-ambient-op": isLit ? "1" : "0",
      "--uxf-ray-color": isLit ? `rgb(${lr}, ${lg}, ${lb})` : "#cbd5e1",
      "--uxf-ray-op": isLit ? (0.35 + f * 0.6).toFixed(3) : "0.65",
    };
  }

  return {
    "--uxf-kbd-border": isLit
      ? `rgba(${r}, ${g}, ${b}, ${glowBorderAlpha.toFixed(3)})`
      : "rgba(55, 65, 81, 0.48)",
    "--uxf-kbd-text": isLit
      ? `rgba(${r}, ${g}, ${b}, ${glowTextAlpha.toFixed(3)})`
      : "rgba(148, 163, 184, 0.72)",
    "--uxf-kbd-key-bg": isLit
      ? `radial-gradient(ellipse at center, rgba(${r}, ${g}, ${b}, ${(glowFillAlpha * 0.45).toFixed(
          3
        )}) 0%, rgba(6, 8, 12, 0.98) 82%)`
      : "linear-gradient(180deg, rgba(12, 14, 19, 0.98) 0%, rgba(5, 6, 9, 0.99) 100%)",
    "--uxf-kbd-key-shadow": isLit
      ? `0 0 ${Math.round(4 + f * 7)}px rgba(${r}, ${g}, ${b}, ${(
          glowHaloAlpha * 0.62
        ).toFixed(3)}), inset 0 0 ${Math.round(3 + f * 5)}px rgba(${r}, ${g}, ${b}, ${(
          glowFillAlpha * 0.7
        ).toFixed(3)})`
      : "inset 0 1px 0 rgba(255, 255, 255, 0.03)",
    "--uxf-kbd-wrap-shadow": isLit
      ? `0 0 ${Math.round(14 + f * 16)}px rgba(${r}, ${g}, ${b}, ${(0.07 + f * 0.23).toFixed(
          3
        )}), 0 10px 28px rgba(0, 0, 0, 0.85)`
      : "0 10px 28px rgba(0, 0, 0, 0.75)",
    "--uxf-wheel-bg": `radial-gradient(circle, rgba(${r}, ${g}, ${b}, ${(
      isLit ? 0.07 + f * 0.19 : 0
    ).toFixed(3)}) 0%, rgba(0, 0, 0, 0) 65%)`,
    "--uxf-wheel-ambient-op": isLit ? "1" : "0",
    "--uxf-ray-color": isLit ? `rgb(${r}, ${g}, ${b})` : "#252c39",
    "--uxf-ray-op": isLit ? (0.3 + f * 0.65).toFixed(3) : "0.45",
  };
}

export function applyKeyboardCssVars(
  el: HTMLElement | null,
  frame: AnimatedKeyboardFrame,
  uiTheme: UiThemeMode = "dark"
): CSSProperties {
  const vars = buildKeyboardCssVars(frame, uiTheme);
  if (el) {
    for (const [key, val] of Object.entries(vars)) {
      el.style.setProperty(key, val);
    }
  }
  return vars as CSSProperties;
}
