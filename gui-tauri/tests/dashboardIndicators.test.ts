import assert from "node:assert/strict";
import test from "node:test";
import {
  describeFanCapabilityStatus,
  evaluateFanIndicator,
  evaluateMemoryWarning,
  evaluateStorageWarning,
  getCpuMeterTheme,
  getPowerPillClassName,
  HARDWARE_FAN_MAX_RPM,
  isPowerProfileOptionSupported,
  mapProfileIdToUxfLabel,
  mapUxfLabelToProfileId,
  POWER_PROFILE_OPTIONS,
  resolvePowerModeVisualState,
} from "../src/utils/dashboardIndicators.ts";
import type { PowerProfileState } from "../src/types/system.ts";

function makeState(overrides: Partial<PowerProfileState> = {}): PowerProfileState {
  return {
    available: true,
    activeProfile: "balanced",
    availableProfiles: ["power-saver", "balanced", "performance"],
    performanceSupported: true,
    balancedSupported: true,
    powerSaverSupported: true,
    performanceDegraded: null,
    activeHolds: [],
    backend: "upower-power-profiles",
    error: null,
    ...overrides,
  };
}

test("maps UXF power mode labels and system D-Bus profile IDs correctly", () => {
  assert.equal(POWER_PROFILE_OPTIONS.length, 3);
  assert.equal(mapUxfLabelToProfileId("Performance"), "performance");
  assert.equal(mapUxfLabelToProfileId("Balanced"), "balanced");
  assert.equal(mapUxfLabelToProfileId("Power Saving"), "power-saver");
  assert.equal(mapUxfLabelToProfileId("Unknown"), null);

  assert.equal(mapProfileIdToUxfLabel("performance"), "Performance");
  assert.equal(mapProfileIdToUxfLabel("balanced"), "Balanced");
  assert.equal(mapProfileIdToUxfLabel("power-saver"), "Power Saving");
});

test("maps active system profile to Golden Amber / existing Blue / Light Green indicator accents", () => {
  const perfVisual = resolvePowerModeVisualState(makeState({ activeProfile: "performance" }));
  assert.equal(perfVisual.accent, "amber");
  assert.equal(perfVisual.effectiveMode, "performance");
  assert.match(perfVisual.hairlineClass, /#E5A000/);

  const balVisual = resolvePowerModeVisualState(makeState({ activeProfile: "balanced" }));
  assert.equal(balVisual.accent, "blue");
  assert.equal(balVisual.effectiveMode, "balanced");
  assert.match(balVisual.hairlineClass, /#00d8ff/);

  const saverVisual = resolvePowerModeVisualState(makeState({ activeProfile: "power-saver" }));
  assert.equal(saverVisual.accent, "light-green");
  assert.equal(saverVisual.effectiveMode, "power-saver");
  assert.match(saverVisual.hairlineClass, /#4ade80/);

  // Verify pill styling retains exact Balanced blue, Golden Amber performance, Light Green power saving
  assert.match(
    getPowerPillClassName({
      id: "balanced",
      available: true,
      supported: true,
      isActive: true,
      isDegradedPerformance: false,
    }),
    /bg-\[#00b8ff\]/
  );
  assert.match(
    getPowerPillClassName({
      id: "performance",
      available: true,
      supported: true,
      isActive: true,
      isDegradedPerformance: false,
    }),
    /bg-\[#E5A000\]/
  );
  assert.match(
    getPowerPillClassName({
      id: "power-saver",
      available: true,
      supported: true,
      isActive: true,
      isDegradedPerformance: false,
    }),
    /bg-\[#4ade80\]/
  );
});

test("handles unsupported or degraded Performance without falsely marking Performance active", () => {
  const unsupported = makeState({
    activeProfile: "performance",
    availableProfiles: ["power-saver", "balanced"],
    performanceSupported: false,
  });
  assert.equal(isPowerProfileOptionSupported(unsupported, "performance"), false);
  assert.equal(isPowerProfileOptionSupported(unsupported, "balanced"), true);
  assert.equal(resolvePowerModeVisualState(unsupported).accent, "muted");

  const degraded = makeState({
    activeProfile: "performance",
    performanceDegraded: "high-operating-temperature",
  });
  const degradedVisual = resolvePowerModeVisualState(degraded);
  assert.equal(degradedVisual.effectiveMode, "degraded-performance");
  assert.equal(degradedVisual.accent, "amber");
  assert.equal(degradedVisual.degradedReasonLabel, "High operating temperature");
});

test("handles unavailable D-Bus service cleanly without active colors", () => {
  const unavail = makeState({
    available: false,
    activeProfile: null,
    availableProfiles: [],
    performanceSupported: false,
    balancedSupported: false,
    powerSaverSupported: false,
    backend: "unavailable",
    error: "ServiceUnknown",
  });
  assert.equal(resolvePowerModeVisualState(unavail).accent, "muted");
  assert.equal(resolvePowerModeVisualState(null).accent, "muted");
  assert.equal(isPowerProfileOptionSupported(unavail, "balanced"), false);
});

test("Memory and Storage usage thresholds trigger Golden Amber at >=85% and restore below 82% with hysteresis", () => {
  // Normal usage stays false
  assert.equal(evaluateMemoryWarning(45, false), false);
  assert.equal(evaluateMemoryWarning(84.9, false), false);
  // Threshold crossed
  assert.equal(evaluateMemoryWarning(85.0, false), true);
  // Hysteresis prevents flicker at 83%..84.9%
  assert.equal(evaluateMemoryWarning(83.5, true), true);
  assert.equal(evaluateMemoryWarning(82.0, true), true);
  // Drops back to normal color below 82%
  assert.equal(evaluateMemoryWarning(81.9, true), false);

  // Storage matches identical 85% / 82% rules
  assert.equal(evaluateStorageWarning(70, false), false);
  assert.equal(evaluateStorageWarning(85, false), true);
  assert.equal(evaluateStorageWarning(83, true), true);
  assert.equal(evaluateStorageWarning(81, true), false);

  // Unavailable telemetry must never trigger 0% active or warning
  assert.equal(evaluateMemoryWarning(null, true), false);
  assert.equal(evaluateMemoryWarning(undefined, false), false);
  assert.equal(evaluateStorageWarning(NaN, true), false);
});

test("Fan Speed RPM threshold triggers Golden Amber at >=80% of 5000 RPM (4000 RPM) and handles missing data", () => {
  assert.equal(HARDWARE_FAN_MAX_RPM, 5000);

  const normalFan = evaluateFanIndicator(2200, false, 5000);
  assert.deepEqual(normalFan, { available: true, percent: 44, highActivity: false });

  const justBelow = evaluateFanIndicator(3999, false, 5000);
  assert.equal(justBelow.highActivity, false);

  const highFan = evaluateFanIndicator(4000, false, 5000);
  assert.deepEqual(highFan, { available: true, percent: 80, highActivity: true });

  // Hysteresis holds between 3800 and 3999 RPM once high
  const hysteresisHold = evaluateFanIndicator(3850, true, 5000);
  assert.equal(hysteresisHold.highActivity, true);

  // Drops below 3800 RPM restores normal color
  const restored = evaluateFanIndicator(3790, true, 5000);
  assert.equal(restored.highActivity, false);

  // Missing telemetry -> unavailable, never warning
  assert.deepEqual(evaluateFanIndicator(null, true, 5000), {
    available: false,
    percent: null,
    highActivity: false,
  });

  // Unknown max RPM -> normal state without inventing inaccurate percentage
  assert.deepEqual(evaluateFanIndicator(2500, false, null), {
    available: true,
    percent: null,
    highActivity: false,
  });
});

test("CPU meter theme follows Performance (Golden Amber), Balanced (existing cyan/blue), and Power Saving (light green)", () => {
  const perfTheme = getCpuMeterTheme(
    resolvePowerModeVisualState(makeState({ activeProfile: "performance" })).accent
  );
  assert.equal(perfTheme.primary, "#E5A000");
  assert.equal(perfTheme.secondary, "#FFC247");
  assert.equal(perfTheme.hubFill, "#3A2A0A");
  assert.match(perfTheme.ambientBackground, /229,\s*160,\s*0/);

  const balTheme = getCpuMeterTheme(
    resolvePowerModeVisualState(makeState({ activeProfile: "balanced" })).accent
  );
  // Balanced keeps exact original cyan/blue meter appearance
  assert.equal(balTheme.primary, "#00d8ff");
  assert.equal(balTheme.secondary, "#00b8ff");
  assert.equal(balTheme.leftDimDot, "#3a8fa8");
  assert.equal(balTheme.hubFill, "#08131a");

  const saverTheme = getCpuMeterTheme(
    resolvePowerModeVisualState(makeState({ activeProfile: "power-saver" })).accent
  );
  assert.equal(saverTheme.primary, "#4ade80");
  assert.equal(saverTheme.secondary, "#22c55e");
  assert.match(saverTheme.ambientBackground, /74,\s*222,\s*128/);
});

test("describeFanCapabilityStatus distinguishes Userspace Mode from Daemon Offline", () => {
  const disconnectedFan = {
    mode: "unavailable" as const,
    daemonConnected: false,
    daemonVersion: null,
    error: "Unavailable without Acer DKMS modules (/dev/acer_io absent)",
  };
  const userspaceBadge = describeFanCapabilityStatus(disconnectedFan, {
    userspaceMode: true,
    acerDkmsAvailable: false,
    nvidiaAvailable: true,
    performanceModes: { support: "full", available: true, backend: "UPower", reason: null },
    displayBrightness: { support: "full", available: true, backend: "Mutter", reason: null },
    desktopControls: { support: "full", available: true, backend: "GNOME", reason: null },
    batteryTelemetry: { support: "full", available: true, backend: "sysfs", reason: null },
    thermalTelemetry: { support: "full", available: true, backend: "hwmon", reason: null },
    nvidiaTelemetry: { support: "full", available: true, backend: "NVML", reason: null },
    preferences: { support: "partial", available: true, backend: "GNOME", reason: "No EC switches" },
    keyboardBacklight: { support: "unavailable", available: false, backend: "DKMS", reason: "No rgb:kbd_backlight" },
    fanControl: { support: "unavailable", available: false, backend: "DKMS", reason: "No /dev/acer_io" },
    flexicharger: { support: "unavailable", available: false, backend: "DKMS", reason: "No /dev/acer_io" },
  });
  assert.equal(userspaceBadge.label, "Userspace Mode");
  assert.equal(userspaceBadge.tone, "warn");
  assert.equal(userspaceBadge.reason, "No /dev/acer_io");

  const offlineBadge = describeFanCapabilityStatus(disconnectedFan, null);
  assert.equal(offlineBadge.label, "Daemon Offline");
  assert.equal(offlineBadge.tone, "fail");
});

