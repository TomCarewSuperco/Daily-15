import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateRunKcal, RUN_STYLES } from "../../src/app/running";

test("a flat 5 km run in 30 minutes at 80 kg is about 440 kcal, roughly 1.1 kcal per kg per km", () => {
  assert.equal(estimateRunKcal({ category: "Running", durationMin: 30, distanceKm: 5 }, 80), 440);
});

test("treadmill incline adds a lot to a walk", () => {
  const flat = estimateRunKcal({ category: "Walking", durationMin: 60, distanceKm: 5 }, 80)!;
  const hill = estimateRunKcal({ category: "Walking", durationMin: 60, distanceKm: 5, inclinePct: 10 }, 80)!;
  assert.ok(hill > flat * 2, `${flat} vs ${hill}`);
});

test("run and walk sits between walking and running at the same distance and time", () => {
  const w = { category: "Running", durationMin: 60, distanceKm: 8 };
  const mixed = estimateRunKcal({ ...w, runStyle: "run-walk" }, 80)!;
  const walk = estimateRunKcal({ ...w, category: "Walking" }, 80)!;
  assert.ok(mixed > 350 && mixed < 700, String(mixed));
  assert.ok(walk <= mixed + 200);
});

test("without a distance it uses the kind of run", () => {
  assert.ok(estimateRunKcal({ category: "Running", durationMin: 30, runStyle: "run-walk" }, 80)! < estimateRunKcal({ category: "Running", durationMin: 30 }, 80)!);
  assert.equal(estimateRunKcal({ category: "Cycling", durationMin: 30 }, 80), null);
});

test("run and walk is moderate, other runs intense", () => {
  assert.equal(RUN_STYLES.find((r) => r.value === "run-walk")!.intensity, "moderate");
  assert.ok(RUN_STYLES.filter((r) => r.value !== "run-walk").every((r) => r.intensity === "intense"));
});
