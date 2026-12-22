import { test } from "node:test";
import assert from "node:assert/strict";
import { tailorSession, type Row } from "../../src/app/tailor";
import { gymChoices } from "../../src/app/gymDay";
import type { Workout } from "../../src/app/types";

const B: Row[] = [["Deadlift", 3, 5], ["Overhead press", 3, 5], ["Lat pulldown", 3, 10], ["Hip thrust", 3, 10]];
const PUSH: Row[] = [["Bench press", 4, 6], ["Overhead press", 3, 8], ["Dumbbell bench press", 3, 10], ["Lateral raise", 3, 12], ["Triceps pushdown", 3, 12]];
const did = (name: string): Workout => ({ id: "w", date: "2026-12-01", category: "Weight training", name: "x", durationMin: 45, intensity: "moderate", exercises: [{ name, sets: [{ reps: 5, weightKg: 100 }] }] });

test("beginner losing fat: easier lifts, ten reps, three sets", () => {
  const t = tailorSession(B, { experience: "beginner", goal: "lose-fat" }, []);
  assert.deepEqual(t.rows, [["Kettlebell deadlift", 3, 10], ["Dumbbell shoulder press", 3, 10], ["Lat pulldown", 3, 10], ["Hip thrust", 3, 10]]);
  assert.match(t.note, /^Set for beginner level, aiming for fitness and fat loss: kettlebell deadlift instead of deadlift, dumbbell shoulder press instead of overhead press while you learn the barbell lifts; 10 to 12 reps on the main lifts\.$/);
});

test("a beginner who already deadlifts keeps the deadlift", () => {
  const t = tailorSession(B, { experience: "beginner", goal: "strength" }, [did("Deadlift")]);
  assert.equal(t.rows[0][0], "Deadlift");
  assert.equal(t.rows[0][2], 8);
  assert.equal(t.rows[1][0], "Dumbbell shoulder press");
});

test("no duplicate exercise after a swap", () => {
  const t = tailorSession(PUSH, { experience: "beginner", goal: "build-muscle" }, []);
  assert.equal(t.rows[0][0], "Chest press machine");
  assert.equal(new Set(t.rows.map((r) => r[0])).size, t.rows.length);
  assert.ok(t.rows.every((r) => r[1] <= 3));
});

test("intermediate building muscle: 8 to 10 reps and four sets on the main lifts", () => {
  const t = tailorSession(B, { experience: "intermediate", goal: "build-muscle" }, []);
  assert.deepEqual(t.rows.slice(0, 2), [["Deadlift", 4, 8], ["Overhead press", 4, 8]]);
  assert.match(t.note, /four sets/);
});

test("advanced strength keeps the low-rep session as written", () => {
  const t = tailorSession(B, { experience: "advanced", goal: "strength" }, []);
  assert.deepEqual(t.rows, B);
  assert.equal(t.note, "");
});

test("gym choices: ready-made sessions tailored, My workouts untouched", () => {
  const profile = { experience: "beginner", goal: "lose-fat" } as never;
  const choices = gymChoices({ templates: [{ id: "t", name: "Mine", category: "Weight training", intensity: "moderate", exercises: [{ name: "Deadlift", sets: [{ reps: 5, weightKg: 60 }] }] }], profile, workouts: [] });
  assert.equal(choices[0].rows[0][0], "Deadlift");
  const b = choices.find((c) => c.id === "gym-b")!;
  assert.equal(b.rows[0][0], "Kettlebell deadlift");
  assert.equal(b.exercises[0].sets[0].reps, 10);
  assert.ok(b.tailored);
});
