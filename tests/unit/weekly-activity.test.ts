import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, todayKey } from "../../src/app/calc";
import { countedOn, weeklyActivity } from "../../src/app/activity";
import { emptyStateForTests } from "./fixtures";

const END = addDays(todayKey(), -1);
const day = (n: number) => addDays(END, -n);

test("the daily 15 counts double and as strength; short counts once; recovery is light", () => {
  const s = emptyStateForTests();
  s.routineLogs[day(0)] = { date: day(0), mode: "standard", completedIds: [], finished: true, seconds: 19 * 60 };
  s.routineLogs[day(1)] = { date: day(1), mode: "light", completedIds: [], finished: true, seconds: 12 * 60 };
  s.routineLogs[day(2)] = { date: day(2), mode: "recovery", completedIds: [], finished: true, seconds: 10 * 60 };
  s.routineLogs[day(3)] = { date: day(3), mode: "standard", completedIds: [], finished: true, seconds: 15 * 60, feeling: "easy" };
  assert.deepEqual(countedOn(s, day(0)), { moderate: 0, vigorous: 19, light: 0, counted: 38, strength: true });
  assert.equal(countedOn(s, day(1)).counted, 12);
  assert.equal(countedOn(s, day(1)).strength, true);
  assert.equal(countedOn(s, day(2)).strength, false);
  assert.equal(countedOn(s, day(2)).counted, 0);
  assert.equal(countedOn(s, day(2)).light, 10);
  assert.equal(countedOn(s, day(3)).counted, 15);
});

test("Pilates counts as moderate and strength; yoga as light and strength; breathwork as neither", () => {
  const s = emptyStateForTests();
  s.routineLogs[day(0)] = { date: day(0), mode: "pilates", completedIds: [], finished: true, seconds: 14 * 60 };
  s.routineLogs[day(1)] = { date: day(1), mode: "yoga", completedIds: [], finished: true, seconds: 16 * 60 };
  s.routineLogs[day(2)] = { date: day(2), mode: "breathe", completedIds: [], finished: true, seconds: 3 * 60 };
  assert.deepEqual(countedOn(s, day(0)), { moderate: 14, vigorous: 0, light: 0, counted: 14, strength: true });
  assert.deepEqual(countedOn(s, day(1)), { moderate: 0, vigorous: 0, light: 16, counted: 0, strength: true });
  assert.deepEqual(countedOn(s, day(2)), { moderate: 0, vigorous: 0, light: 3, counted: 0, strength: false });
});

test("workouts by intensity, light not counted; a week of daily 15s meets 150", () => {
  const s = emptyStateForTests();
  s.workouts.push({ id: "a", date: day(0), category: "Cardio", name: "Spin", durationMin: 30, intensity: "intense", exercises: [] });
  s.workouts.push({ id: "b", date: day(1), category: "Yoga", name: "Yoga", durationMin: 40, intensity: "light", exercises: [] });
  s.workouts.push({ id: "c", date: day(2), category: "Weight training", name: "Gym", durationMin: 30, intensity: "moderate", exercises: [] });
  const g = weeklyActivity(s, END);
  assert.equal(g.counted, 60 + 30);
  assert.equal(g.light, 40);
  assert.equal(g.strengthDays, 1);
  const daily = emptyStateForTests();
  for (let n = 0; n < 7; n++) daily.routineLogs[day(n)] = { date: day(n), mode: "standard", completedIds: [], finished: true, seconds: 15 * 60 };
  const w = weeklyActivity(daily, END);
  assert.equal(w.counted, 210);
  assert.ok(w.counted >= w.target);
  assert.equal(w.strengthDays, 7);
});

test("a 15 left running doesn't count as an hour", async () => {
  const { routineMinutes } = await import("../../src/app/calc");
  assert.equal(routineMinutes({ seconds: 85 * 60, finished: true }), 30);
  assert.equal(routineMinutes({ seconds: 16 * 60, finished: true }), 16);
  assert.equal(routineMinutes({ finished: true }), 15);
  const s = emptyStateForTests();
  s.routineLogs[day(0)] = { date: day(0), mode: "standard", completedIds: [], finished: true, seconds: 85 * 60 };
  assert.equal(countedOn(s, day(0)).vigorous, 30);
});
