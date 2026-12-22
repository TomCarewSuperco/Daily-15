import { formatWeightAmount } from "./units";
import type {
  ActivityLevel,
  AppState,
  FoodEntry,
  Goal,
  Nutrients,
  Profile,
  Targets,
  WeightEntry,
  Workout,
} from "./types";

/* ---------- Dates (local time, YYYY-MM-DD) ---------- */

export function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return toKey(new Date());
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function lastNDays(n: number, end = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)));
}

export function formatDay(key: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  return fromKey(key).toLocaleDateString("en-GB", opts);
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/* ---------- Targets ---------- */

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  "very-active": 1.9,
};

const STEP_TARGET: Record<ActivityLevel, number> = {
  sedentary: 6000,
  light: 7500,
  moderate: 8500,
  active: 10000,
  "very-active": 12000,
};

export const GOAL_LABELS: Record<Goal, string> = {
  "lose-fat": "Lose body fat",
  "lose-weight": "Lose weight",
  "build-muscle": "Build muscle",
  cardio: "Improve cardiovascular fitness",
  strength: "Improve strength",
  maintain: "Maintain current weight",
  health: "Improve general health",
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: "Mostly sitting",
  light: "Lightly active",
  moderate: "Moderately active",
  active: "Active",
  "very-active": "Very active",
};

type TargetInput = Pick<Profile, "age" | "sex" | "heightCm" | "startWeightKg" | "targetWeightKg" | "activityLevel" | "goal">;

/** Resting energy by the Mifflin-St Jeor equation. An estimate. */
export function bmr(p: Pick<Profile, "age" | "sex" | "heightCm">, weightKg: number): number {
  const base = 10 * weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === "male" ? base + 5 : base - 161;
}

export function maintenanceCalories(p: TargetInput, weightKg = p.startWeightKg): number {
  return bmr(p, weightKg) * ACTIVITY_FACTOR[p.activityLevel];
}

/**
 * Suggested daily targets. Deliberately moderate: a deficit of up to 500 kcal,
 * capped at 20% of maintenance and never below a floor. These are starting
 * points and are labelled as estimates in the UI.
 */
export function suggestTargets(p: TargetInput, weightKg = p.startWeightKg, maintenance?: number): Targets {
  // Maintenance measured from the user's own food and weight data replaces the formula when given.
  const tdee = maintenance ?? maintenanceCalories(p, weightKg);
  let calories = tdee;
  if (p.goal === "lose-fat" || p.goal === "lose-weight") {
    calories = tdee - Math.min(500, tdee * 0.2);
  } else if (p.goal === "build-muscle") {
    calories = tdee + 250;
  }
  const floor = p.sex === "male" ? 1500 : 1200;
  calories = Math.max(floor, Math.round(calories / 10) * 10);

  const losing = p.goal === "lose-fat" || p.goal === "lose-weight";
  const proteinPerKg = losing || p.goal === "build-muscle" || p.goal === "strength" ? 1.8 : 1.4;
  // Base protein on the lower of current and target weight so it stays sensible at higher body weights.
  const proteinBase = losing ? Math.min(weightKg, Math.max(p.targetWeightKg, weightKg * 0.8)) : weightKg;
  const proteinG = Math.round(proteinBase * proteinPerKg);
  const fatG = Math.round((calories * 0.3) / 9);
  const carbsG = Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4));
  const waterMl = Math.min(3500, Math.max(1500, Math.round((weightKg * 30) / 250) * 250));

  return {
    calories,
    proteinG,
    carbsG,
    fatG,
    fibreG: 30,
    waterMl,
    steps: STEP_TARGET[p.activityLevel],
    activeMinutes: 30,
    satFatG: p.sex === "male" ? 30 : 20,
    sugarsG: 90,
    saltG: 6,
  };
}

/* ---------- Nutrition ---------- */

const EXTRAS = ["satFat", "sugars", "salt"] as const;
export type Extra = (typeof EXTRAS)[number];

/** Sums nutrients. Optional extras are summed over the entries that have them. */
export function sumNutrients(entries: Nutrients[]): Nutrients {
  const out: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
  for (const e of entries) {
    out.kcal += e.kcal;
    out.protein += e.protein;
    out.carbs += e.carbs;
    out.fat += e.fat;
    out.fibre += e.fibre;
    for (const k of EXTRAS) if (typeof e[k] === "number") out[k] = (out[k] ?? 0) + (e[k] as number);
  }
  return out;
}

/** Share of calories (0 to 1) from entries where `field` is known. Low coverage means the total undercounts. */
export function coverage(entries: Nutrients[], field: Extra): number {
  const total = entries.reduce((s, e) => s + e.kcal, 0);
  if (!total) return entries.length ? (entries.every((e) => typeof e[field] === "number") ? 1 : 0) : 1;
  return entries.filter((e) => typeof e[field] === "number").reduce((s, e) => s + e.kcal, 0) / total;
}

export function foodsOn(state: AppState, date: string): FoodEntry[] {
  return state.foods.filter((f) => f.date === date);
}

export function scaleNutrients(n: Nutrients, factor: number): Nutrients {
  const r = (v: number) => Math.round(v * factor * 10) / 10;
  const out: Nutrients = { kcal: Math.round(n.kcal * factor), protein: r(n.protein), carbs: r(n.carbs), fat: r(n.fat), fibre: r(n.fibre) };
  for (const k of EXTRAS) if (typeof n[k] === "number") out[k] = Math.round((n[k] as number) * factor * 100) / 100;
  return out;
}

/** Fruit and vegetable portions for a day. Juice and pulses count once a day at most. */
export function fiveADayOn(state: AppState, date: string): number {
  let fv = 0;
  let juice = 0;
  let pulses = 0;
  for (const f of foodsOn(state, date)) {
    if (!f.fiveADay) continue;
    if (f.fiveADayKind === "juice") juice += f.fiveADay;
    else if (f.fiveADayKind === "pulses") pulses += f.fiveADay;
    else fv += f.fiveADay;
  }
  return Math.round((fv + Math.min(1, juice) + Math.min(1, pulses)) * 10) / 10;
}

export function alcoholUnits(state: AppState, dates: string[]): number {
  const set = new Set(dates);
  return Math.round(state.foods.filter((f) => set.has(f.date)).reduce((s, f) => s + (f.alcoholUnits ?? 0), 0) * 10) / 10;
}

/**
 * Daily limits. Saturated fat follows the NHS guide of 30 g for men and 20 g
 * for women, salt 6 g, and total sugars the 90 g reference intake on UK labels.
 */
export function limitsFor(p: Pick<Profile, "sex" | "targets">) {
  return {
    satFatG: p.targets.satFatG ?? (p.sex === "male" ? 30 : 20),
    sugarsG: p.targets.sugarsG ?? 90,
    saltG: p.targets.saltG ?? 6,
  };
}

/** UK Chief Medical Officers' low-risk guideline. */
export const ALCOHOL_UNITS_PER_WEEK = 14;
export const FIVE_A_DAY = 5;

/* ---------- Weight ---------- */

export function sortedWeights(weights: WeightEntry[]): WeightEntry[] {
  return [...weights].sort((a, b) => a.date.localeCompare(b.date));
}

export function latestWeight(state: AppState): number | null {
  const w = sortedWeights(state.weights);
  return w.length ? w[w.length - 1].kg : state.profile?.startWeightKg ?? null;
}

/** Starting weight: the earliest weigh-in, so deleting a mistaken first entry moves the start. Falls back to the profile. */
export function startWeight(state: AppState): number | null {
  const w = sortedWeights(state.weights);
  return w.length ? w[0].kg : state.profile?.startWeightKg ?? null;
}

/** Average of weigh-ins in the seven days ending on `date`. Smooths daily water and food swings. */
export function trendWeight(weights: WeightEntry[], date: string): number | null {
  const start = addDays(date, -6);
  const inWindow = weights.filter((w) => w.date >= start && w.date <= date);
  if (!inWindow.length) return null;
  return inWindow.reduce((s, w) => s + w.kg, 0) / inWindow.length;
}

/** Share of the gap to each day's weigh-in the smoothed trend moves, per day since the last one. */
export const SMOOTHING = 0.15;
/** A smoothed trend older than this, with no weigh-in since, says nothing about now. */
const STALE_DAYS = 14;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const dayGap = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
const FIT_DAYS = 28;

/** One point a day (the mean of that day's weigh-ins) over the 28 days to `date`; x is days before it, negative. */
function dailyPoints(weights: WeightEntry[], date: string) {
  const from = addDays(date, -FIT_DAYS);
  const byDay = new Map<string, number[]>();
  for (const w of weights) if (w.date >= from && w.date <= date) byDay.set(w.date, [...(byDay.get(w.date) ?? []), w.kg]);
  return [...byDay.entries()].map(([d, ks]) => ({ x: dayGap(date, d), y: ks.reduce((a, b) => a + b, 0) / ks.length })).sort((a, b) => a.x - b.x);
}

function firstInWindow(weights: WeightEntry[], date: string): string | undefined {
  const pts = dailyPoints(weights, date);
  return pts.length ? addDays(date, pts[0].x) : undefined;
}

/**
 * A robust straight line through the last 28 days of weigh-ins: the median of the slopes between
 * every pair of days, refitted without the odd day far off the line. Needs weigh-ins on at least
 * four days over at least 14 days (`minSpan`). `level` is the line's value on `date`.
 */
export function weightLine(weights: WeightEntry[], date: string, minSpan = 14, water?: WaterDays): { perDay: number; level: number } | null {
  const pts = dailyPoints(weights, date);
  if (pts.length < 4 || pts[0].x > -minSpan) return null;
  const fitLine = (ps: { x: number; y: number }[]) => {
    const slopes: number[] = [];
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) slopes.push((ps[j].y - ps[i].y) / (ps[j].x - ps[i].x));
    const perDay = median(slopes);
    return { perDay, level: median(ps.map((p) => p.y - perDay * p.x)) };
  };
  let line = fitLine(pts);
  // A heavy morning after a night that holds water (see WaterDays) is set aside first, whatever its size.
  const wet = water ? pts.filter((p) => water.has(addDays(date, p.x)) && p.y - (line.level + line.perDay * p.x) > WATER_MIN_KG) : [];
  if (wet.length && pts.length - wet.length >= 4) {
    pts.splice(0, pts.length, ...pts.filter((p) => !wet.includes(p)));
    line = fitLine(pts);
  }
  // Set aside the odd day far off the line (a salty night, a missed reading), then fit again: 0.8 kg
  // or more, or two and a half times the usual scatter, and no more than one day in ten. A real
  // change shows on the following days too, so it stays in.
  const resid = pts.map((p) => p.y - (line.level + line.perDay * p.x));
  const spread = 1.4826 * median(resid.map(Math.abs));
  const off = pts.filter((_, i) => Math.abs(resid[i]) > Math.max(0.8, 2.5 * spread));
  if (off.length && off.length <= Math.max(1, Math.floor(pts.length / 10)) && pts.length - off.length >= 4) return fitLine(pts.filter((p) => !off.includes(p)));
  return line;
}

/**
 * Weigh-in days that follow food or drink known to hold water for a day or two (alcohol, a salty or
 * restaurant meal, a big jump in carbohydrate or calories), with the reason in words. Built from the
 * food log by waterDays in weightWhy.ts.
 */
export type WaterDays = Map<string, string>;
/** A reading must sit this far above the trend before the reason is used. */
export const WATER_MIN_KG = 0.4;
/** Share of its usual pull such a reading keeps. It still counts: if the weight stays up, the trend follows. */
const WATER_SHARE = 0.3;
/** No single reading pulls the trend as if it were more than this far off. A real change shows over the following days. */
const CLIP_KG = 1.5;

/** The lag correction is capped: a moving average this far behind means the line fit is the odd one out. */
const MAX_LAG_FIX_KG = 1;

/**
 * The weight trend as a weighted moving average: each weigh-in moves the line 15% of the way towards
 * it per day since the last (so a reading after a three-day gap counts for more). One heavy morning
 * after a salty meal barely moves it. Same-day weigh-ins are averaged first.
 *
 * A moving average runs behind a steady loss or gain, by about six days' worth of change. So the
 * average's age in days is tracked and, with a measured pace (weightLine), the line is moved forward
 * by that many days of it. On a steady loss it then sits through the weigh-ins, not above them.
 */
export function smoothedWeight(weights: WeightEntry[], date: string, water?: WaterDays): number | null {
  return trendDetail(weights, date, water)?.kg ?? null;
}

/** The smoothed trend on `date`, and the weigh-in days counted mostly as water. */
export function trendDetail(weights: WeightEntry[], date: string, water?: WaterDays): { kg: number; damped: string[] } | null {
  const byDay = new Map<string, number[]>();
  for (const w of weights) if (w.date <= date) byDay.set(w.date, [...(byDay.get(w.date) ?? []), w.kg]);
  const days = [...byDay.keys()].sort();
  if (!days.length || days[days.length - 1] < addDays(date, -STALE_DAYS)) return null;
  const avg = (d: string) => byDay.get(d)!.reduce((s, k) => s + k, 0) / byDay.get(d)!.length;
  let trend = avg(days[0]);
  const damped: string[] = [];
  // How many days behind the average is, on a straight-line trend.
  let lag = 0;
  for (let i = 1; i < days.length; i++) {
    const gap = dayGap(days[i - 1], days[i]);
    let a = 1 - (1 - SMOOTHING) ** gap;
    const off = avg(days[i]) - trend;
    // A heavy morning after drink, salt or a big day is mostly water: it pulls the line a third as far.
    if (off > WATER_MIN_KG && water?.has(days[i])) {
      a *= WATER_SHARE;
      damped.push(days[i]);
    }
    trend += a * Math.max(-CLIP_KG, Math.min(CLIP_KG, off));
    lag = (1 - a) * (lag + gap);
  }
  lag += dayGap(days[days.length - 1], date);
  // Phased in over the first four weeks, from a week of weigh-ins, so the line doesn't step when it starts.
  const fit = weightLine(weights, date, 7, water);
  if (!fit) return { kg: trend, damped };
  const span = Math.min(FIT_DAYS, dayGap(days.find((d) => d >= addDays(date, -FIT_DAYS))!, date));
  const fix = Math.max(-MAX_LAG_FIX_KG, Math.min(MAX_LAG_FIX_KG, fit.perDay * lag)) * Math.min(1, span / FIT_DAYS);
  return { kg: trend + fix, damped };
}

export function weightSeries(weights: WeightEntry[], water?: WaterDays) {
  const sorted = sortedWeights(weights);
  const damped = new Set(water && sorted.length ? trendDetail(weights, sorted[sorted.length - 1].date, water)?.damped : []);
  return sorted.map((w) => ({
    date: w.date,
    label: formatDay(w.date, { day: "numeric", month: "short" }),
    kg: w.kg,
    trend: Math.round((smoothedWeight(weights, w.date, water) ?? w.kg) * 10) / 10,
    ...(damped.has(w.date) ? { water: water!.get(w.date) } : {}),
  }));
}

/** The steady pace used when the trend can't give a date: 0.5 kg a week, the low end of the usual 0.5 to 1 kg. */
export const PLAN_RATE = 0.5;

export interface WeightProjection {
  /** Where the line starts: today's level on the measured line, or the smoothed trend without one. */
  fromKg: number;
  /** Measured rate from the last four weeks, kg a week (negative is losing). Null without weigh-ins on enough days. */
  rate: number | null;
  /** The pace the line is drawn at: the measured rate when it heads for the target, else the plan pace. */
  basis: "trend" | "plan";
  /** Weeks to the target at that pace, and the date it lands. Null if more than two years away. */
  weeks: number | null;
  date: string | null;
  /** First weigh-in the measured rate uses: four weeks ago at most, later for a newer user. */
  since?: string;
}

/**
 * Where the weight trend is heading. The rate is the robust line fit over the last 28 days, so one
 * heavy or light morning barely moves the date. It needs weigh-ins on at least four days over at
 * least 14 days. The line starts at the smoothed trend today, which sits on that fit.
 */
export function weightProjection(weights: WeightEntry[], today: string, targetKg: number, water?: WaterDays): WeightProjection | null {
  const fromKg = smoothedWeight(weights, today, water);
  if (fromKg === null || Math.abs(fromKg - targetKg) < 0.3) return null;
  const fit = weightLine(weights, today, 14, water);
  const rate = fit ? Math.round(fit.perDay * 7 * 100) / 100 : null;
  const toward = Math.sign(targetKg - fromKg);
  // The measured pace counts if it heads for the target at 0.1 kg a week or more.
  const basis = rate !== null && Math.sign(rate) === toward && Math.abs(rate) >= 0.1 ? "trend" : "plan";
  const pace = basis === "trend" ? Math.abs(rate!) : PLAN_RATE;
  const weeks = Math.abs(targetKg - fromKg) / pace;
  const since = firstInWindow(weights, today);
  if (weeks > 104) return { fromKg, rate, basis, weeks: null, date: null, since };
  return { fromKg, rate, basis, weeks: Math.round(weeks), date: addDays(today, Math.round(weeks * 7)), since };
}

/* ---------- Activity, streaks and consistency ---------- */

export function workoutsOn(state: AppState, date: string): Workout[] {
  return state.workouts.filter((w) => w.date === date);
}

/**
 * Active minutes for a day: the daily routine (its timed length, or 15 minutes
 * if finished without a time), logged workouts, and minutes entered by hand or
 * from Apple Health. Health's exercise minutes already include workouts done
 * with a watch, so with Health connected the larger figure is used, not the sum.
 */
export function activeMinutesOn(state: AppState, date: string): number {
  return activeMinutesBreakdown(state, date).total;
}

/**
 * Active minutes estimated from steps, when no minutes were entered or synced.
 * Rough rule: everyday pottering covers about 5,000 steps; walking above that at
 * about 100 steps a minute, with half of it counted as brisk. So about 5 minutes
 * per 1,000 steps over 5,000 (11,000 steps: about 30 minutes). An estimate.
 */
export function stepsActiveEstimate(steps: number): number {
  return Math.max(0, Math.round(((steps - 5000) / 100) * 0.5));
}

/**
 * Minutes for a day's 15: the time recorded, else 15 if finished. Capped at 30, so a session left
 * open by mistake (recorded before the player stopped counting idle time) doesn't count as an hour.
 */
export const ROUTINE_MINUTES_CAP = 30;
export function routineMinutes(r: { seconds?: number; finished?: boolean } | undefined): number {
  if (!r) return 0;
  return r.seconds ? Math.min(ROUTINE_MINUTES_CAP, Math.round(r.seconds / 60)) : r.finished ? 15 : 0;
}

export function activeMinutesBreakdown(state: AppState, date: string): { total: number; fromSteps: number } {
  const a = state.activity[date];
  const fromSteps = !state.health?.connected && !a?.activeMinutes ? stepsActiveEstimate(a?.steps ?? 0) : 0;
  const extra = (a?.activeMinutes ?? 0) + fromSteps;
  const r = state.routineLogs[date];
  const routine = routineMinutes(r);
  const sessions = routine + workoutsOn(state, date).reduce((s, w) => s + (w.durationMin || 0), 0);
  return { total: state.health?.connected ? Math.max(extra, sessions) : extra + sessions, fromSteps };
}

/** A day counts as active if the daily routine was finished or any workout was logged. */
export function isActiveDay(state: AppState, date: string): boolean {
  return !!state.routineLogs[date]?.finished || state.workouts.some((w) => w.date === date);
}

export function isRestDay(state: AppState, date: string): boolean {
  return state.restDays.includes(date);
}

/**
 * Current streak of active days. Planned rest days pause the streak without
 * breaking it. Today doesn't break the streak until it's over.
 */
/*
 * Streaks follow 'never miss twice': one missed day doesn't break the streak
 * (it doesn't add to it either); two missed days in a row do, unless a streak
 * freeze covers the second. A freeze is earned for every 14 days in a streak,
 * up to two held. Planned rest days and light days count as normal.
 */
export const FREEZE_EVERY = 14;
export const MAX_FREEZES = 2;

export interface StreakInfo {
  /** Active days in the current streak. */
  current: number;
  best: number;
  /** Freezes held now. */
  freezes: number;
  /** Yesterday was missed and forgiven: today must be done to keep the streak. */
  missedYesterday: boolean;
}

export function streakInfo(state: AppState): StreakInfo {
  const today = todayKey();
  const active = new Set<string>([...Object.keys(state.routineLogs).filter((d) => state.routineLogs[d].finished), ...state.workouts.map((w) => w.date)]);
  if (!active.size) return { current: 0, best: 0, freezes: 0, missedYesterday: false };
  let day = [...active].sort()[0];
  let current = 0;
  let best = 0;
  let freezes = 0;
  let misses = 0;
  for (let i = 0; i < 3650 && day <= today; i++, day = addDays(day, 1)) {
    if (active.has(day)) {
      current++;
      misses = 0;
      if (current % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
      best = Math.max(best, current);
    } else if (isRestDay(state, day) || day === today) {
      // A rest day pauses the streak; today isn't missed until it's over.
    } else {
      misses++;
      if (misses >= 2) {
        if (freezes > 0) {
          freezes--;
          misses = 1;
        } else {
          current = 0;
          freezes = 0;
        }
      }
    }
  }
  const yesterday = addDays(today, -1);
  const missedYesterday = current > 0 && misses === 1 && !active.has(yesterday) && !isRestDay(state, yesterday);
  return { current, best, freezes, missedYesterday };
}

export function currentStreak(state: AppState): number {
  return streakInfo(state).current;
}

export function bestStreak(state: AppState): number {
  return streakInfo(state).best;
}

export function totalActiveDays(state: AppState): number {
  const days = new Set<string>([...Object.keys(state.routineLogs).filter((d) => state.routineLogs[d].finished), ...state.workouts.map((w) => w.date)]);
  return days.size;
}

export function foodLoggingStreak(state: AppState): number {
  const logged = new Set(state.foods.map((f) => f.date));
  let day = todayKey();
  if (!logged.has(day)) day = addDays(day, -1);
  let n = 0;
  while (logged.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Rough training load over the last seven days, used to suggest rest. */
export function recentLoad(state: AppState): { intenseDays: number; totalMinutes: number } {
  const days = lastNDays(7);
  const recent = state.workouts.filter((w) => days.includes(w.date));
  const intenseDays = new Set(recent.filter((w) => w.intensity === "intense").map((w) => w.date)).size;
  return { intenseDays, totalMinutes: recent.reduce((s, w) => s + w.durationMin, 0) };
}

export function restAdvice(state: AppState): string | null {
  const { intenseDays, totalMinutes } = recentLoad(state);
  const yesterday = addDays(todayKey(), -1);
  const hardYesterday = state.workouts.some((w) => w.date === yesterday && w.intensity === "intense");
  if (intenseDays >= 4) return "Four or more intense sessions this week. Make today a recovery or rest day.";
  if (totalMinutes > 600) return "Over ten hours of training this week. Ease off and use recovery mode today.";
  if (hardYesterday) return "Hard session yesterday. Light or recovery mode is a sensible choice today.";
  return null;
}

/* ---------- Personal bests ---------- */

export interface PersonalBest {
  exercise: string;
  weightKg: number;
  reps: number;
  date: string;
}

export function personalBests(workouts: Workout[]): PersonalBest[] {
  const best = new Map<string, PersonalBest>();
  for (const w of workouts) {
    for (const ex of w.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (!key) continue;
      for (const s of ex.sets) {
        const cur = best.get(key);
        const better = !cur || s.weightKg > cur.weightKg || (s.weightKg === cur.weightKg && s.reps > cur.reps);
        if (better && (s.reps > 0 || s.weightKg > 0)) best.set(key, { exercise: ex.name.trim(), weightKg: s.weightKg, reps: s.reps, date: w.date });
      }
    }
  }
  return [...best.values()].sort((a, b) => a.exercise.localeCompare(b.exercise));
}

export function cardioBests(workouts: Workout[]) {
  const out: { category: string; longestKm: number; fastestPace: number | null }[] = [];
  const byCat = new Map<string, Workout[]>();
  workouts.filter((w) => w.distanceKm && w.distanceKm > 0).forEach((w) => byCat.set(w.category, [...(byCat.get(w.category) ?? []), w]));
  byCat.forEach((list, category) => {
    const longestKm = Math.max(...list.map((w) => w.distanceKm!));
    // Indoor and e-bike speeds aren't comparable with riding under your own power outdoors.
    const paces = list.filter((w) => w.durationMin > 0 && !["indoor", "spin", "ebike"].includes(w.ride?.kind ?? "")).map((w) => w.durationMin / w.distanceKm!);
    out.push({ category, longestKm, fastestPace: paces.length ? Math.min(...paces) : null });
  });
  return out;
}

export function formatPace(minPerKm: number): string {
  const total = Math.round(minPerKm * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} /km`;
}

/* ---------- Weekly report ---------- */

export type GoalState = "met" | "close" | "missed" | "rest" | null;

/**
 * How many days a week each goal needs to be met to count as on track. Most days, not every day:
 * the weekly average is what changes weight, and a rest day is part of training.
 */
export const WEEKLY_AIM = { calories: 5, protein: 5, active: 5, steps: 4 } as const;

export interface WeeklyReport {
  start: string;
  end: string;
  workoutsCompleted: number;
  routineDays: number;
  exerciseMinutes: number;
  avgSteps: number | null;
  stepGoalDays: number;
  avgCalories: number | null;
  avgProtein: number | null;
  foodDays: number;
  weightChange: number | null;
  measurementChanges: { label: string; change: number }[];
  goalCompletion: number;
  /** Each day's four goals: met, close, missed, a planned rest day (activity only), or null with nothing logged to judge. */
  goalDays: { date: string; active: GoalState; steps: GoalState; calories: GoalState; protein: GoalState }[];
  activeDays: number;
  calorieDays: number;
  proteinDays: number;
  achievements: string[];
  suggestions: string[];
}

export function weeklyReport(state: AppState, end = todayKey()): WeeklyReport {
  const days = lastNDays(7, end);
  const start = days[0];
  const t = state.profile?.targets;
  const inWeek = <T extends { date: string }>(xs: T[]) => xs.filter((x) => x.date >= start && x.date <= end);

  const workouts = inWeek(state.workouts);
  const routineDays = days.filter((d) => state.routineLogs[d]?.finished).length;
  const activeDays = days.filter((d) => isActiveDay(state, d)).length;
  const routineMinutes = routineDays * 8;
  const exerciseMinutes = workouts.reduce((s, w) => s + w.durationMin, 0) + routineMinutes;

  const activity = days.map((d) => state.activity[d]).filter((a): a is NonNullable<typeof a> => !!a && a.steps > 0);
  const avgSteps = activity.length ? Math.round(activity.reduce((s, a) => s + a.steps, 0) / activity.length) : null;
  const stepGoalDays = t ? activity.filter((a) => a.steps >= t.steps).length : 0;

  const foodDays = days.filter((d) => state.foods.some((f) => f.date === d));
  const dayTotals = foodDays.map((d) => sumNutrients(foodsOn(state, d)));
  const avgCalories = dayTotals.length ? Math.round(dayTotals.reduce((s, n) => s + n.kcal, 0) / dayTotals.length) : null;
  const avgProtein = dayTotals.length ? Math.round(dayTotals.reduce((s, n) => s + n.protein, 0) / dayTotals.length) : null;
  const calorieDays = t ? dayTotals.filter((n) => n.kcal <= t.calories * 1.05).length : 0;
  const proteinDays = t ? dayTotals.filter((n) => n.protein >= t.proteinG * 0.9).length : 0;

  const endTrend = trendWeight(state.weights, end);
  const startTrend = trendWeight(state.weights, addDays(start, -1));
  const weightChange = endTrend !== null && startTrend !== null ? Math.round((endTrend - startTrend) * 10) / 10 : null;

  const ms = [...state.measurements].sort((a, b) => a.date.localeCompare(b.date));
  const before = ms.filter((m) => m.date < start).pop();
  const latest = ms.filter((m) => m.date <= end).pop();
  const measurementChanges: { label: string; change: number }[] = [];
  if (before && latest && latest.date >= start) {
    (["waistCm", "chestCm", "hipsCm"] as const).forEach((k) => {
      if (before[k] && latest[k]) measurementChanges.push({ label: k.replace("Cm", ""), change: Math.round((latest[k]! - before[k]!) * 10) / 10 });
    });
  }

  // Four equally weighted daily goals: move, steps, calories, protein.
  const goalDays = days.map((d) => {
    const steps = state.activity[d]?.steps ?? 0;
    const logged = foodDays.includes(d);
    const n = logged ? sumNutrients(foodsOn(state, d)) : null;
    // Close: near enough that one day makes no real difference. Calories up to about 15% over,
    // protein from three-quarters of the target, steps from three-quarters.
    const grade = (ratio: number, met: number, close: number): GoalState => (ratio >= met ? "met" : ratio >= close ? "close" : "missed");
    return {
      date: d,
      active: (isActiveDay(state, d) ? "met" : isRestDay(state, d) ? "rest" : "missed") as GoalState,
      steps: t && steps > 0 ? grade(steps / t.steps, 1, 0.75) : null,
      calories: (t && n ? (n.kcal <= t.calories * 1.05 ? "met" : n.kcal <= t.calories * 1.15 ? "close" : "missed") : null) as GoalState,
      protein: t && n ? grade(n.protein / t.proteinG, 0.9, 0.75) : null,
    };
  });
  const possible = 7 * 4;
  const hit = activeDays + stepGoalDays + calorieDays + proteinDays;
  const goalCompletion = Math.round((hit / possible) * 100);

  const achievements: string[] = [];
  const suggestions: string[] = [];
  if (activeDays >= 5) achievements.push(`Active on ${activeDays} of seven days.`);
  else if (activeDays > 0) achievements.push(`Showed up on ${activeDays} ${activeDays === 1 ? "day" : "days"}. Every one counts.`);
  if (stepGoalDays >= 4) achievements.push(`Hit your step target on ${stepGoalDays} days.`);
  if (proteinDays >= 4) achievements.push(`Protein target met on ${proteinDays} days.`);
  if (weightChange !== null && weightChange < 0 && state.profile && state.profile.targetWeightKg < (startWeight(state) ?? state.profile.startWeightKg))
    achievements.push(`Trend weight down ${formatWeightAmount(weightChange, state.profile.weightUnit ?? "kg")}.`);
  if (foodDays.length >= 6) achievements.push("Food logged on almost every day.");

  if (activeDays < 5) suggestions.push(`Aim for ${Math.min(7, activeDays + 1)} active days next week. Light mode counts.`);
  if (avgSteps !== null && t && avgSteps < t.steps) suggestions.push(`Add about ${roundTo(Math.min(2000, t.steps - avgSteps), 250).toLocaleString("en-GB")} steps a day. A 15-minute walk is roughly 1,500.`);
  if (avgSteps === null) suggestions.push("Record your steps each day to see your movement trend.");
  if (avgProtein !== null && t && avgProtein < t.proteinG * 0.9) suggestions.push(`Protein averaged ${avgProtein} g against ${t.proteinG} g. Add a protein source to breakfast.`);
  if (foodDays.length < 4) suggestions.push("Log food on at least four days for a reliable picture.");
  if (state.weights.filter((w) => w.date >= start).length < 2) suggestions.push("Weigh in two or three times a week at the same time for a clearer trend.");

  return {
    start,
    end,
    workoutsCompleted: workouts.length + routineDays,
    routineDays,
    exerciseMinutes,
    avgSteps,
    stepGoalDays,
    avgCalories,
    avgProtein,
    foodDays: foodDays.length,
    weightChange,
    measurementChanges,
    goalCompletion,
    goalDays,
    activeDays,
    calorieDays,
    proteinDays,
    achievements,
    suggestions: suggestions.slice(0, 3),
  };
}

function roundTo(n: number, step: number) {
  return Math.round(n / step) * step;
}
