import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, smoothedWeight, suggestTargets } from "../../src/app/calc";
import { energyBalance } from "../../src/app/energy";
import { explainWeek } from "../../src/app/weightWhy";
import { emptyStateForTests as empty } from "./fixtures";
import type { AppState, FoodEntry } from "../../src/app/types";

const TODAY = "2026-12-12";
const day = (n: number) => addDays(TODAY, -n);
let id = 0;

function person(): AppState {
  const profile = { name: "", age: 40, sex: "male" as const, heightCm: 180, startWeightKg: 92, targetWeightKg: 85, experience: "beginner" as const, activityLevel: "light" as const, goal: "lose-fat" as const };
  return { ...empty(), profile: { ...profile, targets: suggestTargets(profile), targetsCustomised: false }, foodDiaryDone: [] };
}

const entry = (date: string, kcal: number, extra: Partial<FoodEntry> = {}): FoodEntry => ({
  id: `f${++id}`, date, meal: "dinner", name: "Meal", portion: "1", kcal, protein: 40, carbs: 80, fat: 20, fibre: 8, salt: 2, estimated: false, ...extra,
});

/** Days 30 to 1 logged in full at a daily intake from `eat`, weigh-ins from `kg`, plus today's weigh-in. */
function build(eat: (n: number) => FoodEntry[], kg: (n: number) => number | null, todayKg: number): AppState {
  const s = person();
  for (let n = 30; n >= 1; n--) {
    s.foods.push(...eat(n));
    s.foodDiaryDone!.push(day(n));
    const w = kg(n);
    if (w !== null) s.weights.push({ id: `w${++id}`, date: day(n), kg: w });
  }
  s.weights.push({ id: `w${++id}`, date: TODAY, kg: todayKg });
  return s;
}

const burnOf = (s: AppState) => energyBalance(s, TODAY)!.used;

test("smoothed weight: one heavy reading barely moves it", () => {
  const ws = Array.from({ length: 20 }, (_, i) => ({ id: `${i}`, date: day(20 - i), kg: 90 }));
  ws.push({ id: "x", date: TODAY, kg: 91.5 });
  const t = smoothedWeight(ws, TODAY)!;
  assert.ok(t > 90 && t < 90.3, `trend ${t}`);
});

test("smoothed weight: same-day readings are averaged and a gap counts as several days", () => {
  const same = smoothedWeight([{ id: "a", date: day(1), kg: 90 }, { id: "b", date: TODAY, kg: 91 }, { id: "c", date: TODAY, kg: 89 }], TODAY)!;
  assert.equal(Math.round(same * 100) / 100, 90);
  const daily = smoothedWeight([{ id: "a", date: day(1), kg: 90 }, { id: "b", date: TODAY, kg: 92 }], TODAY)!;
  const gap = smoothedWeight([{ id: "a", date: day(10), kg: 90 }, { id: "b", date: TODAY, kg: 92 }], TODAY)!;
  assert.ok(gap > daily, "a reading after a long gap carries more weight");
});

test("smoothed weight: nothing when the last weigh-in is over two weeks old", () => {
  assert.equal(smoothedWeight([{ id: "a", date: day(20), kg: 90 }], TODAY), null);
  assert.equal(smoothedWeight([], TODAY), null);
});

test("a salty, boozy jump the food can't explain reads as water", () => {
  const probe = build(() => [entry("x", 1)], () => 90, 90);
  const burn = burnOf(probe);
  const s = build(
    (n) => n <= 3
      ? [entry(day(n), burn - 500, { salt: 4, out: true, portion: "typical portion" }), entry(day(n), 300, { meal: "snacks", alcoholUnits: 3, salt: 0, carbs: 20 }), entry(day(n), 200, { salt: 6, meal: "lunch" })]
      : [entry(day(n), burn)],
    () => 90,
    91.5,
  );
  const w = explainWeek(s, TODAY)!;
  assert.equal(w.verdict, "water-up");
  assert.equal(w.scaleKg, 1.5);
  assert.ok(w.foodKg! < 0.5, `food ${w.foodKg}`);
  assert.ok(w.water.some((x) => /salt/.test(x)), w.water.join("|"));
  assert.ok(w.water.some((x) => /alcohol/.test(x)), w.water.join("|"));
  assert.ok(w.water.some((x) => /takeaway/.test(x)), w.water.join("|"));
  assert.ok(w.lines.some((l) => /water/.test(l)));
  assert.match(w.headline, /^Up 1\.5 kg/);
});

test("a real surplus reads as food", () => {
  const probe = build(() => [entry("x", 1)], () => 90, 90);
  const burn = burnOf(probe);
  // About 1,100 kcal a day over for the last week: roughly 1 kg.
  const s = build((n) => [entry(day(n), n <= 7 ? burn + 1100 : burn)], (n) => (n <= 7 ? 90 + (7 - n) * 0.14 : 90), 91);
  const w = explainWeek(s, TODAY)!;
  assert.equal(w.verdict, "food-up");
  assert.ok(w.foodKg! >= 0.8, `food ${w.foodKg}`);
});

test("a level week reads as steady", () => {
  const probe = build(() => [entry("x", 1)], () => 90, 90);
  const burn = burnOf(probe);
  const s = build((n) => [entry(day(n), burn)], (n) => 90 + (n % 2 ? 0.2 : -0.2), 90.1);
  const w = explainWeek(s, TODAY)!;
  assert.equal(w.verdict, "steady");
  assert.match(w.headline, /^About level/);
});

test("the biggest extra is named when losing weight and not in a deficit", () => {
  const probe = build(() => [entry("x", 1)], () => 90, 90);
  const burn = burnOf(probe);
  const s = build((n) => [entry(day(n), burn - 400), entry(day(n), 400, { meal: "snacks", salt: 0 })], () => 90, 90.1);
  const w = explainWeek(s, TODAY)!;
  assert.ok(w.extras[0]?.label === "snacks");
  assert.ok(w.lines.some((l) => /Biggest extras.*snacks.*Halving the first saves about 200 kcal a day/.test(l)), w.lines.join("|"));
});

test("nothing to say without a recent weigh-in", () => {
  const s = build(() => [entry("x", 2000)], (n) => (n >= 10 ? 90 : null), 90);
  s.weights = s.weights.filter((w) => w.date !== TODAY);
  assert.equal(explainWeek(s, TODAY), null);
});

test("smoothed weight: on a steady loss it sits through the weigh-ins, not a week behind", () => {
  const ws = Array.from({ length: 29 }, (_, i) => ({ id: `${i}`, date: day(28 - i), kg: 90 - (0.5 / 7) * i }));
  const t = smoothedWeight(ws, TODAY)!;
  assert.ok(Math.abs(t - 88) < 0.05, `trend ${t}`);
  const sparse = ws.filter((_, i) => i % 3 === 0);
  const ts = smoothedWeight(sparse, TODAY)!;
  assert.ok(Math.abs(ts - 88) < 0.05, `sparse trend ${ts}`);
});

/* ---------- Heavy mornings after drink, salt or a big day ---------- */

import { trendDetail, weightProjection } from "../../src/app/calc";
import { waterDays } from "../../src/app/weightWhy";

/** Losing 0.35 kg a week, weighing in every other day, with a 1.8 kg jump two days ago after a night out. */
function nightOut(withDrinks: boolean): AppState {
  const s = build(
    (n) => [entry(day(n), 1900), ...(withDrinks && n === 3 ? [entry(day(3), 500, { name: "Lager", alcoholUnits: 8, salt: 0 })] : [])],
    (n) => (n % 2 === 0 ? Math.round((87.4 - (0.05 * (30 - n))) * 10) / 10 + (n === 2 ? 1.8 : 0) : null),
    85.9,
  );
  return s;
}

test("water days: drinks the night before are found and named", () => {
  const w = waterDays(nightOut(true));
  assert.match(w.get(day(2)) ?? "", /8 units of alcohol/);
  assert.equal(waterDays(nightOut(false)).has(day(2)), false);
});

test("a heavy morning after drinks pulls the trend a third as far", () => {
  const s = nightOut(true);
  const wet = waterDays(s);
  const plain = smoothedWeight(s.weights, day(2))!;
  const damped = smoothedWeight(s.weights, day(2), wet)!;
  const before = smoothedWeight(s.weights, day(4), wet)!;
  // Without the food log the jump lifts the trend by about a quarter of a kilo; with it, under 0.1 kg.
  assert.ok(plain - before > 0.2, `plain rise ${plain - before}`);
  assert.ok(damped - before < 0.12, `damped rise ${damped - before}`);
  assert.deepEqual(trendDetail(s.weights, TODAY, wet)!.damped, [day(2)]);
  // The trend keeps falling through it, and the projected pace stays near the real 0.35 kg a week.
  const pr = weightProjection(s.weights, TODAY, 80, wet)!;
  assert.ok(Math.abs(pr.rate! + 0.35) < 0.08, `rate ${pr.rate}`);
});

test("the week's note names the heavy morning", () => {
  const why = explainWeek(nightOut(true), TODAY)!;
  assert.ok(why.lines.some((l) => /counts most of it as short-term/.test(l) && /8 units of alcohol/.test(l)), why.lines.join(" | "));
});

test("a rise that stays is followed: the reason only softens a reading, it doesn't ignore it", () => {
  const ws = Array.from({ length: 20 }, (_, i) => ({ id: `${i}`, date: day(20 - i), kg: 90 }));
  const later = Array.from({ length: 8 }, (_, i) => ({ id: `u${i}`, date: addDays(TODAY, i + 1), kg: 91.5 }));
  const wet = new Map([[TODAY, "6 units of alcohol"]]);
  const all = [...ws, { id: "x", date: TODAY, kg: 91.5 }, ...later];
  assert.ok(smoothedWeight(all, addDays(TODAY, 8), wet)! > 90.9);
});

import { lateWeighIn } from "../../src/app/weightWhy";

/** The night-out trend without drinks, weighed in at 07:10, except two days ago at 16:50. */
function lateDay(): AppState {
  const s = nightOut(false);
  s.weights = s.weights.map((w) => ({ ...w, time: w.date === day(2) ? "16:50" : "07:10" }));
  return s;
}

test("an afternoon weigh-in is treated like a heavy morning", () => {
  const s = lateDay();
  assert.equal(lateWeighIn(s, day(2)), "16:50");
  assert.equal(lateWeighIn(s, day(4)), null);
  assert.match(waterDays(s).get(day(2)) ?? "", /^weighed at 16:50, later than your usual 07:10$/);
  assert.deepEqual(trendDetail(s.weights, TODAY, waterDays(s))!.damped, [day(2)]);
  const why = explainWeek(s, TODAY)!;
  assert.ok(why.lines.some((l) => /was weighed at 16:50/.test(l)), why.lines.join(" | "));
});

test("someone who always weighs in the evening isn't flagged", () => {
  const s = nightOut(false);
  s.weights = s.weights.map((w) => ({ ...w, time: "19:30" }));
  assert.equal(lateWeighIn(s, day(2)), null);
});

test("no time, no flag", () => {
  assert.equal(lateWeighIn(nightOut(false), day(2)), null);
});
