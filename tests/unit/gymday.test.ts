import { test } from "node:test";
import assert from "node:assert/strict";
import { gymChoices, suggestGym } from "../../src/app/gymDay";
import type { Workout } from "../../src/app/types";

const w = (name: string, date: string): Workout => ({ id: name + date, date, category: "Weight training", name, durationMin: 50, intensity: "moderate", exercises: [] });

test("gym day: machines to start, then follows on from the last session", () => {
  const base = { templates: [], workouts: [] as Workout[], routineSettings: undefined };
  assert.equal(suggestGym(base).id, "machines");
  assert.equal(suggestGym({ ...base, workouts: [w("Gym full body A", "2026-12-01")] }).id, "gym-b");
  assert.equal(suggestGym({ ...base, workouts: [w("Push", "2026-12-01"), w("Pull", "2026-12-03")] }).id, "gym-legs");
  assert.equal(suggestGym({ ...base, workouts: [w("Machines circuit", "2026-12-03")] }).id, "machines");
});

test("gym day: My workouts come first and no-kit sessions are left out", () => {
  const choices = gymChoices({ templates: [{ id: "t1", name: "My legs", category: "Weight training", intensity: "moderate", exercises: [{ name: "Leg press", sets: [{ reps: 10, weightKg: 80 }] }] }] });
  assert.equal(choices[0].name, "My legs");
  assert.ok(!choices.some((c) => c.id.startsWith("home-")));
});

test("saved workouts with no exercises aren't offered as gym sessions", () => {
  const choices = gymChoices({ templates: [{ id: "t2", name: "Evening run", category: "Running", intensity: "moderate", exercises: [] }] });
  assert.equal(choices.some((c) => c.id === "t2"), false);
  assert.ok(choices.length > 0);
});
