import { formatWeightAmount } from "./units";
import {
  addDays,
  ALCOHOL_UNITS_PER_WEEK,
  alcoholUnits,
  coverage,
  fiveADayOn,
  foodsOn,
  formatDay,
  lastNDays,
  limitsFor,
  maintenanceCalories,
  sumNutrients,
  todayKey,
  trendWeight,
  type Extra,
} from "./calc";
import type { AppState, FocusGoal, Targets } from "./types";
import { lifeStageOf } from "./pregnancy";
import { formatLength } from "./units";
import { STRENGTH_DAYS, weeklyActivity } from "./activity";
import { kindOf } from "./data";
import { energyBalance } from "./energy";

/** How many days of each kind of 15 this week. */
export function dayMix(state: AppState, days: string[]): Partial<Record<"strength" | "pilates" | "yoga" | "recovery", number>> {
  const out: Partial<Record<"strength" | "pilates" | "yoga" | "recovery", number>> = {};
  for (const d of days) {
    const r = state.routineLogs[d];
    const k = r?.finished ? kindOf(r.mode) : null;
    if (k) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/*
 * Weekly review: rule-based coaching from the last seven complete days.
 *
 * Every rule, threshold and piece of wording lives in this file so a registered
 * dietitian can review it in one place. The review never sets a calorie target
 * below the floor, never changes it by more than 150 kcal at a time, and waits
 * two weeks after an accepted change before suggesting another.
 */

export interface ReviewPoint {
  id: string;
  text: string;
  detail?: string;
  focus?: boolean;
  /** Higher shows first. Focus areas get a boost. */
  priority: number;
  /** What to do, as a daily habit: the wording used when it's committed to. */
  action?: string;
}

export interface Adjustment {
  text: string;
  reason: string;
  change: Partial<Targets>;
}

export type WeightStatus = "settling" | "on-track" | "too-fast" | "stalled" | "flat-week" | "over-target" | "gaining" | "not-enough-data" | "not-applicable";

export interface WeeklyReview {
  start: string;
  end: string;
  headline: string;
  status: WeightStatus;
  /** What went well, most notable first. Up to five. */
  wins: string[];
  /** The single most useful change for next week. */
  tryThis: ReviewPoint | null;
  /** Other suggestions, shown collapsed. */
  moreIdeas: ReviewPoint[];
  /** What the weight did, when the headline leads with a win instead. */
  weightNote: string | null;
  /** Days since the first thing was logged, counting the review's last day. */
  daysIn: number;
  moreOf: ReviewPoint[];
  lessOf: ReviewPoint[];
  adjustment: Adjustment | null;
  notes: string[];
  /** Days of the week with food logged, estimated (a rough-day entry) or missing. */
  foodCoverage: { logged: number; estimated: number; missing: number };
}

const STEP_KCAL = 150;
const FOCUS_BOOST = 25;
const MIN_FOOD_DAYS = 4;
const MIN_WEIGH_INS = 3;
/** The first three weeks: weight isn't judged while the body adjusts to new training and eating. */
export const SETTLING_DAYS = 21;
/** A day with this many units or more is a big session. */
const BIG_SESSION_UNITS = 8;
const STRENGTH = new Set(["Weight training", "Circuit training", "HIIT", "Pilates"]);

const round = (n: number, dp = 0) => Math.round(n * 10 ** dp) / 10 ** dp;
const fmt = (n: number) => Math.round(n).toLocaleString("en-GB");
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const num = (n: number) => (n < 10 ? NUM[n] : String(n));
/** 3.5 as 'three and a half', 1 as 'a day'. */
const daysWords = (n: number) => {
  const h = Math.round(n * 2) / 2;
  const whole = Math.floor(h);
  if (h === 0.5) return "half a day";
  if (h === 1) return "a full day";
  return `${whole < 10 ? NUM[whole] : whole}${h > whole ? " and a half" : ""} days`;
};

/**
 * One day far above the rest. A single big day is easy to miss in a weekly average, and on a moderate
 * deficit it can cancel several days of progress. Threshold: 700 kcal above both the other days' mean
 * and the target. Wording for review by a dietitian.
 */
export function bigDay(state: AppState, days: string[], targetKcal: number): { d: string; kcal: number; over: number; others: number } | null {
  const logged = days.map((d) => ({ d, kcal: sumNutrients(foodsOn(state, d)).kcal })).filter((x) => x.kcal > 0);
  if (logged.length < 4) return null;
  const top = logged.reduce((a, b) => (b.kcal > a.kcal ? b : a));
  const rest = logged.filter((x) => x !== top);
  const others = rest.reduce((t2, x) => t2 + x.kcal, 0) / rest.length;
  if (top.kcal - others < 700 || top.kcal - targetKcal < 700) return null;
  return { d: top.d, kcal: top.kcal, over: top.kcal - targetKcal, others };
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** A food name as it reads in a sentence: 'Beer, bitter' as 'bitter beer', 'Bolognese sauce (with meat), homemade (richer)' as 'bolognese sauce'. */
export function readableFood(name: string): string {
  const parts = name.replace(/\s*\([^)]*\)/g, "").trim().split(/,\s*/);
  const [head, second] = parts;
  const how = /homemade|retail|cooked|raw|grilled|roast|boiled|fried|baked|takeaway|average|bakery|packet|tinned|frozen|fresh|dried|drained/i;
  const out = second && !head.includes(" ") && !second.includes(" ") && !how.test(second) ? `${second} ${head}` : head;
  return out.toLowerCase();
}

function topContributors(state: AppState, days: string[], field: "kcal" | Extra, n = 3, foodOnly = false): string[] {
  const set = new Set(days);
  const byName = new Map<string, number>();
  for (const f of state.foods) {
    if (!set.has(f.date)) continue;
    if (foodOnly && (f.alcoholUnits ?? 0) > 0) continue;
    const v = f[field];
    if (typeof v !== "number" || v <= 0) continue;
    const name = readableFood(f.name);
    byName.set(name, (byName.get(name) ?? 0) + v);
  }
  return [...byName.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name]) => name);
}

const dow = (d: string) => new Date(`${d}T12:00:00`).getDay();
/**
 * Friday to Sunday against Monday to Thursday in one week. A run of bigger days is easy to miss when
 * no single day stands out. Needs two logged days of each.
 */
export function weekendExcess(state: AppState, days: string[]): { extra: number; weekdayMean: number; weekend: { d: string; kcal: number }[] } | null {
  const logged = days.map((d) => ({ d, kcal: sumNutrients(foodsOn(state, d)).kcal })).filter((x) => x.kcal > 0);
  const weekday = logged.filter((x) => [1, 2, 3, 4].includes(dow(x.d)));
  const weekend = logged.filter((x) => [5, 6, 0].includes(dow(x.d)));
  if (weekday.length < 2 || weekend.length < 2) return null;
  const weekdayMean = weekday.reduce((t2, x) => t2 + x.kcal, 0) / weekday.length;
  const extra = weekend.reduce((t2, x) => t2 + Math.max(0, x.kcal - weekdayMean), 0);
  return { extra, weekdayMean, weekend };
}
/** A big weekend: 1,200 kcal or more above the weekday pattern, with at least two of the days well above it. */
const isBigWeekend = (w: ReturnType<typeof weekendExcess>) => !!w && w.extra >= 1200 && w.weekend.filter((x) => x.kcal >= w.weekdayMean + 300).length >= 2;

/** Waist change between the latest measurement (in the last five weeks) and one three to six weeks before it. */
export function waistChange(state: AppState, end: string): { cm: number; weeks: number } | null {
  const ms = state.measurements.filter((m) => m.waistCm && m.date <= end).sort((a, b) => a.date.localeCompare(b.date));
  const last = ms[ms.length - 1];
  if (!last || last.date <= addDays(end, -35)) return null;
  const earlier = ms.filter((m) => m.date <= addDays(last.date, -21) && m.date >= addDays(last.date, -42)).shift();
  if (!earlier) return null;
  const days = (new Date(`${last.date}T12:00:00`).getTime() - new Date(`${earlier.date}T12:00:00`).getTime()) / 86400000;
  return { cm: round(last.waistCm! - earlier.waistCm!, 1), weeks: Math.round(days / 7) };
}

/** Days since the last waist measurement, or null if there's never been one. */
function daysSinceWaist(state: AppState, end: string): number | null {
  const last = state.measurements.filter((m) => m.waistCm && m.date <= end).map((m) => m.date).sort().pop();
  return last ? Math.round((new Date(`${end}T12:00:00`).getTime() - new Date(`${last}T12:00:00`).getTime()) / 86400000) : null;
}

const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);

/** The first day anything was logged: food, a weigh-in, a routine or a workout. */
export function programmeStart(state: AppState): string | null {
  const dates = [
    ...state.foods.filter((f) => !f.rough).map((f) => f.date),
    ...state.weights.map((w) => w.date),
    ...Object.keys(state.routineLogs),
    ...state.workouts.map((w) => w.date),
  ];
  return dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : null;
}

/** Heaviest weight lifted for each exercise on each date. */
export function bestLifts(state: AppState): Map<string, { date: string; kg: number }[]> {
  const out = new Map<string, { date: string; kg: number }[]>();
  // Weights held in the daily 15 count too.
  for (const log of Object.values(state.routineLogs).sort((x, y) => x.date.localeCompare(y.date))) {
    for (const [name, kg] of Object.entries(log.weights ?? {})) if (kg > 0) out.set(name, [...(out.get(name) ?? []), { date: log.date, kg }]);
  }
  for (const w of [...state.workouts].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const e of w.exercises) {
      const top = Math.max(0, ...e.sets.map((x) => (x.reps > 0 ? x.weightKg : 0)));
      if (top > 0) out.set(e.name, [...(out.get(e.name) ?? []), { date: w.date, kg: top }]);
    }
  }
  for (const xs of out.values()) xs.sort((x, y) => x.date.localeCompare(y.date));
  return out;
}

/** The exercise with the biggest rise in weight lifted, from its first session to one in `days`. */
export function liftProgress(state: AppState, days: string[]): { name: string; from: number; to: number } | null {
  const set = new Set(days);
  let best: { name: string; from: number; to: number; rise: number } | null = null;
  for (const [name, xs] of bestLifts(state)) {
    const recent = xs.filter((x) => set.has(x.date));
    if (!recent.length || xs[0].date >= recent[0].date) continue;
    const from = xs[0].kg;
    const to = Math.max(...recent.map((x) => x.kg));
    const rise = (to - from) / from;
    if (to > from && (!best || rise > best.rise)) best = { name, from, to, rise };
  }
  return best && { name: best.name, from: best.from, to: best.to };
}

/** Reviews the seven days ending `end` (default: yesterday, the last complete day). */
export function weeklyReview(state: AppState, end = addDays(todayKey(), -1)): WeeklyReview {
  const p = state.profile!;
  const t = p.targets;
  const limits = limitsFor(p);
  const focus = new Set<FocusGoal>(p.focus ?? []);
  const kg = (n: number) => formatWeightAmount(n, p.weightUnit ?? "kg");
  const days = lastNDays(7, end);
  const start = days[0];
  const losing = p.goal === "lose-fat" || p.goal === "lose-weight";
  const floor = p.sex === "male" ? 1500 : 1200;

  // Food
  const foodDays = days.filter((d) => foodsOn(state, d).length > 0);
  // Estimated days fill the picture; changing the calorie target needs days actually logged.
  const estimatedDays = foodDays.filter((d) => foodsOn(state, d).some((f) => f.rough));
  const loggedDays = foodDays.filter((d) => !estimatedDays.includes(d));
  const realDays = foodDays.filter((d) => foodsOn(state, d).some((f) => !f.rough));
  // Days marked complete give a truer average: half-logged days drag it down.
  const doneSet = new Set(state.foodDiaryDone ?? []);
  const completeDays = loggedDays.filter((d) => doneSet.has(d));
  const basisDays = completeDays.length >= MIN_FOOD_DAYS ? completeDays : foodDays;
  const totals = basisDays.map((d) => ({ d, n: sumNutrients(foodsOn(state, d)), entries: foodsOn(state, d) }));
  const avg = (f: (x: (typeof totals)[number]) => number) => (totals.length ? totals.reduce((s, x) => s + f(x), 0) / totals.length : 0);
  const avgKcal = avg((x) => x.n.kcal);
  const avgProtein = avg((x) => x.n.protein);
  const avgFibre = avg((x) => x.n.fibre);
  const avgFiveADay = avg((x) => fiveADayOn(state, x.d));
  // Only average a limit over days where most of the food has that value, so gaps don't look like good news.
  const avgExtra = (field: Extra) => {
    const known = totals.filter((x) => coverage(x.entries, field) >= 0.6);
    return known.length >= 3 ? known.reduce((s, x) => s + (x.n[field] ?? 0), 0) / known.length : null;
  };
  const avgSat = avgExtra("satFat");
  const avgSugars = avgExtra("sugars");
  const avgSalt = avgExtra("salt");
  const units = alcoholUnits(state, days);
  const drinkDays = days.filter((d) => foodsOn(state, d).some((f) => (f.alcoholUnits ?? 0) > 0)).length;
  const isWeekend = (d: string) => [0, 6].includes(new Date(`${d}T12:00:00`).getDay());
  const weekend = totals.filter((x) => isWeekend(x.d));
  const weekday = totals.filter((x) => !isWeekend(x.d));
  const mean = (xs: typeof totals) => (xs.length ? xs.reduce((s, x) => s + x.n.kcal, 0) / xs.length : 0);
  const breakfasts = totals.map((x) => x.entries.filter((e) => e.meal === "breakfast")).filter((b) => b.length);
  const breakfastProtein = breakfasts.length ? breakfasts.reduce((s, b) => s + sumNutrients(b).protein, 0) / breakfasts.length : null;
  // Protein at each main meal, averaged over the days that meal was logged.
  const mealProtein = (meal: "breakfast" | "lunch" | "dinner") => {
    const ms = totals.map((x) => x.entries.filter((e) => e.meal === meal)).filter((m) => m.length);
    return ms.length >= 3 ? ms.reduce((t2, m) => t2 + sumNutrients(m).protein, 0) / ms.length : null;
  };

  // Age and sex. From about 50 muscle and bone are lost faster, so strength and protein at each meal
  // matter more; from 65 balance work is added. For women around the menopause, strength and calcium
  // protect bone and weight tends to move to the waist. Wording and thresholds for review by a dietitian and PT.
  const older = p.age >= 50;
  const oldest = p.age >= 65;
  const menopause = p.sex === "female" && p.age >= 45 && p.age <= 60;

  // Movement
  // Days off ill aren't held against anyone. Planned rest days (up to two a week) are part of the plan.
  const sickSet = new Set(state.sickDays ?? []);
  const sickDays = days.filter((d) => sickSet.has(d));
  const restDays = days.filter((d) => state.restDays.includes(d) && !sickSet.has(d)).slice(0, 2);
  const unwell = sickDays.length >= 2;
  const stepDays = days.filter((d) => !sickSet.has(d)).map((d) => state.activity[d]?.steps ?? 0).filter((s) => s > 0);
  const avgSteps = stepDays.length ? stepDays.reduce((a, b) => a + b, 0) / stepDays.length : null;
  const activeDays = days.filter((d) => state.routineLogs[d]?.finished || state.workouts.some((w) => w.date === d)).length;
  // Days neither active, planned rest nor off ill.
  const missedDays = days.filter((d) => !(state.routineLogs[d]?.finished || state.workouts.some((w) => w.date === d)) && !sickSet.has(d) && !restDays.includes(d)).length;
  const strengthSessions = state.workouts.filter((w) => days.includes(w.date) && STRENGTH.has(w.category)).length;
  // The weekly goal: 150 minutes with vigorous counting double, and strength on two days (the daily 15 counts).
  const goal = weeklyActivity(state, end);
  const avgWater = days.reduce((s, d) => s + (state.water[d] ?? 0), 0) / 7;

  // Weight trend
  const weighIns14 = state.weights.filter((w) => w.date > addDays(end, -14) && w.date <= end).length;
  const trendNow = trendWeight(state.weights, end);
  const trend7 = trendWeight(state.weights, addDays(end, -7));
  const trend14 = trendWeight(state.weights, addDays(end, -14));
  const change7 = trendNow !== null && trend7 !== null ? trendNow - trend7 : null;
  const change14 = trendNow !== null && trend14 !== null ? trendNow - trend14 : null;
  const pct7 = change7 !== null && trendNow ? (change7 / trendNow) * 100 : null;
  const pct14 = change14 !== null && trendNow ? (change14 / trendNow) * 100 : null;
  const recentlyAdjusted = !!p.adjustedAt && p.adjustedAt > addDays(end, -14);
  const startDate = programmeStart(state);
  const daysIn = startDate && startDate <= end ? daysBetween(startDate, end) + 1 : 0;
  const settling = daysIn > 0 && daysIn < SETTLING_DAYS;
  const firstWeek = startDate ? lastNDays(7, addDays(startDate, 6)) : [];
  const comparable = daysIn >= 14;

  const moreOf: ReviewPoint[] = [];
  const lessOf: ReviewPoint[] = [];
  const notes: string[] = [];
  const wins: string[] = [];
  let adjustment: Adjustment | null = null;
  let status: WeightStatus = "not-applicable";
  let headline = "";
  // Lead with what went well when the weight has nothing useful to say this week.
  let winLed = false;
  let weightNote: string | null = null;
  // On track overall but one fast week: not described as a steady rate.
  let fastWeek = false;

  const add = (to: ReviewPoint[], pt: Omit<ReviewPoint, "priority" | "focus"> & { priority: number; goals?: FocusGoal[] }) => {
    const isFocus = !!pt.goals?.some((g) => focus.has(g));
    to.push({ id: pt.id, text: pt.text, detail: pt.detail, focus: isFocus, priority: pt.priority + (isFocus ? FOCUS_BOOST : 0), ...(pt.action ? { action: pt.action } : {}) });
  };

  // Maintenance measured from the user's own log and weight trend, when there's enough of both.
  const energy = losing || p.goal === "build-muscle" || p.goal === "maintain" ? energyBalance(state, addDays(end, 1)) : null;
  const measuredBurn = energy?.status === "ready" ? energy : null;
  const burnLine = measuredBurn ? ` From your food log and weight trend, you burn about ${fmt(measuredBurn.used)} kcal a day (likely ${fmt(measuredBurn.low!)} to ${fmt(measuredBurn.high!)}).` : "";
  const enoughFood = foodDays.length >= MIN_FOOD_DAYS && realDays.length >= 2;
  const enoughForTarget = realDays.length >= MIN_FOOD_DAYS;
  if (estimatedDays.length) notes.push(`${estimatedDays.length} of 7 days ${estimatedDays.length === 1 ? "was" : "were"} estimated rather than logged, so treat the food advice as approximate.`);

  /* ---------- Weight and the calorie target ---------- */
  if ((losing || p.goal === "build-muscle" || p.goal === "maintain") && settling) {
    // Wording for review by a dietitian and personal trainer.
    status = "settling";
    winLed = true;
    const first = [...state.weights].sort((a, b) => a.date.localeCompare(b.date))[0];
    const up = first && trendNow !== null ? trendNow - first.kg : null;
    weightNote =
      up !== null && up >= 0.3
        ? `Weight is up ${kg(up)} since you started. That's common in the first weeks of new training: working muscles hold extra water while they repair and refill their energy stores, and new food and salt habits add to it. It usually settles within two to four weeks. The review starts judging your trend in week four.`
        : `Week ${Math.ceil(daysIn / 7)} of your first three. Weight moves around while your body adjusts, so the review starts judging your trend in week four. What you do each day is what counts now.`;
    if (weighIns14 < MIN_WEIGH_INS) notes.push("Weigh in at least three times a week, first thing in the morning, so there's a reliable trend by week four.");
  } else if (losing || p.goal === "build-muscle" || p.goal === "maintain") {
    if (weighIns14 < MIN_WEIGH_INS || pct7 === null) {
      status = "not-enough-data";
      headline = "Not enough weigh-ins to judge your trend yet.";
      winLed = true;
      weightNote = "Not enough weigh-ins to judge your weight trend yet.";
      notes.push("Weigh in at least three times a week, first thing in the morning, for a reliable trend.");
    } else if (losing) {
      // Too fast means over two weeks, not one: a single fast week is often water. Wording for review by a dietitian.
      const fastTwoWeeks = pct14 !== null && pct14 / 2 <= -1;
      if (pct7 <= -1 && !fastTwoWeeks) {
        status = "on-track";
        fastWeek = true;
        headline = `Trend weight down ${kg(change7!)} this week, faster than usual.`;
        notes.push("One fast week is often water rather than fat. If it's as fast next week, the review will suggest eating a little more.");
      } else if (pct7 <= -1 && enoughForTarget && avgKcal < t.calories - 150) {
        // Losing fast because of eating under the target: the target is fine, the intake isn't reaching it.
        status = "too-fast";
        headline = `You lost ${kg(change7!)} on the trend line this week, while averaging ${fmt(avgKcal)} kcal against your ${fmt(t.calories)} target.`;
        notes.push(`Eating up to your target, about ${fmt(t.calories - avgKcal)} kcal a day more, ideally as protein, should slow it to a steadier rate. The target itself doesn't need to change. If your logging misses things, the gap may be smaller than it looks.`);
      } else if (pct7 <= -1) {
        status = "too-fast";
        headline = `You lost ${kg(change7!)} on the trend line this week. That's faster than is easy to sustain.`;
        if (!recentlyAdjusted) {
          adjustment = {
            text: `Raise your target to ${fmt(t.calories + STEP_KCAL)} kcal`,
            reason: `Losing more than 1% of body weight a week makes it harder to keep muscle and stick with the plan. A little more food, ideally protein, slows it to a steadier rate.${burnLine}`,
            change: { calories: t.calories + STEP_KCAL },
          };
        }
      } else if (pct7 <= -0.25) {
        status = "on-track";
        headline = `On track. Trend weight down ${kg(change7!)} this week.`;
      } else if (pct14 !== null && pct14 > -0.4) {
        if (!enoughForTarget) {
          status = "stalled";
          headline = "Weight has been steady for two weeks.";
          notes.push(`Log food on at least ${MIN_FOOD_DAYS} days so the review can tell whether to change your target.`);
        } else if (avgKcal > t.calories + 100) {
          status = "over-target";
          headline = `Weight has been steady for two weeks while you averaged ${fmt(avgKcal)} kcal, ${fmt(avgKcal - t.calories)} above your target.`;
          notes.push("Getting closer to your current target is the first step. Changing it wouldn't help yet.");
        } else {
          status = "stalled";
          headline = `Weight has been steady for two weeks at an average of ${fmt(avgKcal)} kcal a day.`;
          if (!recentlyAdjusted) {
            const next = Math.max(floor, t.calories - STEP_KCAL);
            if (next < t.calories) {
              adjustment = {
                text: `Lower your target to ${fmt(next)} kcal`,
                reason: `${measuredBurn ? `Your log and weight trend put your burn at about ${fmt(measuredBurn.used)} kcal a day, close to what you're eating.` : "Your needs may be lower than estimated, or have fallen as you've lost weight."} A small change of ${fmt(t.calories - next)} kcal is enough. Adding about 2,000 steps a day instead would have a similar effect.`,
                change: { calories: next },
              };
            } else {
              notes.push("Your target is already at the minimum this app suggests. Add steps or activity rather than eating less, and consider speaking to your GP or a registered dietitian.");
            }
          }
        }
      } else {
        status = "flat-week";
        headline = "Weight was steady this week. One flat week is normal, often water. Keep going.";
        winLed = true;
        weightNote = "Weight was steady this week. One flat week is normal, often water.";
      }
    } else if (p.goal === "build-muscle") {
      if (pct7 >= 0.5) {
        status = "too-fast";
        headline = `You gained ${kg(change7!)} this week, faster than muscle can be built.`;
        if (!recentlyAdjusted) adjustment = { text: `Lower your target to ${fmt(t.calories - STEP_KCAL)} kcal`, reason: "Gaining more than about 0.5% of body weight a week is mostly fat.", change: { calories: t.calories - STEP_KCAL } };
      } else if (pct14 !== null && pct14 <= 0 && enoughForTarget && avgKcal >= t.calories - 100) {
        status = "stalled";
        headline = "No weight gain for two weeks.";
        if (!recentlyAdjusted) adjustment = { text: `Raise your target to ${fmt(t.calories + STEP_KCAL)} kcal`, reason: "Building muscle needs a small, steady surplus.", change: { calories: t.calories + STEP_KCAL } };
      } else {
        status = "on-track";
        headline = "Steady progress this week.";
      }
    } else {
      if (change14 !== null && Math.abs(change14) > 1 && enoughForTarget) {
        status = change14 > 0 ? "gaining" : "too-fast";
        headline = `Weight has moved ${change14 > 0 ? "up" : "down"} ${kg(change14)} in two weeks.`;
        if (!recentlyAdjusted) {
          const delta = change14 > 0 ? -100 : 100;
          adjustment = { text: `${delta < 0 ? "Lower" : "Raise"} your target to ${fmt(t.calories + delta)} kcal`, reason: "A small change keeps your weight steady.", change: { calories: Math.max(floor, t.calories + delta) } };
        }
      } else {
        status = "on-track";
        headline = "Weight steady, as planned.";
      }
    }
  } else {
    headline = activeDays >= 5 ? `Active on ${activeDays} of seven days.` : `A week to build on: active on ${activeDays} of seven days.`;
  }
  /* ---------- Waist ---------- */
  // A tape measure is out by a centimetre either way, so only changes over three weeks or more count.
  // A smaller waist while weight holds usually means fat lost and muscle kept or gained: progress, not a plateau.
  const pregnant = !!lifeStageOf(p);
  const unit = p.lengthUnit ?? "cm";
  const waist = pregnant ? null : waistChange(state, end);
  if (waist && losing && waist.cm <= -1) {
    const down = `your waist is down ${formatLength(-waist.cm, unit, true)} in ${waist.weeks} weeks`;
    if (status === "stalled" || status === "flat-week" || status === "not-enough-data") {
      headline = status === "not-enough-data" ? `${down[0].toUpperCase()}${down.slice(1)}. That's progress.` : `Weight steady, but ${down}. That's fat loss: keep going.`;
      winLed = false;
      if (adjustment && status === "stalled") {
        adjustment = null;
        notes.push("A smaller waist while weight holds usually means fat lost and muscle gained, so your target stays as it is.");
      }
    } else {
      wins.push(`Waist down ${formatLength(-waist.cm, unit, true)} in ${waist.weeks} weeks.`);
    }
  } else if (waist && losing && waist.cm >= 1 && status !== "on-track") {
    notes.push(`Your waist is up ${formatLength(waist.cm, unit, true)} in ${waist.weeks} weeks.`);
  }
  const since = pregnant ? null : daysSinceWaist(state, end);
  if (!pregnant && (since === null || since > 28)) {
    notes.push(
      since === null
        ? menopause
          ? "Measure your waist every two to four weeks. Around the menopause weight tends to move to the waist, so it's a better guide than the scales."
          : "Measure your waist every two to four weeks. When weight stalls, a smaller waist shows you're still losing fat."
        : `Measure your waist: it's been ${Math.round(since / 7)} weeks. When weight stalls, a smaller waist shows you're still losing fat.`,
    );
  }

  if (unwell) {
    notes.push(`You were unwell on ${num(sickDays.length)} days, so the movement advice is on hold this week. Ease back in with a walk or Recovery before a full session.`);
    if (adjustment) {
      adjustment = null;
      notes.push("Being ill changes appetite, fluid and weight for a few days, so your target stays as it is this week.");
    }
  }

  if (recentlyAdjusted && !adjustment && (status === "stalled" || status === "too-fast")) {
    notes.push("You changed your target recently. Give it two weeks before changing it again.");
  }

  /* ---------- Do more of ---------- */
  if (!enoughFood) add(moreOf, { id: "log-food", priority: 70, text: `Log food on at least ${MIN_FOOD_DAYS} days`, action: "Log what I eat today, even roughly", detail: `You logged ${foodDays.length} ${foodDays.length === 1 ? "day" : "days"}. More days give a fairer picture and better advice.` });
  if (enoughFood && avgProtein < t.proteinG * 0.9) {
    const short = breakfastProtein !== null && breakfastProtein < 20;
    add(moreOf, {
      id: "protein",
      goals: ["protein"],
      priority: (losing || p.goal === "build-muscle" ? 65 : 45) + (older ? 15 : 0),
      text: `Protein: averaged ${fmt(avgProtein)} g against ${t.proteinG} g`,
      action: older ? "25 to 30 g of protein at every meal" : short ? "Have 20 g of protein at breakfast" : "Include a protein source at every meal",
      detail: `${
        short
          ? `Breakfast averaged only ${fmt(breakfastProtein!)} g. Greek yoghurt, eggs, cottage cheese or a protein shake would add 15 to 25 g.`
          : "Include a protein source at every meal: lean meat, fish, eggs, dairy, tofu, beans or lentils."
      }${older ? " From about 50 the body needs more protein to keep muscle, and it uses it best spread across the day: about 25 to 30 g a meal." : ""}`,
    });
  } else if (enoughFood && older) {
    // Enough in total, but bunched into one meal.
    const low = (["breakfast", "lunch", "dinner"] as const).map((m) => [m, mealProtein(m)] as const).filter(([, g]) => g !== null && g < 20);
    if (low.length) {
      add(moreOf, {
        id: "protein-spread",
        goals: ["protein"],
        priority: 45,
        text: `Protein at ${list(low.map(([m]) => m))}: under 20 g`,
        action: `25 g of protein at ${low[0][0]}`,
        detail: "Your total is good. From about 50, muscles respond best to protein spread across the day, about 25 to 30 g at each meal, so moving some to the lighter meals helps keep muscle.",
      });
    }
  }
  if (enoughFood && avgFibre < Math.min(25, t.fibreG * 0.85)) {
    add(moreOf, {
      id: "fibre",
      goals: ["fibre", "cholesterol"],
      priority: 40,
      text: `Fibre: averaged ${fmt(avgFibre)} g against ${t.fibreG} g`,
      action: focus.has("cholesterol") ? "Have oats, beans or lentils every day" : "Swap one white carb for wholegrain each day",
      detail: focus.has("cholesterol")
        ? "Oats, barley, beans and lentils contain soluble fibre, which can help lower cholesterol. Porridge for breakfast and a tin of beans or lentils in the week are easy wins."
        : "Swap to wholemeal bread and pasta, add beans or lentils to meals, and keep the skins on potatoes.",
    });
  }
  if (enoughFood && avgFiveADay < 4) {
    add(moreOf, { id: "fruit-veg", goals: ["fruit-veg", "cholesterol"], priority: 35, text: `Fruit and veg: averaged ${round(avgFiveADay, 1)} portions a day`, action: "Fruit with breakfast and two vegetables with dinner", detail: "Aim for five 80 g portions. A handful of berries with breakfast and two vegetables with dinner gets you most of the way." });
  }
  if (!unwell && avgSteps !== null && avgSteps < t.steps * 0.9) {
    const gap = Math.min(2000, Math.round((t.steps - avgSteps) / 250) * 250);
    // Steps are the movement that matters most for fat loss: easy to keep up, and they don't drive hunger the way hard exercise can.
    add(moreOf, {
      id: "steps",
      priority: losing ? 60 : 40,
      text: `Steps: averaged ${fmt(avgSteps)} against ${fmt(t.steps)}`,
      action: gap >= 1500 ? "A 10-minute walk after two meals a day" : "A 15-minute walk every day",
      detail: `Add about ${fmt(gap)} a day. Without a commute, steps have to be planned: a 10-minute walk after a meal is about 1,000 steps and helps blood sugar too. Walking phone calls, a fixed walk at the same time each day, or parking further away all add up.`,
    });
  }
  if (!unwell && activeDays < 5 && missedDays > 0) add(moreOf, { id: "active-days", priority: 55, text: `Active days: ${activeDays} of seven${restDays.length || sickDays.length ? `, with ${[restDays.length ? `${num(restDays.length)} rest` : "", sickDays.length ? `${num(sickDays.length)} ill` : ""].filter(Boolean).join(" and ")}` : ""}`, action: "Do my 15, even the short version", detail: "A short version, recovery or a few minutes of breathwork all count. Aim for one more day next week." });
  // The mix of days: strength every day leaves no room to recover.
  const mix = dayMix(state, days);
  if ((mix.strength ?? 0) >= 5 && !mix.pilates && !mix.yoga && !mix.recovery)
    add(moreOf, { id: "day-mix", priority: 30, text: `Strength on ${mix.strength} days, nothing gentler`, action: "Swap one 15 for yoga or Pilates", detail: "Muscles get stronger in the recovery between sessions. A yoga or Pilates day keeps the habit going and gives them time." });
  if (!unwell && (losing || p.goal === "build-muscle" || p.goal === "strength" || older || menopause) && goal.strengthDays < (older || menopause ? STRENGTH_DAYS : 1)) {
    const why = menopause
      ? "Around the menopause bone density falls faster. Weights or bodyweight exercises on two days a week are the best protection for bone and muscle."
      : older
        ? "From about 50 muscle is lost faster, which slows your metabolism and affects strength and balance later. Two sessions a week of weights or bodyweight exercises slows that down."
        : "Two sessions a week of weights or bodyweight exercises help you keep muscle while losing fat, and keep your metabolism up.";
    add(moreOf, {
      id: "strength",
      priority: 40 + (older || menopause ? 20 : 0),
      text: goal.strengthDays ? `Strength: ${goal.strengthDays} of ${STRENGTH_DAYS} days` : "Strength: none this week",
      action: "Two strength sessions this week",
      detail: why,
    });
  }
  if (oldest) {
    const balanceDays = goal.days.filter((d) => state.workouts.some((w) => w.date === d.date && /yoga|pilates|tai chi|balance/i.test(`${w.category} ${w.name}`))).length;
    if (balanceDays < 2) {
      add(moreOf, {
        id: "balance",
        priority: 35,
        text: "Balance: twice a week",
        action: "Balance practice on two days",
        detail: "From 65, balance work twice a week lowers the risk of falls. Stand on one leg while the kettle boils, walk heel to toe along the hall, or try tai chi or yoga.",
      });
    }
  }
  if (menopause && enoughFood) {
    add(moreOf, {
      id: "calcium",
      priority: 20,
      text: "Calcium for bone",
      action: "A calcium-rich food every day",
      detail: "Around the menopause bone needs more support. Dairy or calcium-fortified alternatives, tinned fish with soft bones, tofu set with calcium and green leafy veg are good sources.",
    });
  }
  if (avgWater < t.waterMl * 0.7) add(moreOf, { id: "water", priority: 15, text: `Water: averaged ${round(avgWater / 1000, 1)} L a day`, action: "Keep a glass of water within reach", detail: "Keep a glass or bottle within reach and log it as you go." });
  if (focus.has("cholesterol") && enoughFood) {
    add(moreOf, { id: "unsaturated", goals: ["cholesterol"], priority: 20, text: "Unsaturated fats in place of saturated", action: "Cook with olive or rapeseed oil, not butter", detail: "Cook with olive or rapeseed oil instead of butter, snack on unsalted nuts, and have oily fish such as salmon or mackerel twice a week." });
  }

  // The food choice picked after each daily 15, and whether it was kept.
  const answered = days.map((d) => state.intentions?.[d]).filter((x): x is NonNullable<typeof x> => !!x && x.done !== undefined);
  const keptChoices = answered.filter((x) => x.done).length;
  if (answered.length >= 3 && keptChoices / answered.length < 0.5) {
    const missed = new Map<string, { text: string; n: number }>();
    for (const x of answered.filter((a) => !a.done)) missed.set(x.id, { text: x.text, n: (missed.get(x.id)?.n ?? 0) + 1 });
    const worst = [...missed.values()].sort((a, b) => b.n - a.n)[0];
    add(moreOf, {
      id: "intentions",
      priority: 38,
      text: `Food choices after your 15: kept ${num(keptChoices)} of ${num(answered.length)}`,
      action: "Pick a food choice I can keep, and plan when",
      detail: `${worst.n >= 2 ? `'${worst.text}' slipped ${num(worst.n)} times. ` : ""}A choice sticks when it's specific and planned at the moment you pick it: which protein at lunch, or what you'll drink instead. If one keeps slipping, pick an easier one for a week and build from there.`,
    });
  }

  /* ---------- Do less of ---------- */
  // Only when weight isn't coming off. Over target while losing steadily means the estimate was low, not a problem.
  if (losing && enoughFood && avgKcal > t.calories * 1.05 && status !== "on-track" && status !== "too-fast") {
    const top = topContributors(state, foodDays, "kcal");
    add(lessOf, { id: "calories", priority: 55, text: `Calories: averaged ${fmt(avgKcal)} against ${fmt(t.calories)}`, action: "A smaller portion of one big-calorie food each day", detail: top.length ? `Most came from ${list(top)}. Smaller portions of one of these would close most of the gap.` : undefined });
  }
  const deficitNow = losing ? (measuredBurn?.used ?? maintenanceCalories(p, trendNow ?? p.startWeightKg)) - t.calories : 0;
  const burnWords = measuredBurn ? "your log and weight trend say you burn" : "you're estimated to burn";
  // A big weekend: several bigger days in a row, Friday to Sunday. Takes the place of the big-day and
  // weekend points when they'd say the same thing. Wording for review by a dietitian.
  const wk = enoughFood ? weekendExcess(state, basisDays) : null;
  const bigWeekend = isBigWeekend(wk) ? wk! : null;
  if (bigWeekend) {
    const runs = [7, 14, 21].map((back) => isBigWeekend(weekendExcess(state, lastNDays(7, addDays(end, -back)))));
    const running = runs.findIndex((x) => !x);
    const inARow = (running === -1 ? 3 : running) + 1;
    const cancelled = deficitNow >= 150 ? bigWeekend.extra / deficitNow : 0;
    const wdays = bigWeekend.weekend.map((x) => x.d);
    const top = topContributors(state, wdays, "kcal", 3, true);
    const drinks = state.foods.filter((f) => wdays.includes(f.date) && (f.alcoholUnits ?? 0) > 0).reduce((t2, f) => t2 + f.kcal, 0);
    const perDay = bigWeekend.weekend
      .sort((a, b) => a.d.localeCompare(b.d))
      .map((x) => `${formatDay(x.d, { weekday: "long" })} ${fmt(x.kcal)}`);
    add(lessOf, {
      id: "big-weekend",
      priority: losing ? (inARow >= 2 || cancelled >= 3 ? 72 : 66) : 42,
      text: `Weekend: ${fmt(bigWeekend.extra)} kcal above your weekdays${inARow >= 2 ? `, the ${inARow === 2 ? "second" : inARow === 3 ? "third" : "fourth"} weekend running` : ""}`,
      action: "Pick one weekend occasion; keep the other meals weekday-sized",
      detail:
        `${list(perDay)}, against about ${fmt(bigWeekend.weekdayMean)} kcal on a weekday. ` +
        (cancelled >= 0.5 ? `Your target is about ${fmt(deficitNow)} kcal a day under what ${burnWords}, so the weekend used up about ${daysWords(cancelled)} of the week's progress. ` : "") +
        (top.length ? `Most of the food came from ${list(top)}${drinks >= 300 ? `, and ${fmt(drinks)} kcal came from drinks` : ""}. ` : "") +
        "A good weekend doesn't have to be big all the way through. Pick the meal or night out that matters and keep the other weekend meals close to a weekday. A proper dinner before Friday drinks, and a planned, protein-rich breakfast on Saturday and Sunday, stop the grazing that fills the gaps. Decide on drinks in advance and alternate with water. One drink-free night breaks the run. Then Monday is a normal day, not a cut.",
    });
  }
  const bigFound = enoughFood ? bigDay(state, basisDays, t.calories) : null;
  // A big day inside a big weekend is covered by the weekend point.
  const big = bigFound && !(bigWeekend && bigWeekend.weekend.some((x) => x.d === bigFound.d)) ? bigFound : null;
  if (big) {
    const dayName = formatDay(big.d, { weekday: "long" });
    const lastWeek = bigDay(state, lastNDays(7, addDays(end, -7)), t.calories);
    const again = lastWeek && formatDay(lastWeek.d, { weekday: "long" }) === dayName;
    const deficit = deficitNow;
    const cancelled = deficit >= 150 ? big.over / deficit : 0;
    const top = topContributors(state, [big.d], "kcal", 3, true);
    const drinks = foodsOn(state, big.d).filter((f) => (f.alcoholUnits ?? 0) > 0).reduce((t2, f) => t2 + f.kcal, 0);
    add(lessOf, {
      id: "big-day",
      priority: losing ? (cancelled >= 2 || again ? 68 : 52) : 40,
      text: `${dayName}: ${fmt(big.kcal)} kcal, ${fmt(big.over)} over your target${again ? ", the second week running" : ""}`,
      action: `Plan ${dayName}: a normal breakfast and lunch, water between drinks`,
      detail:
        (cancelled >= 0.5 ? `Your target is about ${fmt(deficit)} kcal a day under what ${measuredBurn ? "your log and weight trend say you burn" : "you're estimated to burn"}, so that one day used up about ${daysWords(cancelled)} of the week's progress. ` : "") +
        (top.length ? `Most of the food came from ${list(top)}${drinks >= 300 ? `, and ${fmt(drinks)} kcal came from drinks` : ""}. ` : "") +
        "Big days are normal and worth keeping. What makes them smaller: a normal, protein-rich breakfast and lunch, because saving up means arriving hungry and eating more. Decide in advance what the occasion is for. Alternate drinks with water. Then go straight back to normal the next day. Cutting hard to make up for it tends to set up the next big day.",
    });
  }
  if (!bigWeekend && !(bigFound && isWeekend(bigFound.d)) && weekend.length >= 1 && weekday.length >= 3 && mean(weekend) > mean(weekday) + 300) {
    add(lessOf, { id: "weekend", priority: 45, text: `Weekend eating: ${fmt(mean(weekend) - mean(weekday))} kcal a day more than weekdays`, action: "Plan one weekend meal in advance", detail: "Plan one weekend meal in advance and keep the rest close to your weekday pattern." });
  }
  if (avgSat !== null && avgSat > limits.satFatG) {
    const top = topContributors(state, foodDays, "satFat");
    add(lessOf, {
      id: "sat-fat",
      goals: ["cholesterol"],
      priority: 40,
      text: `Saturated fat: averaged ${fmt(avgSat)} g against your ${limits.satFatG} g limit`,
      action: "Swap one high-fat food for a leaner one each day",
      detail: `${top.length ? `Mostly from ${list(top)}. ` : ""}Swap to lean meat, reduced-fat dairy and olive oil, and keep cheese, butter, processed meat and pastries for occasional use.`,
    });
  }
  if (avgSugars !== null && avgSugars > limits.sugarsG) {
    const top = topContributors(state, foodDays, "sugars");
    add(lessOf, { id: "sugars", goals: ["sugar"], priority: 35, text: `Sugars: averaged ${fmt(avgSugars)} g against your ${limits.sugarsG} g limit`, action: "Swap one sugary drink or snack each day", detail: `${top.length ? `Mostly from ${list(top)}. ` : ""}Sugary drinks, sweets and biscuits are the easiest to cut. Whole fruit is fine.` });
  }
  if (avgSalt !== null && avgSalt > limits.saltG) {
    const top = topContributors(state, foodDays, "salt");
    add(lessOf, { id: "salt", goals: ["salt"], priority: 30, text: `Salt: averaged ${round(avgSalt, 1)} g against your ${limits.saltG} g limit`, action: "Check labels and choose the lower-salt option", detail: `${top.length ? `Mostly from ${list(top)}. ` : ""}Processed meat, cheese, bread and ready meals add up. Check labels for the red traffic light.` });
  }
  /* ---------- Drinks ---------- */
  // Framed as calories and their knock-on effects for the person's goal. Health risk is raised only for a
  // pattern over several weeks, in plain words. Wording for review by a dietitian.
  const drinkEntries = state.foods.filter((f) => days.includes(f.date) && (f.alcoholUnits ?? 0) > 0);
  const drinkKcal = drinkEntries.reduce((t2, f) => t2 + f.kcal, 0);
  const weekKcal = totals.reduce((t2, x) => t2 + x.n.kcal, 0);
  const share = weekKcal > 0 ? drinkKcal / weekKcal : 0;
  const unitsByDay = days.map((d) => foodsOn(state, d).reduce((t2, f) => t2 + (f.alcoholUnits ?? 0), 0));
  const bigSessions = unitsByDay.filter((u) => u >= BIG_SESSION_UNITS).length;
  const heavyWeeks = [0, 7, 14, 21].filter((back) => alcoholUnits(state, lastNDays(7, addDays(end, -back))) > ALCOHOL_UNITS_PER_WEEK).length;
  const pattern = heavyWeeks >= 3;
  if (units > 0 && (share >= 0.07 || units > ALCOHOL_UNITS_PER_WEEK || focus.has("alcohol"))) {
    const dinners = totals.map((x) => sumNutrients(x.entries.filter((e) => e.meal === "dinner" && !e.alcoholUnits)).kcal).filter((k) => k > 200);
    const dinner = dinners.length ? dinners.reduce((a, b) => a + b, 0) / dinners.length : 650;
    const meals = Math.round((drinkKcal / dinner) * 2) / 2;
    // The day after drinking, compared with other days.
    const after = totals.filter((x) => unitsByDay[days.indexOf(addDays(x.d, -1))] >= 3);
    const others = totals.filter((x) => !after.includes(x));
    const afterExtra = after.length && others.length >= 2 ? mean(after) - mean(others) : 0;
    const names = drinkEntries.map((f) => f.name.toLowerCase()).join(" ");
    const tweak = /beer|lager|ale|cider|stout|ipa/.test(names)
      ? "a lower-strength beer, or swapping every other pint for a soft drink"
      : /wine|prosecco|champagne/.test(names)
        ? "a 125 ml glass in place of a large one, or a spritzer"
        : "a diet mixer, and a glass of water between drinks";
    const goalLine =
      p.goal === "build-muscle" || p.goal === "strength"
        ? "Alcohol slows muscle repair and disturbs sleep, so heavy nights cost more than the calories."
        : losing
          ? afterExtra >= 250
            ? `The day after drinking you averaged ${fmt(afterExtra)} kcal more, which is common: sleep is worse and appetite is bigger.`
            : "Alcohol also disturbs sleep, which tends to mean a bigger appetite the next day."
          : "Alcohol disturbs sleep, which affects energy and appetite the next day.";
    const ageLine = oldest ? " From about 65 the same drinks have a stronger effect, on balance and sleep especially." : "";
    const sessionLine = bigSessions ? ` ${bigSessions === 1 ? "One day" : `${bigSessions} days`} had ${BIG_SESSION_UNITS} units or more: the same drinks spread out are easier on sleep and recovery.` : "";
    const healthLine = pattern ? ` Drinking above about ${ALCOHOL_UNITS_PER_WEEK} units most weeks raises long-term health risks, whatever the drink, so trimming a little is worth it.` : "";
    add(lessOf, {
      id: "alcohol",
      goals: ["alcohol"],
      priority: pattern ? 50 : losing && share >= 0.1 ? 45 : 30,
      text: `Drinks: about ${fmt(drinkKcal)} kcal this week${meals >= 1 ? `, roughly ${meals === 1 ? "one dinner" : `${meals} dinners`}` : ""}`,
      action: "One more drink-free day, or a lighter drink",
      detail: `${round(units, 1)} units over ${drinkDays} ${drinkDays === 1 ? "day" : "days"}. ${goalLine}${ageLine}${sessionLine} Easy tweaks: ${tweak}.${healthLine}`,
    });
  }

  /* ---------- Wins ---------- */
  // Specific, and against the person's own first week where possible. Most notable first.
  const ranked: [number, string][] = wins.map((w) => [100, w]);
  const win = (score: number, text: string) => ranked.push([score, text]);
  if (status === "on-track" && losing && !fastWeek) win(95, "Weight trending down at a steady rate.");
  if (goal.counted >= goal.target) win(66, `${fmt(goal.counted)} activity minutes, over the ${goal.target}-minute weekly goal.`);
  if (goal.strengthDays >= STRENGTH_DAYS && strengthSessions < 2) win(48, `Strength on ${goal.strengthDays} days.`);
  const kindsDone = (["strength", "pilates", "yoga", "recovery"] as const).filter((k) => mix[k]);
  if (kindsDone.length >= 2) win(62, `A mixed week: ${kindsDone.map((k) => `${mix[k]} ${k}`).join(", ")}.`);
  if (activeDays === 7) win(80, "Active every day this week.");
  else if (activeDays >= 5) win(70, `Active on ${activeDays} of seven days.`);
  else if (activeDays >= 3 && missedDays === 0) win(68, `Active on every day you planned to be, with ${[restDays.length ? `${num(restDays.length)} rest` : "", sickDays.length ? `${num(sickDays.length)} off ill` : ""].filter(Boolean).join(" and ")}.`);
  if (answered.length >= 3 && keptChoices / answered.length >= 0.7) win(64, `Kept your food choice after your 15 on ${num(keptChoices)} of ${num(answered.length)} days.`);
  if (strengthSessions >= 2) win(60, `${strengthSessions} strength sessions.`);
  const lift = liftProgress(state, days);
  if (lift) win(75, `${lift.name}: up from ${round(lift.from, 1)} kg to ${round(lift.to, 1)} kg since you started.`);
  if (enoughFood && avgProtein >= t.proteinG * 0.9) win(65, `Protein averaged ${fmt(avgProtein)} g, on target.`);
  if (comparable && enoughFood) {
    const first = firstWeek.map((d) => foodsOn(state, d)).filter((xs) => xs.some((f) => !f.rough));
    const firstProtein = first.length >= 3 ? first.reduce((t2, xs) => t2 + sumNutrients(xs).protein, 0) / first.length : null;
    if (firstProtein !== null && avgProtein - firstProtein >= 10) win(72, `Protein up from ${fmt(firstProtein)} g to ${fmt(avgProtein)} g a day since your first week.`);
  }
  if (avgSteps !== null && avgSteps >= t.steps) win(55, `Averaged ${fmt(avgSteps)} steps a day${stepDays.length < 7 ? ` on the ${stepDays.length} days recorded` : ""}.`);
  else if (comparable && avgSteps !== null) {
    const firstSteps = firstWeek.map((d) => state.activity[d]?.steps ?? 0).filter((x) => x > 0);
    const fs = firstSteps.length >= 3 ? firstSteps.reduce((a, b) => a + b, 0) / firstSteps.length : null;
    if (fs !== null && avgSteps - fs >= 1000) win(58, `Steps up from ${fmt(fs)} to ${fmt(avgSteps)} a day since your first week.`);
  }
  if (foodDays.length === 7) win(50, "Food logged on all seven days.");
  else if (foodDays.length === 6) win(45, "Food logged on six of seven days.");
  if (enoughFood && avgFibre >= t.fibreG * 0.9) win(40, "Good fibre intake.");
  if (enoughFood && avgFiveADay >= 5) win(42, "Five or more fruit and veg portions a day.");
  if (avgSat !== null && avgSat <= limits.satFatG && focus.has("cholesterol")) win(40, "Saturated fat within your limit.");
  const lastWeekUnits = alcoholUnits(state, lastNDays(7, addDays(end, -7)));
  if (lastWeekUnits - units >= 3) win(52, `Fewer drinks: ${round(units, 1)} units, down from ${round(lastWeekUnits, 1)} the week before.`);
  // Last week's commitments: credit the ones kept; make a missed one smaller rather than repeat it.
  const commitments = (state.commitments ?? [])
    .filter((c) => c.start >= addDays(start, -3) && c.start <= addDays(start, 3))
    .map((c) => ({ c, kept: c.ticks.filter((d) => d >= c.start && d <= addDays(c.start, 6)).length }));
  for (const { c, kept } of commitments) {
    if (kept >= 5) win(78, `Kept your commitment, '${c.text}', on ${num(kept)} of seven days.`);
    else if (kept >= 3) win(56, `Kept your commitment, '${c.text}', on ${num(kept)} of seven days.`);
  }
  wins.length = 0;
  wins.push(...ranked.sort((a, b) => b[0] - a[0]).map(([, w]) => w));

  if (winLed) {
    headline = wins.length
      ? wins.length > 1 ? `${wins[0].replace(/\.$/, "")}, and ${wins[1][0].toLowerCase()}${wins[1].slice(1)}` : wins[0]
      : settling ? "A start. Every logged day builds the picture." : headline;
    if (!wins.length && !settling) winLed = false;
  }
  if (!winLed) weightNote = null;

  for (const { c, kept } of commitments) {
    const pt = [...moreOf, ...lessOf].find((x) => x.id === c.sourceId);
    if (!pt) continue;
    if (kept >= 5) {
      pt.detail = `You kept this on ${num(kept)} of seven days last week. Habits take a few weeks to show in the numbers, so keep it going. ${pt.detail ?? ""}`.trim();
    } else if (kept <= 2) {
      pt.detail = `You committed to this last week and kept it on ${num(kept)} of seven days. A smaller version is more likely to stick: three days this week, tied to something you already do. ${pt.detail ?? ""}`.trim();
      if (pt.action) pt.action = `${pt.action.replace(/ (each|every) day$/, "")} on three days this week`;
    }
  }

  const order = (xs: ReviewPoint[]) => [...xs].sort((a, b) => b.priority - a.priority).slice(0, 3);
  const ideas = [...moreOf, ...lessOf].sort((a, b) => b.priority - a.priority);
  // Keep a balance: the top movement idea is never buried below two food ones.
  const MOVEMENT = new Set(["steps", "active-days", "strength"]);
  const firstMove = ideas.findIndex((x) => MOVEMENT.has(x.id));
  if (firstMove > 1) ideas.splice(1, 0, ...ideas.splice(firstMove, 1));
  return {
    start,
    end,
    headline: headline || `Week of ${formatDay(start, { day: "numeric", month: "short" })}`,
    status,
    wins: wins.slice(0, 5),
    tryThis: ideas[0] ?? null,
    moreIdeas: ideas.slice(1, 5),
    weightNote,
    daysIn,
    moreOf: order(moreOf),
    lessOf: order(lessOf),
    adjustment,
    notes,
    foodCoverage: { logged: loggedDays.length, estimated: estimatedDays.length, missing: days.length - foodDays.length },
  };
}
