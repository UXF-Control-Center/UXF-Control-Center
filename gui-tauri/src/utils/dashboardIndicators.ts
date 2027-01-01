import type {
  BackendCapabilities,
  FanStatus,
  PowerProfileId,
  PowerProfileState,
} from "../types/system";

export type UiThemeMode = "dark" | "light";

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

const CPU_METER_THEMES_DARK: Record<PowerModeAccent, CpuMeterTheme> = {
  // Exact Balanced-mode cyan/blue palette preserved pixel-for-pixel on AMOLED
  blue: {
    accent: "blue",
    primary: "#00d8ff",
    secondary: "#00b8ff",
    leftDimDot: "#3a8fa8",
    rightDimDot: "#4b6273",
    hubFill: "#08131a",
    ambientBackground:
      "radial-gradient(circle at center, rgba(0, 175, 240, 0.11) 0%, rgba(0, 0, 0, 0) 68%)",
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
      "radial-gradient(circle at center, rgba(229, 160, 0, 0.22) 0%, rgba(0, 0, 0, 0) 68%)",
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
      "radial-gradient(circle at center, rgba(74, 222, 128, 0.1) 0%, rgba(0, 0, 0, 0) 68%)",
  },
  // Unavailable / unknown profile
  muted: {
    accent: "muted",
    primary: "#64748b",
    secondary: "#475569",
    leftDimDot: "#475569",
    rightDimDot: "#334155",
    hubFill: "#080a0d",
    ambientBackground:
      "radial-gradient(circle at center, rgba(100, 116, 139, 0.06) 0%, rgba(0, 0, 0, 0) 68%)",
  },
};

const CPU_METER_THEMES_LIGHT: Record<PowerModeAccent, CpuMeterTheme> = {
  blue: {
    accent: "blue",
    primary: "#0284c7",
    secondary: "#0ea5e9",
    leftDimDot: "#64748b",
    rightDimDot: "#cbd5e1",
    hubFill: "#e0f2fe",
    ambientBackground:
      "radial-gradient(circle at center, rgba(14, 165, 233, 0.09) 0%, rgba(255, 255, 255, 0) 68%)",
  },
  amber: {
    accent: "amber",
    primary: "#E5A000",
    secondary: "#F59E0B",
    leftDimDot: "#B45309",
    rightDimDot: "#D1D5DB",
    hubFill: "#FEF3C7",
    ambientBackground:
      "radial-gradient(circle at center, rgba(229, 160, 0, 0.14) 0%, rgba(255, 255, 255, 0) 68%)",
  },
  "light-green": {
    accent: "light-green",
    primary: "#16a34a",
    secondary: "#22c55e",
    leftDimDot: "#4d7c0f",
    rightDimDot: "#cbd5e1",
    hubFill: "#dcfce7",
    ambientBackground:
      "radial-gradient(circle at center, rgba(34, 197, 94, 0.1) 0%, rgba(255, 255, 255, 0) 68%)",
  },
  muted: {
    accent: "muted",
    primary: "#64748b",
    secondary: "#475569",
    leftDimDot: "#64748b",
    rightDimDot: "#cbd5e1",
    hubFill: "#f1f5f9",
    ambientBackground:
      "radial-gradient(circle at center, rgba(100, 116, 139, 0.06) 0%, rgba(255, 255, 255, 0) 68%)",
  },
};

export function getCpuMeterTheme(
  accent: PowerModeAccent,
  uiTheme: UiThemeMode = "dark"
): CpuMeterTheme {
  const table = uiTheme === "light" ? CPU_METER_THEMES_LIGHT : CPU_METER_THEMES_DARK;
  return table[accent] ?? table.blue;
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
  state: PowerProfileState | null,
  uiTheme: UiThemeMode = "dark"
): PowerModeVisualState {
  const edge = uiTheme === "light" ? "#d1d5db" : "#222731";

  if (!state || !state.available) {
    return {
      accent: "muted",
      effectiveMode: "unavailable",
      hairlineClass:
        uiTheme === "light"
          ? "from-[#d1d5db] via-[#9ca3af]/70 to-[#d1d5db]"
          : "from-[#222731] via-[#374151]/55 to-[#222731]",
      chevronClass: uiTheme === "light" ? "text-[#6b7280]" : "text-[#6b7280]/75",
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
        hairlineClass:
          uiTheme === "light"
            ? "from-[#d1d5db] via-[#9ca3af]/70 to-[#d1d5db]"
            : "from-[#222731] via-[#374151]/55 to-[#222731]",
        chevronClass: uiTheme === "light" ? "text-[#6b7280]" : "text-[#6b7280]/75",
        degradedReasonLabel,
        holdSummary,
      };
    }
    if (degradedReasonLabel) {
      return {
        accent: "amber",
        effectiveMode: "degraded-performance",
        hairlineClass:
          uiTheme === "light"
            ? `from-[${edge}] via-[#E5A000]/75 to-[${edge}]`
            : "from-[#222731] via-[#E5A000]/45 to-[#222731]",
        chevronClass: uiTheme === "light" ? "text-[#D97706]" : "text-[#FFC247]/80",
        degradedReasonLabel,
        holdSummary,
      };
    }
    return {
      accent: "amber",
      effectiveMode: "performance",
      hairlineClass:
        uiTheme === "light"
          ? "from-[#d1d5db] via-[#E5A000]/80 to-[#d1d5db]"
          : "from-[#222731] via-[#E5A000]/60 to-[#222731]",
      chevronClass: uiTheme === "light" ? "text-[#D97706]" : "text-[#FFC247]/85",
      degradedReasonLabel: null,
      holdSummary,
    };
  }

  if (state.activeProfile === "balanced") {
    return {
      accent: "blue",
      effectiveMode: "balanced",
      // Retain exact Balanced-mode blue appearance
      hairlineClass:
        uiTheme === "light"
          ? "from-[#d1d5db] via-[#0284c7]/75 to-[#d1d5db]"
          : "from-[#222731] via-[#00d8ff]/45 to-[#222731]",
      chevronClass: uiTheme === "light" ? "text-[#0284c7]" : "text-[#00d8ff]/75",
      degradedReasonLabel,
      holdSummary,
    };
  }

  if (state.activeProfile === "power-saver") {
    return {
      accent: "light-green",
      effectiveMode: "power-saver",
      hairlineClass:
        uiTheme === "light"
          ? "from-[#d1d5db] via-[#16a34a]/75 to-[#d1d5db]"
          : "from-[#222731] via-[#4ade80]/45 to-[#222731]",
      chevronClass: uiTheme === "light" ? "text-[#16a34a]" : "text-[#86efac]/85",
      degradedReasonLabel,
      holdSummary,
    };
  }

  return {
    accent: "muted",
    effectiveMode: "unknown",
    hairlineClass:
      uiTheme === "light"
        ? "from-[#d1d5db] via-[#9ca3af]/70 to-[#d1d5db]"
        : "from-[#222731] via-[#374151]/55 to-[#222731]",
    chevronClass: uiTheme === "light" ? "text-[#6b7280]" : "text-[#6b7280]/75",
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
  uiTheme?: UiThemeMode;
}): string {
  const {
    id,
    available,
    supported,
    isActive,
    isDegradedPerformance,
    uiTheme = "dark",
  } = params;

  if (!available || !supported) {
    if (id === "balanced" && !available) {
      return uiTheme === "light"
        ? "pointer-events-none -skew-x-12 cursor-not-allowed border border-[#d1d5db] bg-[#f8fafc] px-4 py-1 text-[13px] text-[#6b7280] opacity-60 xl:px-5 xl:py-1.5 xl:text-[13.5px]"
        : "pointer-events-none -skew-x-12 cursor-not-allowed border border-[#1f2630] bg-[#000000] px-4 py-1 text-[13px] text-[#757e8c] opacity-55 xl:px-5 xl:py-1.5 xl:text-[13.5px]";
    }
    return uiTheme === "light"
      ? "pointer-events-none -skew-x-12 cursor-not-allowed px-4 py-1 text-[13px] text-[#9ca3af] opacity-60 xl:px-5 xl:py-1.5 xl:text-[13.5px]"
      : "pointer-events-none -skew-x-12 cursor-not-allowed px-4 py-1 text-[13px] text-[#757e8c] opacity-45 xl:px-5 xl:py-1.5 xl:text-[13.5px]";
  }

  if (isActive) {
    if (id === "performance") {
      if (isDegradedPerformance) {
        return uiTheme === "light"
          ? "-skew-x-12 border border-[#D97706] bg-[#FEF3C7] px-4 py-1 text-[13px] font-medium text-[#92400E] transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A000] xl:px-5 xl:py-1.5 xl:text-[13.5px]"
          : "-skew-x-12 border border-[#E5A000]/70 bg-[#3A2A0A] px-4 py-1 text-[13px] font-medium text-[#FFC247] transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FFC247] xl:px-5 xl:py-1.5 xl:text-[13.5px]";
      }
      return uiTheme === "light"
        ? "-skew-x-12 bg-[#E5A000] px-4 py-1 text-[13px] font-semibold text-white transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A000] xl:px-5 xl:py-1.5 xl:text-[13.5px]"
        : "-skew-x-12 bg-[#E5A000] px-4 py-1 text-[13px] font-semibold text-[#0a0c10] transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FFC247] xl:px-5 xl:py-1.5 xl:text-[13.5px]";
    }
    if (id === "balanced") {
      return uiTheme === "light"
        ? "-skew-x-12 bg-[#0284c7] px-4 py-1 text-[13px] font-semibold text-white transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0284c7] xl:px-5 xl:py-1.5 xl:text-[13.5px]"
        : "-skew-x-12 bg-[#00b8ff] px-4 py-1 text-[13px] font-semibold text-[#0a0c10] transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff] xl:px-5 xl:py-1.5 xl:text-[13.5px]";
    }
    if (id === "power-saver") {
      return uiTheme === "light"
        ? "-skew-x-12 bg-[#16a34a] px-4 py-1 text-[13px] font-semibold text-white transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#16a34a] xl:px-5 xl:py-1.5 xl:text-[13.5px]"
        : "-skew-x-12 bg-[#4ade80] px-4 py-1 text-[13px] font-semibold text-[#0a0c10] transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#86efac] xl:px-5 xl:py-1.5 xl:text-[13.5px]";
    }
  }

  const hoverClass =
    uiTheme === "light"
      ? id === "performance"
        ? isDegradedPerformance
          ? "text-[#B45309] hover:bg-[#FEF3C7] hover:text-[#92400E]"
          : "text-[#4b5563] hover:bg-[#FEF3C7] hover:text-[#B45309]"
        : id === "balanced"
          ? "text-[#4b5563] hover:bg-[#e0f2fe] hover:text-[#0369a1]"
          : "text-[#4b5563] hover:bg-[#dcfce7] hover:text-[#15803d]"
      : id === "performance"
        ? isDegradedPerformance
          ? "text-[#E5A000]/80 hover:bg-[#3A2A0A]/75 hover:text-[#FFC247]"
          : "text-[#94a3b8] hover:bg-[#E5A000]/14 hover:text-[#FFC247]"
        : id === "balanced"
          ? "text-[#94a3b8] hover:bg-[#00d8ff]/10 hover:text-[#7dd3fc]"
          : "text-[#94a3b8] hover:bg-[#4ade80]/12 hover:text-[#86efac]";

  return `-skew-x-12 cursor-pointer px-4 py-1 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 ease-[var(--uxf-ease-out)] active:translate-y-px focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00d8ff] xl:px-5 xl:py-1.5 xl:text-[13.5px] ${hoverClass}`;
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

export interface CapabilityBadgeInfo {
  label: string;
  tone: "ok" | "warn" | "fail";
  reason: string | null;
}

export function describeFanCapabilityStatus(
  fanStatus: FanStatus,
  capabilities: BackendCapabilities | null
): CapabilityBadgeInfo {
  if (fanStatus.daemonConnected) {
    return { label: "Daemon Online", tone: "ok", reason: null };
  }
  if (capabilities?.userspaceMode) {
    return {
      label: "Userspace Mode",
      tone: "warn",
      reason:
        capabilities.fanControl.reason ??
        "Fan & RGB controls require Acer DKMS modules (/dev/acer_io)",
    };
  }
  return {
    label: "Daemon Offline",
    tone: "fail",
    reason: fanStatus.error ?? "uxf-control-daemon.service unreachable",
  };
}
