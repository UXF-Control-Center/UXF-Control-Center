import test from "node:test";
import assert from "node:assert/strict";

import {
  hasSystemHealthFailure,
  isMascotWorried,
  resolveDisplayedMascotEmotion,
  resolveGlobalMascotEmotion,
  shouldApplyGlobalMascotHop,
} from "../src/utils/mascotState.ts";
import type { SystemHealthReport } from "../src/types/health.ts";

function makeHealthyReport(): SystemHealthReport {
  return {
    overall_status: "passed",
    hardware_model: "Acer Aspire A715-79G",
    hardware_compatible: true,
    kernel_version: "7.3.6-300.fc45.x86_64",
    checked_at_ms: 1796290000000,
    healthy_count: 6,
    total_count: 6,
    daemon_version: "2.0.2",
    daemon_pid: 1036,
    acpi_interface: "acer_acpi (/dev/acer_io)",
    subsystems: [
      { id: "hardware", title: "Hardware Detection", status: "passed", status_label: "PASSED", description: "ok" },
      { id: "acpi_backend", title: "Acer ACPI Backend", status: "passed", status_label: "ACTIVE", description: "ok" },
      { id: "dkms", title: "DKMS Module Status", status: "passed", status_label: "LOADED", description: "ok" },
      { id: "daemon_dbus", title: "Daemon & D-Bus", status: "passed", status_label: "CONNECTED", description: "ok" },
      { id: "services", title: "System Services", status: "passed", status_label: "RUNNING", description: "ok" },
      { id: "drivers", title: "Driver Compatibility", status: "passed", status_label: "COMPATIBLE", description: "ok" },
    ],
    items: [],
  };
}

test("hasSystemHealthFailure returns false when all 6 subsystems pass and true on genuine failures", () => {
  const healthy = makeHealthyReport();
  assert.equal(hasSystemHealthFailure(healthy), false);
  assert.equal(hasSystemHealthFailure(null), false);
  assert.equal(hasSystemHealthFailure(undefined), false);

  const warningOnly: SystemHealthReport = {
    ...healthy,
    overall_status: "warning",
    subsystems: healthy.subsystems.map((s, idx) =>
      idx === 0 ? { ...s, status: "warning", status_label: "WARN" } : s
    ),
  };
  assert.equal(hasSystemHealthFailure(warningOnly), false);

  const failedOverall: SystemHealthReport = {
    ...healthy,
    overall_status: "failed",
    healthy_count: 5,
  };
  assert.equal(hasSystemHealthFailure(failedOverall), true);

  const failedSubsystem: SystemHealthReport = {
    ...healthy,
    subsystems: healthy.subsystems.map((s, idx) =>
      idx === 3 ? { ...s, status: "failed", status_label: "OFFLINE" } : s
    ),
  };
  assert.equal(hasSystemHealthFailure(failedSubsystem), true);
});

test("resolveGlobalMascotEmotion prioritizes genuine failures > transient error > wink > happy", () => {
  assert.equal(
    resolveGlobalMascotEmotion({ worriedMap: {}, transientWorried: false, isWinking: false }),
    "happy"
  );
  assert.equal(
    resolveGlobalMascotEmotion({ worriedMap: {}, transientWorried: false, isWinking: true }),
    "wink"
  );
  assert.equal(
    resolveGlobalMascotEmotion({ worriedMap: {}, transientWorried: true, isWinking: true }),
    "worried"
  );
  assert.equal(
    resolveGlobalMascotEmotion({ worriedMap: { health: true }, transientWorried: false, isWinking: true }),
    "worried"
  );
  assert.equal(
    resolveGlobalMascotEmotion({ worriedMap: { daemon: true }, transientWorried: false, isWinking: false }),
    "worried"
  );
  assert.equal(
    resolveGlobalMascotEmotion({ worriedMap: { "keyboard-daemon": true }, transientWorried: false, isWinking: false }),
    "worried"
  );
  assert.equal(isMascotWorried({}, false), false);
  assert.equal(isMascotWorried({ daemon: true }, false), true);
});

test("local Settings preview overrides remain isolated from global mascot emotion and hop state", () => {
  const globalEmotion = resolveGlobalMascotEmotion({
    worriedMap: {},
    transientWorried: false,
    isWinking: false,
  });
  assert.equal(globalEmotion, "happy");

  // Settings preview cards show worried/wink/happy locally without affecting global mascot
  assert.equal(resolveDisplayedMascotEmotion("worried", globalEmotion), "worried");
  assert.equal(resolveDisplayedMascotEmotion("wink", globalEmotion), "wink");
  assert.equal(resolveDisplayedMascotEmotion("happy", globalEmotion), "happy");
  assert.equal(resolveDisplayedMascotEmotion(undefined, globalEmotion), "happy");

  // Local previews never inherit global hop motion
  assert.equal(shouldApplyGlobalMascotHop("happy", true, "happy"), false);
  assert.equal(shouldApplyGlobalMascotHop("wink", true, "wink"), false);
  assert.equal(shouldApplyGlobalMascotHop("worried", true, "worried"), false);

  // Global mascot hops when healthy or winking, never when worried
  assert.equal(shouldApplyGlobalMascotHop(undefined, true, "happy"), true);
  assert.equal(shouldApplyGlobalMascotHop(undefined, true, "wink"), true);
  assert.equal(shouldApplyGlobalMascotHop(undefined, true, "worried"), false);
});
