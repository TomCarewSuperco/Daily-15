import { test } from "node:test";
import assert from "node:assert/strict";
import { gymPlan } from "../../src/app/gymEffort";
import { estimateWorkoutKcal } from "../../src/app/running";
import type { ExerciseEntry } from "../../src/app/types";

const ex = (name: string, sets: number, reps: number): ExerciseEntry => ({ name, sets: Array.from({ length: sets }, () => ({ reps, weightKg: 40 })) });

test("big lifts with normal rest: moderate, time from sets and rest", () => {
  const p = gymPlan([ex("Back squat", 3, 10), ex("Bench press", 3, 10), ex("Bent-over row", 3, 10)], "Weight training")!;
  assert.equal(p.intensity, "moderate");
  assert.equal(p.sets, 9);
  assert.ok(p.minutes >= 30 && p.minutes <= 40, `minutes ${p.minutes}`);
  assert.match(p.summary, /9 sets, about \d+ s rest, mostly big lifts/);
});

test("short rests make it intense; long rests on small exercises light", () => {
  assert.equal(gymPlan([ex("Goblet squat", 4, 12), ex("Dumbbell row", 4, 12)], "Weight training", 45)!.intensity, "intense");
  assert.equal(gymPlan([ex("Bicep curl", 3, 12), ex("Lateral raise", 3, 12), ex("Triceps pushdown", 3, 12)], "Weight training", 90)!.intensity, "light");
});

test("the time follows the rest", () => {
  const rows = [ex("Leg press", 4, 10), ex("Lat pulldown", 4, 10)];
  assert.ok(gymPlan(rows, "Weight training", 180)!.minutes > gymPlan(rows, "Weight training", 60)!.minutes);
});

test("too little to go on gives nothing", () => {
  assert.equal(gymPlan([ex("Deadlift", 1, 5)], "Weight training"), null);
  assert.equal(gymPlan([{ name: "", sets: [{ reps: 10, weightKg: 0 }] }], "Weight training"), null);
});

test("calories follow: the screenshot's three sets of squats is a short session", () => {
  const p = gymPlan([ex("Back squat", 3, 10)], "Weight training")!;
  const kcal = estimateWorkoutKcal({ category: "Weight training", durationMin: p.minutes, intensity: p.intensity }, 86.5)!;
  assert.ok(kcal > 0 && kcal < 150, `kcal ${kcal}`);
});
