import type { PowerProfileId, PowerProfileState } from "../types/system";

export const MEMORY_HIGH_THRESHOLD_PCT = 85;
export const MEMORY_CLEAR_THRESHOLD_PCT = 82;

export const STORAGE_HIGH_THRESHOLD_PCT = 85;
export const STORAGE_CLEAR_THRESHOLD_PCT = 82;

// Acer Aspire 7 / DCHU fan curve upper bound established in backend & gauge scaling.
export const HARDWARE_FAN_MAX_RPM = 5000;
export const FAN_HIGH_THRESHOLD_RATIO = 0.8;
export const FAN_CLEAR_THRESHOLD_RATIO = 0.76;

export interface PowerProfileOption {
  id: PowerProfileId;
  label: string;
}

export const POWER_PROFILE_OPTIONS: readonly PowerProfileOption[] = [
  { id: "performance", label: "Performance" },
  { id: "balanced", label: "Balanced" },
  { id: "power-saver", label: "Power Saving" },
];

export type PowerModeAccent =
  | "amber"
  | "blue"
  | "light-green"
  | "muted";

export interface CpuMeterTheme {
  accent: PowerModeAccent;
  primary: string;
  secondary: string;
  leftDimDot: string;
  rightDimDot: string;
  hubFill: string;
  ambientBackground: string;
}

const CPU_METER_THEMES: Record<PowerModeAccent, CpuMeterTheme> = {
  // Exact Balanced-mode cyan/blue palette preserved pixel-for-pixel
  blue: {
    accent: "blue",
    primary: "#00d8ff",
    secondary: "#00b8ff",
    leftDimDot: "#3a8fa8",
    rightDimDot: "#4b6273",
    hubFill: "#08131a",
    ambientBackground:
      "radial-gradient(circle at center, rgba(0, 175, 240, 0.09) 0%, rgba(12, 15, 20, 0) 68%)",
  },
  // Performance mode: Acer Golden Amber illumination across arc, needle, center ring & glow
  amber: {
    accent: "amber",
    primary: "#E5A000",
    secondary: "#FFC247",
    leftDimDot: "#8F6A14",
    rightDimDot: "#52411B",
    hubFill: "#3A2A0A",
    ambientBackground:
      "radial-gradient(circle at center, rgba(229, 160, 0, 0.22) 0%, rgba(12, 15, 20, 0) 68%)",
  },
  // Power Saving mode: soft light-green illumination across active meter elements
  "light-green": {
    accent: "light-green",
    primary: "#4ade80",
    secondary: "#22c55e",
    leftDimDot: "#3d8259",
    rightDimDot: "#3e594a",
    hubFill: "#08160e",
    ambientBackground:
      "radial-gradient(circle at center, rgba(74, 222, 128, 0.09) 0%, rgba(12, 15, 20, 0) 68%)",
  },
  // Unavailable / unknown profile
  muted: {
    accent: "muted",
    primary: "#64748b",
    secondary: "#475569",
    leftDimDot: "#475569",
    rightDimDot: "#334155",
    hubFill: "#0d1117",
    ambientBackground:
      "radial-gradient(circle at center, rgba(100, 116, 139, 0.06) 0%, rgba(12, 15, 20, 0) 68%)",
  },
};

export function getCpuMeterTheme(accent: PowerModeAccent): CpuMeterTheme {
  return CPU_METER_THEMES[accent] ?? CPU_METER_THEMES.blue;
}

export interface PowerModeVisualState {
  accent: PowerModeAccent;
  effectiveMode: PowerProfileId | "degraded-performance" | "unknown" | "unavailable";
  hairlineClass: string;
  chevronClass: string;
  degradedReasonLabel: string | null;
  holdSummary: string | null;
}

export function mapUxfLabelToProfileId(label: string): PowerProfileId | null {
  switch (label.trim().toLowerCase()) {
    case "performance":
      return "performance";
    case "balanced":
    case "balance":
      return "balanced";
    case "power saving":
    case "power-saver":
    case "power_saver":
    case "powersaver":
      return "power-saver";
    default:
      return null;
  }
}

export function mapProfileIdToUxfLabel(id: string | null | undefined): string {
  switch (id) {
    case "performance":
      return "Performance";
    case "balanced":
      return "Balanced";
    case "power-saver":
      return "Power Saving";
    default:
      return "Unknown";
  }
}

export function formatPerformanceDegradedReason(
  raw: string | null | undefined
): string | null {
  if (!raw || !raw.trim()) {
    return null;
  }
  switch (raw.trim()) {
    case "lap-detected":
      return "Lap detected";
    case "high-operating-temperature":
      return "High operating temperature";
    default:
      return raw.trim();
  }
}

export function isPowerProfileOptionSupported(
  state: PowerProfileState | null,
  id: PowerProfileId
): boolean {
  if (!state || !state.available) {
    return false;
  }
  switch (id) {
    case "performance":
      return state.performanceSupported;
    case "balanced":
      return state.balancedSupported;
    case "power-saver":
      return state.powerSaverSupported;
  }
}

export function resolvePowerModeVisualState(
  state: PowerProfileState | null
): PowerModeVisualState {
  if (!state || !state.available) {
    return {
      accent: "muted",
      effectiveMode: "unavailable",
      hairlineClass: "from-[#262b36] via-[#374151]/55 to-[#262b36]",
      chevronClass: "text-[#6b7280]/75",
      degradedReasonLabel: null,
      holdSummary: null,
    };
  }

  const degradedReasonLabel = formatPerformanceDegradedReason(
    state.performanceDegraded
  );
  const firstHold = state.activeHolds[0] ?? null;
  const holdSummary = firstHold
    ? `${mapProfileIdToUxfLabel(firstHold.profile)} held${
        firstHold.reason ? `: ${firstHold.reason}` : ""
      }`
    : null;

  if (state.activeProfile === "performance") {
    if (!state.performanceSupported) {
      return {
        accent: "muted",
        effectiveMode: "unknown",
        hairlineClass: "from-[#262b36] via-[#374151]/55 to-[#262b36]",
        chevronClass: "text-[#6b7280]/75",
        degradedReasonLabel,
        holdSummary,
      };
    }
    if (degradedReasonLabel) {
      return {
        accent: "amber",
        effectiveMode: "degraded-performance",
        hairlineClass: "from-[#262b36] via-[#E5A000]/45 to-[#262b36]",
        chevronClass: "text-[#FFC247]/80",
        degradedReasonLabel,
        holdSummary,
      };
    }
    return {
      accent: "amber",
      effectiveMode: "performance",
      hairlineClass: "from-[#262b36] via-[#E5A000]/55 to-[#262b36]",
      chevronClass: "text-[#FFC247]/85",
      degradedReasonLabel: null,
      holdSummary,
    };
  }

  if (state.activeProfile === "balanced") {
    return {
      accent: "blue",
      effectiveMode: "balanced",
      // Retain exact Balanced-mode blue appearance
      hairlineClass: "from-[#262b36] via-[#00d8ff]/45 to-[#262b36]",
      chevronClass: "text-[#00d8ff]/75",
      degradedReasonLabel,
      holdSummary,
    };
  }

  if (state.activeProfile === "power-saver") {
    return {
      accent: "light-green",
      effectiveMode: "power-saver",
      hairlineClass: "from-[#262b36] via-[#4ade80]/45 to-[#262b36]",
      chevronClass: "text-[#86efac]/85",
      degradedReasonLabel,
      holdSummary,
    };
  }

  return {
    accent: "muted",
    effectiveMode: "unknown",
    hairlineClass: "from-[#262b36] via-[#374151]/55 to-[#262b36]",
    chevronClass: "text-[#6b7280]/75",
    degradedReasonLabel,
    holdSummary,
  };
}

export function getPowerPillClassName(params: {
  id: PowerProfileId;
  available: boolean;
  supported: boolean;
  isActive: boolean;
  isDegradedPerformance: boolean;
}): string {
  const { id, available, supported, isActive, isDegradedPerformance } = params;

  if (!available || !supported) {
    if (id === "balanced" && !available) {
      return "pointer-events-none -skew-x-12 cursor-not-allowed border border-[#1f2630] bg-[#0b0e13] px-3.5 py-0.5 text-[#757e8c] opacity-55";
    }
    return "pointer-events-none -skew-x-12 cursor-not-allowed px-3.5 py-0.5 text-[#757e8c] opacity-45";
  }

  if (isActive) {
    if (id === "performance") {
      if (isDegradedPerformance) {
        return "-skew-x-12 border border-[#E5A000]/70 bg-[#3A2A0A] px-3.5 py-0.5 font-medium text-[#FFC247] shadow-[0_0_12px_rgba(229,160,0,0.28)] transition-all duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FFC247]";
      }
      return "-skew-x-12 bg-[#E5A000] px-3.5 py-0.5 font-medium text-[#0a0c10] shadow-[0_0_14px_rgba(229,160,0,0.45)] transition-all duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FFC247]";
    }
    if (id === "balanced") {
      // Exact existing blue pill styling
      return "-skew-x-12 bg-[#00b8ff] px-3.5 py-0.5 font-medium text-[#0a0c10] shadow-[0_0_14px_rgba(0,184,255,0.4)] transition-all duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff]";
    }
    if (id === "power-saver") {
      return "-skew-x-12 bg-[#4ade80] px-3.5 py-0.5 font-medium text-[#0a0c10] shadow-[0_0_14px_rgba(74,222,128,0.38)] transition-all duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#86efac]";
    }
  }

  const hoverClass =
    id === "performance"
      ? isDegradedPerformance
        ? "text-[#E5A000]/80 hover:bg-[#3A2A0A]/75 hover:text-[#FFC247]"
        : "text-[#94a3b8] hover:bg-[#E5A000]/14 hover:text-[#FFC247]"
      : id === "balanced"
        ? "text-[#94a3b8] hover:bg-[#00d8ff]/10 hover:text-[#7dd3fc]"
        : "text-[#94a3b8] hover:bg-[#4ade80]/12 hover:text-[#86efac]";

  return `-skew-x-12 cursor-pointer px-3.5 py-0.5 font-medium transition-all duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff] ${hoverClass}`;
}

export function updateThresholdWarningState(
  value: number | null | undefined,
  wasWarning: boolean,
  triggerThreshold: number,
  clearThreshold: number
): boolean {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0) {
    return false;
  }
  if (wasWarning) {
    return value >= clearThreshold;
  }
  return value >= triggerThreshold;
}

export function evaluateMemoryWarning(
  ramPercent: number | null | undefined,
  wasWarning: boolean
): boolean {
  return updateThresholdWarningState(
    ramPercent,
    wasWarning,
    MEMORY_HIGH_THRESHOLD_PCT,
    MEMORY_CLEAR_THRESHOLD_PCT
  );
}

export function evaluateStorageWarning(
  diskPercent: number | null | undefined,
  wasWarning: boolean
): boolean {
  return updateThresholdWarningState(
    diskPercent,
    wasWarning,
    STORAGE_HIGH_THRESHOLD_PCT,
    STORAGE_CLEAR_THRESHOLD_PCT
  );
}

export interface FanIndicatorEvaluation {
  available: boolean;
  percent: number | null;
  highActivity: boolean;
}

export function evaluateFanIndicator(
  rpm: number | null | undefined,
  wasHighActivity: boolean,
  maxRpm: number | null | undefined = HARDWARE_FAN_MAX_RPM
): FanIndicatorEvaluation {
  if (rpm === null || rpm === undefined || !Number.isFinite(rpm) || rpm < 0) {
    return {
      available: false,
      percent: null,
      highActivity: false,
    };
  }

  if (maxRpm === null || maxRpm === undefined || !Number.isFinite(maxRpm) || maxRpm <= 0) {
    // Do not invent an inaccurate percentage or warning if supported max RPM is unknown.
    return {
      available: true,
      percent: null,
      highActivity: false,
    };
  }

  const percent = Math.min(100, Math.round((rpm / maxRpm) * 100));
  const triggerRpm = maxRpm * FAN_HIGH_THRESHOLD_RATIO;
  const clearRpm = maxRpm * FAN_CLEAR_THRESHOLD_RATIO;

  const highActivity = updateThresholdWarningState(
    rpm,
    wasHighActivity,
    triggerRpm,
    clearRpm
  );

  return {
    available: true,
    percent,
    highActivity,
  };
}
