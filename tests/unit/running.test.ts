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

import { bestTimes, buildUpWarning, formatRunTime, weeklyRunKm } from "../../src/app/running";
import type { Workout } from "../../src/app/types";

const run = (date: string, km: number, min: number, extra: Partial<Workout> = {}): Workout => ({ id: `${date}${km}`, date, category: "Running", name: "Run", durationMin: min, intensity: "intense", distanceKm: km, exercises: [], ...extra });

test("best times: exact distances count, longer runs are scaled, run-walks and short runs don't", () => {
  const ws = [
    run("2026-11-01", 5, 26),
    run("2026-11-08", 5.5, 27.5), // 25:00 at that pace
    run("2026-11-09", 4.8, 20), // too short
    run("2026-11-10", 5, 22, { runStyle: "run-walk" }),
    run("2026-11-15", 10.05, 55),
    { ...run("2026-11-16", 5, 20), category: "Walking" },
  ];
  const b = bestTimes(ws);
  const five = b.find((x) => x.km === 5)!;
  assert.equal(formatRunTime(five.minutes), "25:00");
  assert.equal(five.fromKm, 5.5);
  const ten = b.find((x) => x.km === 10)!;
  assert.equal(ten.fromKm, undefined, "within 1% counts as the distance");
  assert.equal(formatRunTime(ten.minutes), "55:00");
  assert.equal(b.length, 2);
  assert.equal(formatRunTime(112.5), "1:52:30");
});

test("weekly distance runs Monday to Sunday", () => {
  // 2026-12-07 is a Monday.
  const weeks = weeklyRunKm([run("2026-12-07", 5, 30), run("2026-12-13", 10, 60), run("2026-12-06", 8, 45)], "2026-12-13", 3);
  assert.deepEqual(weeks.map((w) => w.km), [0, 8, 15]);
  assert.equal(weeks[2].start, "2026-12-07");
});

test("build-up warning on a big jump, not on steady weeks", () => {
  const steady = [10, 13, 17, 20, 24, 27, 31, 34].map((d) => run(`2026-11-${String(d).padStart(2, "0")}`.replace("2026-11-31", "2026-12-01").replace("2026-11-34", "2026-12-04"), 5, 30));
  assert.equal(buildUpWarning(steady, "2026-12-06"), null);
  const jump = [...steady, run("2026-12-05", 12, 70), run("2026-12-06", 8, 45)];
  const w = buildUpWarning(jump, "2026-12-06");
  assert.ok(w);
  assert.ok(w!.last7 > w!.usual * 1.3);
});

test("calories for any activity: METs by intensity, or speed for swims and rides", async () => {
  const { estimateWorkoutKcal } = await import("../../src/app/running");
  const e = (category: string, durationMin: number, intensity: "light" | "moderate" | "intense", distanceKm?: number) => estimateWorkoutKcal({ category, durationMin, intensity, distanceKm }, 85);
  // No stroke given: mixed, 8 METs x 85 kg x 1/3 hour.
  assert.equal(e("Swimming", 20, "moderate"), 230);
  assert.ok(e("Swimming", 20, "intense")! > e("Swimming", 20, "light")!);
  assert.equal(e("Yoga", 60, "moderate"), 260);
  // A faster ride burns more than a slower one of the same length.
  assert.ok(e("Cycling", 60, "moderate", 28)! > e("Cycling", 60, "moderate", 15)!);
  // Runs still use pace.
  assert.ok(e("Running", 30, "intense", 5)! > 400);
  assert.equal(estimateWorkoutKcal({ category: "Swimming", durationMin: 20, intensity: "moderate" }, 0), null);
});
