import { test } from "node:test";
import assert from "node:assert/strict";
import { startingWeight, tiredLegs, weeklySets } from "../../src/app/gymExtras";
import { planSession } from "../../src/app/gym";
import { tailorSession } from "../../src/app/tailor";
import type { Workout } from "../../src/app/types";

const D = "2026-12-22";
const man = { sex: "male" as const, experience: "beginner" as const };

test("starting weights: share of body weight, rounded to the kit, never below an empty bar", () => {
  assert.equal(startingWeight("Back squat", man, 86), 42.5);
  assert.equal(startingWeight("Back squat", { sex: "female", experience: "beginner" }, 60), 20);
  assert.equal(startingWeight("Goblet squat", man, 86), 12);
  assert.equal(startingWeight("Leg press", { ...man, experience: "intermediate" }, 86), 95);
  assert.equal(startingWeight("Plank", man, 86), null);
  assert.equal(startingWeight("Back squat", null, 86), null);
});

test("planSession uses the guess only for exercises never done", () => {
  const did: Workout = { id: "w", date: "2026-12-01", category: "Weight training", name: "x", durationMin: 40, intensity: "moderate", exercises: [{ name: "Bench press", sets: [{ reps: 8, weightKg: 60 }] }] };
  const plan = planSession([{ name: "Bench press", sets: [{ reps: 8, weightKg: 0 }] }, { name: "Back squat", sets: [{ reps: 8, weightKg: 0 }] }], [did], false, (n) => startingWeight(n, man, 86));
  assert.equal(plan[0].sets[0].weightKg, 60);
  assert.equal(plan[1].sets[0].weightKg, 42.5);
});

const ride = (extra: Partial<Workout>): Workout => ({ id: "r", date: "2026-12-21", category: "Cycling", name: "Ride", durationMin: 90, intensity: "moderate", exercises: [], ...extra });

test("tired legs after a long ride, not after a short one", () => {
  assert.equal(tiredLegs([ride({})], D), "yesterday's 90-minute ride");
  assert.equal(tiredLegs([ride({ durationMin: 30 })], D), null);
  assert.equal(tiredLegs([ride({ date: "2026-12-19" })], D), null);
});

test("one set fewer on leg exercises after a long ride", () => {
  const t = tailorSession([["Leg press", 3, 10], ["Lat pulldown", 3, 10]], { experience: "intermediate", goal: "lose-fat" }, [ride({})], D);
  assert.deepEqual(t.rows, [["Leg press", 2, 10], ["Lat pulldown", 3, 10]]);
  assert.match(t.note, /One set fewer on leg exercises after yesterday's 90-minute ride\./);
});

test("weekly sets: main muscle full, others half", () => {
  const w: Workout = { id: "g", date: D, category: "Weight training", name: "Gym", durationMin: 45, intensity: "moderate", exercises: [
    { name: "Back squat", sets: [{ reps: 5, weightKg: 80 }, { reps: 5, weightKg: 80 }, { reps: 5, weightKg: 80 }] },
    { name: "Bench press", sets: [{ reps: 5, weightKg: 60 }, { reps: 5, weightKg: 60 }] },
  ] };
  const s = weeklySets([w, { ...w, id: "old", date: "2026-12-01" }], D);
  assert.equal(s.Legs, 3);
  assert.equal(s.Glutes, 1.5);
  assert.equal(s.Chest, 2);
  assert.equal(s.Shoulders, 1);
  assert.equal(s.Arms, 1);
});
