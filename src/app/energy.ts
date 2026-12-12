import { addDays, bmr, foodsOn, maintenanceCalories, suggestTargets, sumNutrients, todayKey, trendWeight, latestWeight } from "./calc";
import { programmeStart, SETTLING_DAYS } from "./review";
import type { AppState, Profile, Targets } from "./types";

/*
 * Measured maintenance: how many calories a day this person burns, worked out from their own
 * logged food and weight trend rather than a formula. Over a few weeks,
 *
 *   maintenance = average intake − (weight change a day × 7,700 kcal a kilo)
 *
 * Eating 2,000 kcal while the trend falls 2 kg in 28 days means burning about 2,550 a day.
 * The same method the better-known tracking apps use. Every figure is an estimate and is shown
 * as a range. Thresholds and wording for review by a dietitian.
 */

/** Roughly 7,700 kcal per kilo of body weight lost or gained. */
export const KCAL_PER_KG = 7700;
/** The longest window used. Older data reflects a different body and routine. */
export const WINDOW_DAYS = 28;
/** Full food days needed in the window. */
export const MIN_FULL_DAYS = 14;
/** Weigh-ins needed in the window, spread over at least MIN_WEIGHT_SPAN days. */
export const MIN_WEIGH_INS = 8;
export const MIN_WEIGHT_SPAN = 14;
/** How far a formula estimate is typically out for one person: about 10 to 20%. Used as its uncertainty. */
const FORMULA_SD_SHARE = 0.12;
/** Day-to-day weight swings from water and food are rarely smaller than this. */
const MIN_RESIDUAL_KG = 0.3;
/** z for a 90% range. */
const Z90 = 1.645;

export type EnergyStatus = "ready" | "building" | "doubtful" | "not-applicable";

export interface EnergyBalance {
  status: EnergyStatus;
  /** Formula maintenance at the current trend weight. */
  formula: number;
  /** Resting burn by formula. Background only. */
  bmr: number;
  /** Measured maintenance, the central figure, when there's enough data. */
  measured: number | null;
  /** 90% range for the measured figure, widened upwards when logging may be missing things. */
  low: number | null;
  high: number | null;
  /** The figure targets use: the measured and formula figures blended by how sure each is. */
  used: number;
  /** Share of `used` that comes from the measured figure, 0 to 1. */
  share: number;
  /** The window the measurement covers. */
  from: string;
  to: string;
  /** Full food days in the window and their average intake. */
  fullDays: number;
  marked: number;
  avgIntake: number | null;
  /** Weigh-ins in the window and the fitted change across it (negative is losing). */
  weighIns: number;
  weightSpan: number;
  kgChange: number | null;
  /** Days with food logged in the window that didn't count as full. */
  partialDays: number;
  /** While building: the earliest date it could be ready, if the user logs every day from now. */
  readyFrom: string | null;
}

const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
const round = (n: number, to: number) => Math.round(n / to) * to;

/**
 * A full day: marked complete in the food diary, or with breakfast, lunch and dinner all logged.
 * Days with a rough estimate never count: the figure has to come from food actually logged.
 * Under 800 kcal is treated as a half-logged day whatever it's marked.
 */
export function isFullDay(state: AppState, date: string): boolean {
  const foods = foodsOn(state, date);
  if (!foods.length || foods.some((f) => f.rough)) return false;
  if (sumNutrients(foods).kcal < 800) return false;
  if ((state.foodDiaryDone ?? []).includes(date)) return true;
  const meals = new Set(foods.map((f) => f.meal));
  return meals.has("breakfast") && meals.has("lunch") && meals.has("dinner");
}

/** Straight-line fit of weight against day. Returns the slope in kg a day and its standard error. */
function fit(points: { x: number; y: number }[]) {
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const slope = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  const sse = points.reduce((s, p) => s + (p.y - (my + slope * (p.x - mx))) ** 2, 0);
  const resid = Math.max(MIN_RESIDUAL_KG, Math.sqrt(sse / Math.max(1, n - 2)));
  return { slope, se: resid / Math.sqrt(sxx) };
}

/**
 * Energy balance over the last four weeks, up to yesterday (today's food isn't finished). The first
 * three weeks are skipped: early weight changes are mostly water and glycogen, which would make the
 * burn look far higher or lower than it is.
 */
export function energyBalance(state: AppState, today = todayKey()): EnergyBalance | null {
  const p = state.profile;
  if (!p) return null;
  const to = addDays(today, -1);
  const weightNow = trendWeight(state.weights, today) ?? latestWeight(state) ?? p.startWeightKg;
  const formula = round(maintenanceCalories(p, weightNow), 10);
  const resting = round(bmr(p, weightNow), 10);
  const start = programmeStart(state);
  const settledFrom = start ? addDays(start, SETTLING_DAYS) : to;
  const windowStart = addDays(to, -(WINDOW_DAYS - 1));
  const from = settledFrom > windowStart ? settledFrom : windowStart;
  const base: EnergyBalance = {
    status: p.lifeStage ? "not-applicable" : "building",
    formula,
    bmr: resting,
    measured: null,
    low: null,
    high: null,
    used: formula,
    share: 0,
    from,
    to,
    fullDays: 0,
    marked: 0,
    avgIntake: null,
    weighIns: 0,
    weightSpan: 0,
    kgChange: null,
    partialDays: 0,
    readyFrom: null,
  };
  if (p.lifeStage) return base;

  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  const done = new Set(state.foodDiaryDone ?? []);
  const full = dates.filter((d) => isFullDay(state, d));
  const marked = full.filter((d) => done.has(d)).length;
  const partialDays = dates.filter((d) => !full.includes(d) && foodsOn(state, d).some((f) => !f.rough)).length;
  // The morning weigh-in after the last food day reflects that day, so today's counts.
  const weights = state.weights.filter((w) => w.date >= from && w.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const weightSpan = weights.length ? daysBetween(weights[0].date, weights[weights.length - 1].date) : 0;
  Object.assign(base, { fullDays: full.length, marked, partialDays, weighIns: weights.length, weightSpan });

  if (full.length < MIN_FULL_DAYS || weights.length < MIN_WEIGH_INS || weightSpan < MIN_WEIGHT_SPAN) {
    // Earliest date it could be ready, logging and weighing in every day from today.
    const needDays = Math.max(MIN_FULL_DAYS - full.length, MIN_WEIGH_INS - weights.length, 0);
    const spanFrom = weights.length ? weights[0].date : from > today ? from : today;
    const bySpan = addDays(spanFrom, MIN_WEIGHT_SPAN);
    const byCount = addDays(from > today ? from : today, needDays);
    // Data older than the window drops off, so a window that slides past the start can't hold it.
    base.readyFrom = bySpan > byCount ? bySpan : byCount;
    return base;
  }

  const intakes = full.map((d) => sumNutrients(foodsOn(state, d)).kcal);
  const avgIntake = intakes.reduce((a, b) => a + b, 0) / intakes.length;
  const sdIntake = Math.sqrt(intakes.reduce((s, k) => s + (k - avgIntake) ** 2, 0) / Math.max(1, intakes.length - 1));
  const { slope, se } = fit(weights.map((w) => ({ x: daysBetween(from, w.date), y: w.kg })));
  const measured = avgIntake - slope * KCAL_PER_KG;
  const sdMeasured = Math.sqrt((se * KCAL_PER_KG) ** 2 + (sdIntake / Math.sqrt(intakes.length)) ** 2);
  // People tend to log less than they eat, which makes the measured burn look low. Allow for that on
  // the upper side: more when fewer of the days were full.
  const gaps = 1 - full.length / dates.length;
  const upside = avgIntake * (0.05 + 0.1 * gaps);
  const low = round(measured - Z90 * sdMeasured, 50);
  const high = round(measured + Z90 * sdMeasured + upside, 50);
  const kgChange = Math.round(slope * daysBetween(from, to) * 10) / 10;
  Object.assign(base, { measured: round(measured, 10), low, high, avgIntake: Math.round(avgIntake), kgChange });

  // A burn below the resting figure, or far above the formula, usually means food is missing from the log
  // or the scales moved for another reason. Shown, but not used for targets.
  if (measured < resting * 1.1 || measured > formula * 1.6) {
    base.status = "doubtful";
    return base;
  }
  // Blend by how sure each figure is: the measured one takes over as the data builds.
  const vf = (formula * FORMULA_SD_SHARE) ** 2;
  const vm = sdMeasured ** 2;
  const share = vf / (vf + vm);
  base.share = Math.round(share * 100) / 100;
  base.used = round(share * measured + (1 - share) * formula, 10);
  base.status = "ready";
  return base;
}

/**
 * Targets from the user's details, using measured maintenance when it's ready. Same limits as the
 * formula: a deficit of up to 500 kcal and 20% of maintenance, and never below the floor.
 */
export function targetsFor(state: AppState, profile: Profile = state.profile!): { targets: Targets; basis: "formula" | "measured" } {
  const weight = latestWeight(state) ?? profile.startWeightKg;
  const e = energyBalance({ ...state, profile });
  const measured = e?.status === "ready";
  const targets = suggestTargets(profile, weight, measured ? e!.used : undefined);
  // Keep the user's own activity goal if they set one.
  if (profile.targets?.weeklyActivity) targets.weeklyActivity = profile.targets.weeklyActivity;
  return { targets, basis: measured ? "measured" : "formula" };
}
