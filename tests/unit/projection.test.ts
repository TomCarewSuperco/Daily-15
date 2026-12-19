import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, weightProjection } from "../../src/app/calc";

const today = "2027-01-28";
const series = (days: number, start: number, perWeek: number, every = 2) =>
  Array.from({ length: Math.floor(days / every) + 1 }, (_, i) => ({ id: String(i), date: addDays(today, -days + i * every), kg: Math.round((start + (perWeek / 7) * i * every) * 10) / 10 }));

test("a steady loss gives a date at the measured pace", () => {
  const pr = weightProjection(series(28, 90, -0.5), today, 80)!;
  assert.equal(pr.basis, "trend");
  assert.ok(Math.abs(pr.rate! + 0.5) < 0.05, String(pr.rate));
  assert.ok(pr.weeks! >= 15 && pr.weeks! <= 18, String(pr.weeks));
  const gap = (new Date(pr.date!).getTime() - new Date(addDays(today, pr.weeks! * 7)).getTime()) / 86400000;
  assert.ok(Math.abs(gap) <= 4, pr.date!);
});

test("a level or rising trend falls back to 0.5 kg a week", () => {
  const level = weightProjection(series(28, 86.4, 0), today, 78)!;
  assert.equal(level.basis, "plan");
  assert.equal(level.weeks, 17);
  const rising = weightProjection(series(28, 85, 0.3), today, 78)!;
  assert.equal(rising.basis, "plan");
  assert.ok(rising.rate! > 0);
});

test("too few weigh-ins measure no pace", () => {
  const pr = weightProjection(series(8, 86, -0.5, 4), today, 78)!;
  assert.equal(pr.rate, null);
  assert.equal(pr.basis, "plan");
});

test("no projection at the target or with no weigh-ins", () => {
  assert.equal(weightProjection(series(28, 78, 0), today, 78), null);
  assert.equal(weightProjection([], today, 78), null);
});

test("one heavy morning barely moves the pace or the date", () => {
  const base = series(28, 90, -0.5, 1);
  const calm = weightProjection(base, today, 80)!;
  const heavy = weightProjection([...base.slice(0, -1), { ...base[base.length - 1], kg: base[base.length - 1].kg + 1.5 }], today, 80)!;
  assert.equal(heavy.basis, "trend");
  assert.ok(Math.abs(heavy.rate! - calm.rate!) <= 0.02, `${calm.rate} vs ${heavy.rate}`);
  assert.ok(Math.abs(heavy.weeks! - calm.weeks!) <= 0, `${calm.weeks} vs ${heavy.weeks}`);
  assert.ok(Math.abs(heavy.fromKg - calm.fromKg) < 0.1, `${calm.fromKg} vs ${heavy.fromKg}`);
});

test("the line starts on the measured fit, not behind it", () => {
  const pr = weightProjection(series(28, 90, -0.5, 1), today, 80)!;
  // The series reaches 88.0 today; a lagging average would sit near 88.4.
  assert.ok(Math.abs(pr.fromKg - 88) < 0.1, String(pr.fromKg));
});

test("several weigh-ins on one day count once", () => {
  const base = series(28, 90, -0.5, 2);
  const extra = Array.from({ length: 6 }, (_, i) => ({ id: `x${i}`, date: today, kg: base[base.length - 1].kg }));
  const a = weightProjection(base, today, 80)!;
  const b = weightProjection([...base, ...extra], today, 80)!;
  assert.equal(a.rate, b.rate);
});

test("a rise that lasts several days does count", () => {
  const base = series(28, 90, -0.5, 1);
  const up = base.map((w, i) => (i >= base.length - 5 ? { ...w, kg: w.kg + 1.5 } : w));
  const calm = weightProjection(base, today, 80)!;
  const pr = weightProjection(up, today, 80)!;
  assert.ok(pr.rate! > calm.rate!, `${calm.rate} vs ${pr.rate}`);
});
