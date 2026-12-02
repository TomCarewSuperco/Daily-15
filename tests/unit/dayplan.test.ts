import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../../src/app/calc";
import { suggestDay } from "../../src/app/dayplan";
import { emptyStateForTests } from "./fixtures";
import type { RoutineMode } from "../../src/app/types";

const TODAY = "2026-12-02";
const did = (s: ReturnType<typeof emptyStateForTests>, n: number, mode: RoutineMode, feeling?: "hard") =>
  (s.routineLogs[addDays(TODAY, -n)] = { date: addDays(TODAY, -n), mode, completedIds: [], finished: true, feeling });

test("strength by default", () => {
  assert.equal(suggestDay(emptyStateForTests(), TODAY).kind, "strength");
});

test("after two strength days, Pilates, then yoga the next time", () => {
  const s = emptyStateForTests();
  did(s, 1, "standard");
  did(s, 2, "standard");
  assert.equal(suggestDay(s, TODAY).kind, "pilates");
  did(s, 5, "pilates");
  assert.equal(suggestDay(s, TODAY).kind, "yoga");
  assert.match(suggestDay(s, TODAY).reason, /Two strength days in a row/);
});

test("a gym strength session counts as a strength day", () => {
  const s = emptyStateForTests();
  did(s, 1, "standard");
  s.workouts.push({ id: "g", date: addDays(TODAY, -2), category: "Weight training", name: "Gym", durationMin: 50, intensity: "moderate", exercises: [] });
  assert.equal(suggestDay(s, TODAY).kind, "pilates");
});

test("after a hard day, recovery", () => {
  const s = emptyStateForTests();
  did(s, 1, "standard", "hard");
  assert.equal(suggestDay(s, TODAY).kind, "recovery");
});

test("after Pilates or yoga, back to strength", () => {
  const s = emptyStateForTests();
  did(s, 1, "yoga");
  did(s, 2, "standard");
  did(s, 3, "standard");
  assert.equal(suggestDay(s, TODAY).kind, "strength");
});
