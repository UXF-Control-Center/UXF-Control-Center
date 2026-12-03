import test from "node:test";
import assert from "node:assert/strict";

import {
  getCpuMeterTheme,
  getPowerPillClassName,
} from "../src/utils/dashboardIndicators.ts";
import { buildKeyboardCssVars } from "../src/utils/keyboardAnimation.ts";
import {
  ACCENT_STORAGE_KEY,
  ACCENT_THEMES,
  SHOW_SPLASH_STORAGE_KEY,
  SYSTEM_HEADER_COLLAPSED_KEY,
  THEME_STORAGE_KEY,
  parseStoredAccent,
  parseStoredTheme,
  readInitialAccent,
  readInitialShowSplash,
  readInitialSystemHeaderCollapsed,
  readInitialTheme,
} from "../src/utils/themeStorage.ts";

test("parseStoredTheme normalizes valid values and rejects unknown inputs", () => {
  assert.equal(parseStoredTheme("dark"), "dark");
  assert.equal(parseStoredTheme("light"), "light");
  assert.equal(parseStoredTheme("  LIGHT \n"), "light");
  assert.equal(parseStoredTheme("Dark"), "dark");
  assert.equal(parseStoredTheme("amoled"), null);
  assert.equal(parseStoredTheme(""), null);
  assert.equal(parseStoredTheme(null), null);
  assert.equal(parseStoredTheme(undefined), null);
});

test("readInitialTheme reads persisted storage or defaults to dark", () => {
  assert.equal(
    readInitialTheme({
      getItem: (key) => (key === THEME_STORAGE_KEY ? "light" : null),
    }),
    "light"
  );
  assert.equal(
    readInitialTheme({
      getItem: () => "invalid",
    }),
    "dark"
  );
  assert.equal(
    readInitialTheme({
      getItem: () => {
        throw new Error("storage blocked");
      },
    }),
    "dark"
  );
});

test("getCpuMeterTheme preserves Golden Amber/Blue/Green accents in Dark and Light modes", () => {
  const darkPerf = getCpuMeterTheme("amber", "dark");
  assert.equal(darkPerf.primary, "#E5A000");
  assert.equal(darkPerf.hubFill, "#3A2A0A");
  assert.match(darkPerf.ambientBackground, /rgba\(0,\s*0,\s*0,\s*0\)/);

  const lightPerf = getCpuMeterTheme("amber", "light");
  assert.equal(lightPerf.primary, "#E5A000");
  assert.equal(lightPerf.hubFill, "#FEF3C7");
  assert.equal(lightPerf.rightDimDot, "#D1D5DB");
  assert.match(lightPerf.ambientBackground, /rgba\(255,\s*255,\s*255,\s*0\)/);

  const lightBalanced = getCpuMeterTheme("blue", "light");
  assert.equal(lightBalanced.primary, "#0284c7");

  const lightSaver = getCpuMeterTheme("light-green", "light");
  assert.equal(lightSaver.primary, "#16a34a");
});

test("getPowerPillClassName styles active and disabled pills cleanly per UI theme", () => {
  const lightPerfActive = getPowerPillClassName({
    id: "performance",
    available: true,
    supported: true,
    isActive: true,
    isDegradedPerformance: false,
    uiTheme: "light",
  });
  assert.match(lightPerfActive, /bg-\[#E5A000\]/);
  assert.match(lightPerfActive, /text-white/);

  const lightUnavailableBalanced = getPowerPillClassName({
    id: "balanced",
    available: false,
    supported: true,
    isActive: false,
    isDegradedPerformance: false,
    uiTheme: "light",
  });
  assert.match(lightUnavailableBalanced, /bg-\[#f8fafc\]/);

  const darkUnavailableBalanced = getPowerPillClassName({
    id: "balanced",
    available: false,
    supported: true,
    isActive: false,
    isDegradedPerformance: false,
    uiTheme: "dark",
  });
  assert.match(darkUnavailableBalanced, /bg-\[#000000\]/);
});

test("buildKeyboardCssVars adapts keycaps and wheel surfaces for Dark AMOLED and Light Mode", () => {
  const litFrame = {
    rgb: [255, 160, 0] as [number, number, number],
    effectiveRaw: 255,
    levelFactor: 1,
    isLit: true,
    animating: false,
  };
  const offFrame = {
    rgb: [255, 160, 0] as [number, number, number],
    effectiveRaw: 0,
    levelFactor: 0,
    isLit: false,
    animating: false,
  };

  const darkLit = buildKeyboardCssVars(litFrame, "dark");
  assert.equal(darkLit["--uxf-ray-color"], "rgb(255, 160, 0)");
  assert.match(darkLit["--uxf-wheel-bg"], /rgba\(0,\s*0,\s*0,\s*0\)/);

  const lightLit = buildKeyboardCssVars(litFrame, "light");
  assert.equal(lightLit["--uxf-ray-color"], "rgb(173, 109, 0)");
  assert.match(lightLit["--uxf-kbd-key-bg"], /rgba\(255,\s*255,\s*255,\s*0\.98\)/);

  const lightOff = buildKeyboardCssVars(offFrame, "light");
  assert.equal(lightOff["--uxf-kbd-text"], "#475569");
  assert.equal(lightOff["--uxf-ray-color"], "#cbd5e1");
});

test("accent theme, splash, and system header collapse storage helpers parse and default safely", () => {
  assert.equal(ACCENT_THEMES.length, 4);
  assert.deepEqual(
    ACCENT_THEMES.map((t) => [t.id, t.hexDark, t.hexLightText]),
    [
      ["lime", "#9BF000", "#5E9A00"],
      ["pink", "#FF4F9A", "#D6246E"],
      ["synthwave", "#B967FF", "#7B3FE4"],
      ["cyan", "#4DD8FF", "#0A8CB5"],
    ]
  );

  assert.equal(parseStoredAccent("PINK"), "pink");
  assert.equal(parseStoredAccent("synthwave"), "synthwave");
  assert.equal(parseStoredAccent("cyan"), "cyan");
  assert.equal(parseStoredAccent("unknown"), null);

  assert.equal(
    readInitialAccent({
      getItem: (k) => (k === ACCENT_STORAGE_KEY ? "synthwave" : null),
    }),
    "synthwave"
  );
  assert.equal(readInitialAccent({ getItem: () => "invalid" }), "lime");

  assert.equal(readInitialShowSplash({ getItem: () => null }), true);
  assert.equal(
    readInitialShowSplash({
      getItem: (k) => (k === SHOW_SPLASH_STORAGE_KEY ? "false" : null),
    }),
    false
  );

  assert.equal(readInitialSystemHeaderCollapsed({ getItem: () => null }), false);
  assert.equal(
    readInitialSystemHeaderCollapsed({
      getItem: (k) => (k === SYSTEM_HEADER_COLLAPSED_KEY ? "true" : null),
    }),
    true
  );
});
