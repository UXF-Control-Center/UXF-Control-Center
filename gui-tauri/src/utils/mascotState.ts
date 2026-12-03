import type { SystemHealthReport } from "../types/health";

export type MascotEmotion = "happy" | "wink" | "worried";

/**
 * Computes whether a system health report indicates a genuine subsystem failure.
 */
export function hasSystemHealthFailure(
  report: SystemHealthReport | null | undefined
): boolean {
  if (!report) return false;
  return (
    report.overall_status === "failed" ||
    report.subsystems.some((sub) => sub.status === "failed")
  );
}

/**
 * Evaluates whether any persistent failure condition or transient error is active.
 */
export function isMascotWorried(
  worriedMap: Record<string, boolean>,
  transientWorried: boolean
): boolean {
  return transientWorried || Object.values(worriedMap).some(Boolean);
}

/**
 * Derives the global mascot emotion with strict priority: worried > wink > happy.
 */
export function resolveGlobalMascotEmotion(state: {
  worriedMap: Record<string, boolean>;
  transientWorried: boolean;
  isWinking: boolean;
}): MascotEmotion {
  if (isMascotWorried(state.worriedMap, state.transientWorried)) {
    return "worried";
  }
  if (state.isWinking) {
    return "wink";
  }
  return "happy";
}

/**
 * Resolves the emotion rendered by a mascot instance, keeping explicit local
 * overrides (such as Settings previews) isolated from global mascot health state.
 */
export function resolveDisplayedMascotEmotion(
  overrideEmotion: MascotEmotion | undefined,
  globalEmotion: MascotEmotion
): MascotEmotion {
  return overrideEmotion ?? globalEmotion;
}

/**
 * Prevents local preview instances (where overrideEmotion is specified) from
 * playing global hop animations triggered by unrelated interactions.
 */
export function shouldApplyGlobalMascotHop(
  overrideEmotion: MascotEmotion | undefined,
  isHopping: boolean,
  activeEmotion: MascotEmotion
): boolean {
  return overrideEmotion === undefined && isHopping && activeEmotion !== "worried";
}
