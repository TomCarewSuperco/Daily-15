import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, maintenanceCalories, suggestTargets } from "../../src/app/calc";
import { energyBalance, isFullDay, KCAL_PER_KG, targetsFor } from "../../src/app/energy";
import { weeklyReview } from "../../src/app/review";
import { emptyStateForTests as empty } from "./fixtures";
import type { AppState, Meal } from "../../src/app/types";

const TODAY = "2026-12-12";
const day = (n: number) => addDays(TODAY, -n);

/** Seeded random numbers, so the simulations are the same every run. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

interface Person {
  /** The true daily burn. */
  burn: number;
  /** Average eaten a day. */
  eat: number;
  /** Share of food left out of the log. */
  underLog?: number;
  /** Chance a day is logged in full and marked complete. */
  logRate?: number;
  /** Chance of a weigh-in on a given day. */
  weighRate?: number;
  /** Day-to-day water swing on the scales, kg. */
  water?: number;
  /** Days of history. */
  days?: number;
  /** An extra kcal a day for one week, the week before last. */
  bigWeek?: number;
  seed?: number;
}

/** Simulates a person with a known burn: daily food, true weight from the energy balance, noisy weigh-ins. */
function simulate({ burn, eat, underLog = 0, logRate = 0.85, weighRate = 0.7, water = 0.5, days = 60, bigWeek = 0, seed = 1 }: Person): AppState {
  const r = rng(seed);
  const profile = { name: "", age: 40, sex: "male" as const, heightCm: 180, startWeightKg: 95, targetWeightKg: 85, experience: "beginner" as const, activityLevel: "light" as const, goal: "lose-fat" as const };
  const s: AppState = { ...empty(), profile: { ...profile, targets: suggestTargets(profile), targetsCustomised: false } };
  s.foodDiaryDone = [];
  let kg = 95;
  let id = 0;
  for (let n = days; n >= 0; n--) {
    const d = day(n);
    const extra = n >= 8 && n < 15 ? bigWeek : 0;
    const eaten = eat + extra + normal(r) * 350;
    if (n > 0 && r() < logRate) {
      const logged = eaten * (1 - underLog);
      const meals: Meal[] = ["breakfast", "lunch", "dinner"];
      meals.forEach((meal, i) => s.foods.push({ id: `f${++id}`, date: d, meal, name: meal, portion: "1", kcal: logged * [0.25, 0.35, 0.4][i], protein: 40, carbs: 80, fat: 20, fibre: 10, estimated: false }));
      s.foodDiaryDone!.push(d);
    }
    if (r() < weighRate) s.weights.push({ id: `w${++id}`, date: d, kg: Math.round((kg + normal(r) * water) * 10) / 10 });
    kg += (eaten - burn) / KCAL_PER_KG;
  }
  return s;
}

test("too early: shows the formula and when the measured figure is due", () => {
  const s = simulate({ burn: 2600, eat: 2100, days: 25 });
  const e = energyBalance(s, TODAY)!;
  assert.equal(e.status, "building");
  assert.equal(e.used, e.formula);
  assert.ok(e.readyFrom && e.readyFrom > TODAY);
});

test("the first three weeks are skipped", () => {
  const e = energyBalance(simulate({ burn: 2600, eat: 2100, days: 40 }), TODAY)!;
  assert.ok(e.from >= addDays(day(40), 21));
});

test("measured burn lands close to the true burn for a steady logger", () => {
  const e = energyBalance(simulate({ burn: 2600, eat: 2100, seed: 3 }), TODAY)!;
  assert.equal(e.status, "ready");
  assert.ok(Math.abs(e.measured! - 2600) < 300, `measured ${e.measured}`);
  assert.ok(e.low! <= 2600 && e.high! >= 2600, `${e.low} to ${e.high}`);
});

test("across 200 simulated people the range covers the true burn about nine times in 10", () => {
  let covered = 0;
  let ready = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed * 7);
    const burn = 2200 + Math.round(r() * 900);
    const e = energyBalance(simulate({ burn, eat: burn - 300 - r() * 400, seed, logRate: 0.6 + r() * 0.4, weighRate: 0.4 + r() * 0.6, water: 0.3 + r() * 0.5 }), TODAY)!;
    if (e.status !== "ready" && e.status !== "doubtful") continue;
    ready++;
    if (e.low! <= burn && e.high! >= burn) covered++;
  }
  assert.ok(ready >= 150, `ready ${ready}`);
  assert.ok(covered / ready >= 0.85, `covered ${covered} of ${ready}`);
});

test("patchy logging widens the range", () => {
  const steady = energyBalance(simulate({ burn: 2600, eat: 2100, logRate: 1, seed: 5 }), TODAY)!;
  const patchy = energyBalance(simulate({ burn: 2600, eat: 2100, logRate: 0.6, seed: 5 }), TODAY)!;
  assert.ok(patchy.high! - patchy.low! > steady.high! - steady.low!);
});

test("a big week in the middle doesn't throw the figure", () => {
  const e = energyBalance(simulate({ burn: 2600, eat: 2100, bigWeek: 900, seed: 9 }), TODAY)!;
  assert.equal(e.status, "ready");
  assert.ok(Math.abs(e.measured! - 2600) < 350, `measured ${e.measured}`);
});

test("a log that leaves out half the food is flagged rather than used", () => {
  const e = energyBalance(simulate({ burn: 2600, eat: 2400, underLog: 0.5, seed: 11 }), TODAY)!;
  assert.equal(e.status, "doubtful");
  assert.equal(e.used, e.formula);
});

test("the blend leans on the measured figure as the data builds", () => {
  const thin = energyBalance(simulate({ burn: 3000, eat: 2500, logRate: 0.55, weighRate: 0.35, seed: 13 }), TODAY)!;
  const rich = energyBalance(simulate({ burn: 3000, eat: 2500, logRate: 1, weighRate: 1, water: 0.3, seed: 13 }), TODAY)!;
  assert.equal(rich.status, "ready");
  assert.ok(rich.share > 0.5, `share ${rich.share}`);
  if (thin.status === "ready") assert.ok(thin.share < rich.share);
  assert.ok(rich.used > rich.formula, "a higher true burn pulls the figure up");
});

test("targets from measured maintenance keep the same limits", () => {
  const s = simulate({ burn: 3000, eat: 2500, logRate: 1, weighRate: 1, water: 0.3, seed: 13 });
  const e = energyBalance(s, TODAY)!;
  const { targets, basis } = targetsFor({ ...s }, s.profile!);
  // targetsFor uses the real today, so check the rule directly with the measured figure.
  const t = suggestTargets(s.profile!, 95, e.used);
  assert.equal(t.calories, Math.round((e.used - Math.min(500, e.used * 0.2)) / 10) * 10);
  assert.ok(basis === "formula" || basis === "measured");
  assert.ok(targets.calories >= 1500);
  const low = suggestTargets(s.profile!, 95, 1700);
  assert.equal(low.calories, 1500, "never below the floor");
});

test("a day counts as full when marked complete or with all three main meals", () => {
  const s = simulate({ burn: 2600, eat: 2100, days: 3, logRate: 1, seed: 2 });
  const d = s.foodDiaryDone![0];
  assert.ok(isFullDay(s, d));
  s.foodDiaryDone = [];
  assert.ok(isFullDay(s, d), "three main meals");
  s.foods = s.foods.filter((f) => !(f.date === d && f.meal === "dinner"));
  assert.ok(!isFullDay(s, d), "no dinner, not marked");
  s.foodDiaryDone = [d];
  assert.ok(isFullDay(s, d), "marked complete");
});

test("not used in pregnancy", () => {
  const s = simulate({ burn: 2600, eat: 2100 });
  s.profile!.lifeStage = { kind: "pregnant" };
  assert.equal(energyBalance(s, TODAY)!.status, "not-applicable");
});

test("formula figure matches the existing calculation", () => {
  const s = simulate({ burn: 2600, eat: 2100, days: 10 });
  const e = energyBalance(s, TODAY)!;
  assert.ok(Math.abs(e.formula - maintenanceCalories(s.profile!, 95)) < 60);
});

test("the weekly review quotes the measured burn when it suggests a change", () => {
  const s = simulate({ burn: 3000, eat: 1700, logRate: 1, weighRate: 1, water: 0.3, seed: 21 });
  s.profile!.targets.calories = 1700;
  const r = weeklyReview(s, day(1));
  assert.equal(r.status, "too-fast");
  assert.match(r.adjustment?.reason ?? "", /you burn about [\d,]+ kcal a day \(likely/);
});
