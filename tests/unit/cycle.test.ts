import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateWorkoutKcal } from "../../src/app/running";
import { climbKcal, hilliness, powerKcal, rideSummary, speedMet } from "../../src/app/cycle";
import { cardioBests } from "../../src/app/calc";
import type { Workout } from "../../src/app/types";

const ride = (extra: Partial<Workout>): Workout => ({ id: "r", date: "2026-12-20", category: "Cycling", name: "Ride", durationMin: 120, intensity: "moderate", exercises: [], ...extra });

test("power: about 1.09 kcal for each kJ of work", () => {
  // 200 W for an hour is 720 kJ.
  assert.equal(Math.round(powerKcal(200, 60)), 782);
  assert.equal(estimateWorkoutKcal(ride({ durationMin: 60, ride: { kind: "indoor", watts: 200 } }), 80), 780);
});

test("speed sets the flat-road figure; climbing adds the work of lifting rider and bike", () => {
  assert.equal(speedMet(15), 4);
  assert.equal(speedMet(24), 10);
  // 92 kg up 500 m at 22% efficiency: about 490 kcal.
  assert.equal(Math.round(climbKcal(80, 500)), 490);
  const flat = estimateWorkoutKcal(ride({ distanceKm: 50, ride: { kind: "road" } }), 80)!;
  const hilly = estimateWorkoutKcal(ride({ distanceKm: 50, ride: { kind: "road", climbM: 800 } }), 80)!;
  assert.equal(flat, 1600);
  assert.ok(hilly - flat > 700, `${flat} ${hilly}`);
});

test("kinds without power or speed go by effort: a spin class burns more than an easy e-bike", () => {
  const k = (kind: "spin" | "ebike" | "mtb", intensity: "light" | "moderate" | "intense") => estimateWorkoutKcal(ride({ durationMin: 45, intensity, ride: { kind } }), 80)!;
  assert.ok(k("spin", "moderate") > 2 * k("ebike", "light"));
  assert.ok(k("mtb", "intense") > k("mtb", "moderate"));
});

test("hilliness and the history line", () => {
  assert.equal(hilliness(40, 120), "flat");
  assert.equal(hilliness(40, 500), "hilly");
  assert.equal(rideSummary(ride({ distanceKm: 42, durationMin: 100, ride: { kind: "road", climbM: 450, watts: 180 } })), "42 km road · 25.2 km/h · 450 m climbed · 180 W");
});

test("fastest ride leaves out indoor and e-bike speeds", () => {
  const b = cardioBests([ride({ distanceKm: 40, ride: { kind: "road" } }), ride({ id: "e", distanceKm: 60, ride: { kind: "ebike" } })]);
  const c = b.find((x) => x.category === "Cycling")!;
  assert.equal(c.longestKm, 60);
  assert.equal(Math.round(60 / c.fastestPace!), 20);
});

import { hrEffort, rideBests, variability } from "../../src/app/cycle";

test("heart rate effort from estimated maximum", () => {
  // Age 40: maximum 208 - 28 = 180.
  assert.deepEqual(hrEffort(145, 40), { intensity: "intense", pct: 81, max: 180 });
  assert.equal(hrEffort(125, 40)!.intensity, "moderate");
  assert.equal(hrEffort(100, 40)!.intensity, "light");
  assert.equal(hrEffort(20, 40), null);
});

test("normalised power against average", () => {
  assert.match(variability(200, 198)!, /steady/);
  assert.match(variability(240, 190)!, /stop-start or punchy/);
  assert.equal(variability(180, 200), null);
});

test("ride bests keep indoors and outdoors apart; e-bikes don't set speed or power", () => {
  const b = rideBests([
    ride({ id: "a", distanceKm: 60, durationMin: 150, ride: { kind: "road", climbM: 800, watts: 190 } }),
    ride({ id: "b", distanceKm: 30, durationMin: 60, ride: { kind: "ebike", watts: 300 } }),
    ride({ id: "c", distanceKm: 40, durationMin: 75, ride: { kind: "indoor", watts: 210 } }),
  ]);
  assert.deepEqual(b.map((x) => x.label), ["Cycling outdoors", "Cycling indoors", "Cycling power"]);
  assert.equal(b[0].value, "60.0 km longest · 24.0 km/h fastest · 800 m most climbed");
  assert.equal(b[1].value, "75 min longest");
  assert.equal(b[2].value, "210 W best average · 210 W over an hour or more");
});
