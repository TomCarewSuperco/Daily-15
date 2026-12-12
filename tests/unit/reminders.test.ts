import { test } from "node:test";
import assert from "node:assert/strict";
import { allReminders, reminderDueOn } from "../../src/app/data";
import type { Reminder } from "../../src/app/types";

const day = (s: string) => new Date(`${s}T12:00:00`);

test("allReminders adds the measurement reminder for existing users and keeps their settings", () => {
  const saved: Reminder[] = [{ type: "weigh-in", enabled: true, time: "07:00", weekday: 1 }];
  const all = allReminders(saved);
  const weigh = all.find((r) => r.type === "weigh-in")!;
  assert.equal(weigh.enabled, true);
  assert.equal(weigh.weekday, 1);
  assert.equal(weigh.days, undefined);
  const measure = all.find((r) => r.type === "measure")!;
  assert.equal(measure.enabled, false);
  assert.equal(measure.monthDay, 1);
});

test("weigh-in defaults to Monday, Wednesday and Friday", () => {
  const weigh = allReminders([]).find((r) => r.type === "weigh-in")!;
  assert.equal(reminderDueOn(weigh, day("2026-12-14")), true); // Monday
  assert.equal(reminderDueOn(weigh, day("2026-12-15")), false); // Tuesday
  assert.equal(reminderDueOn(weigh, day("2026-12-16")), true); // Wednesday
  assert.equal(reminderDueOn(weigh, day("2026-12-18")), true); // Friday
  assert.equal(reminderDueOn(weigh, day("2026-12-19")), false); // Saturday
});

test("old weekly setting still works", () => {
  const r: Reminder = { type: "weigh-in", enabled: true, time: "07:00", weekday: 1 };
  assert.equal(reminderDueOn(r, day("2026-12-14")), true);
  assert.equal(reminderDueOn(r, day("2026-12-16")), false);
});

test("measurement reminder falls on its day of the month", () => {
  const r: Reminder = { type: "measure", enabled: true, time: "08:00", monthDay: 15 };
  assert.equal(reminderDueOn(r, day("2026-12-15")), true);
  assert.equal(reminderDueOn(r, day("2026-12-14")), false);
  assert.equal(reminderDueOn(r, day("2027-01-15")), true);
});

test("daily reminders are due every day", () => {
  const r: Reminder = { type: "food", enabled: true, time: "20:00" };
  assert.equal(reminderDueOn(r, day("2026-12-19")), true);
});
