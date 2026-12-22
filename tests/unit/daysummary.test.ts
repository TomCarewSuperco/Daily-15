import { test } from "node:test";
import assert from "node:assert/strict";
import { dayBurn, daySources, sourcesLine } from "../../src/app/activity";
import { emptyStateForTests as empty } from "./fixtures";
import type { AppState } from "../../src/app/types";

const D = "2026-12-21";
const withSteps = (steps: number, extra: Partial<AppState> = {}): AppState => ({ ...empty(), activity: { [D]: { date: D, steps, distanceKm: 0, activeMinutes: 0, activityKcal: 0 } }, ...extra });

test("minutes from steps say so, and walking calories are estimated", () => {
  const s = withSteps(11000);
  const src = daySources(s, D);
  assert.deepEqual(src, { daily15: 0, sessions: 0, everyday: 30, everydayFrom: "steps" });
  assert.equal(sourcesLine(src, "Apple Health"), "30 min estimated from steps");
  const b = dayBurn(s, D, 80, [], 0, "Apple Health")!;
  assert.equal(b.kcal, 140);
  assert.ok(b.estimated);
  assert.equal(b.source, "everyday walking");
});

test("with Health connected, its active minutes and energy are used", () => {
  const s: AppState = { ...withSteps(9300), health: { connected: true } };
  s.activity[D] = { ...s.activity[D], activeMinutes: 90, activityKcal: 520 };
  const src = daySources(s, D);
  assert.equal(src.everyday, 90);
  assert.equal(src.everydayFrom, "health");
  assert.deepEqual(dayBurn(s, D, 80, [], 0, "Apple Health"), { kcal: 520, estimated: false, source: "active energy from Apple Health" });
  // A logged session bigger than Health's figure wins.
  assert.equal(dayBurn(s, D, 80, [{ kcal: 700, estimated: false }], 0, "Apple Health")!.kcal, 700);
});

test("logged sessions and Your 15 are listed separately", () => {
  const s = withSteps(0, {
    workouts: [{ id: "w", date: D, category: "Swimming", name: "Swim", durationMin: 40, intensity: "moderate", exercises: [] }],
    routineLogs: { [D]: { date: D, completed: [], finished: true, seconds: 900 } } as never,
  });
  assert.equal(sourcesLine(daySources(s, D), "Apple Health"), "15 min Your 15, 40 min logged");
  assert.equal(dayBurn(s, D, 80, [{ kcal: 300, estimated: true }], 100, "Apple Health")!.source, "sessions");
  assert.equal(dayBurn(withSteps(0), D, 80, [], 0, "Apple Health"), null);
});
