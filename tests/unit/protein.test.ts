import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestTargets } from "../../src/app/calc";
import { proteinNudge } from "../../src/app/protein";
import { emptyStateForTests as empty } from "./fixtures";
import type { AppState } from "../../src/app/types";

const D = "2026-12-12";
function state(protein: number, category = "Weight training"): AppState {
  const targets = suggestTargets({ age: 40, sex: "male", heightCm: 180, startWeightKg: 90, targetWeightKg: 85, activityLevel: "light", goal: "lose-fat" });
  const s: AppState = { ...empty(), profile: { name: "", age: 40, sex: "male", heightCm: 180, startWeightKg: 90, targetWeightKg: 85, experience: "beginner", activityLevel: "light", goal: "lose-fat", targets, targetsCustomised: false } };
  s.workouts.push({ id: "w", date: D, category, name: "Push day", durationMin: 50, intensity: "moderate", exercises: [] });
  s.foods.push({ id: "f", date: D, meal: "breakfast", name: "Toast", portion: "1", kcal: 300, protein, carbs: 40, fat: 8, fibre: 4, estimated: false });
  return s;
}

test("nudges protein after a strength session when the day is behind", () => {
  const n = proteinNudge(state(30), D);
  assert.ok(n);
  assert.equal(n!.protein, 30);
  assert.equal(n!.session, "Push day");
});

test("no nudge once protein is nearly there, or after cardio", () => {
  const s = state(30);
  assert.equal(proteinNudge(state(s.profile!.targets.proteinG - 10), D), null);
  assert.equal(proteinNudge(state(30, "Running"), D), null);
});
