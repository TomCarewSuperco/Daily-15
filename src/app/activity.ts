import { activeMinutesBreakdown, lastNDays, routineMinutes, stepsActiveEstimate, workoutsOn } from "./calc";
import type { AppState } from "./types";

/*
 * Activity across everything: the daily 15, strength sessions, cardio (machines,
 * swims, rides, classes) and walking. A day with few steps but a swim or a gym
 * session is still an active day. Totals match the active-minutes figure used
 * elsewhere in the app.
 */
export const ACTIVITY_KINDS = [
  // Your 15 in Signal red, as everywhere; the rest validated for colour-blind separation.
  { key: "daily15", label: "Your 15", colour: "#FF4A1C" },
  { key: "strength", label: "Strength and mobility", colour: "#1F48FF" },
  { key: "cardio", label: "Cardio and sport", colour: "#00A8C8" },
  { key: "walking", label: "Walking", colour: "#F2A600" },
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]["key"];
export type ActivityDay = Record<ActivityKind, number> & { date: string; total: number; steps: number };

const STRENGTH = /weight training|circuit|home workout|pilates|yoga/i;

export function activityOn(state: AppState, date: string): ActivityDay {
  const r = state.routineLogs[date];
  const daily15 = routineMinutes(r);
  let strength = 0;
  let cardio = 0;
  let walks = 0;
  for (const w of workoutsOn(state, date)) {
    const m = w.durationMin || 0;
    if (/walking/i.test(w.category)) walks += m;
    else if (STRENGTH.test(w.category)) strength += m;
    else cardio += m;
  }
  const sessions = daily15 + strength + cardio + walks;
  // Everyday walking: synced or entered active minutes, else estimated from steps. A watch's active
  // minutes already include any sessions it recorded, so only the part beyond them is added.
  const a = state.activity[date];
  const fromDay = a?.activeMinutes || (!state.health?.connected ? stepsActiveEstimate(a?.steps ?? 0) : 0);
  const everyday = state.health?.connected ? Math.max(0, fromDay - sessions) : fromDay;
  const walking = walks + everyday;
  const total = daily15 + strength + cardio + walking;
  return { date, daily15, strength, cardio, walking, total, steps: a?.steps ?? 0 };
}

export function activityWeek(state: AppState, end: string): ActivityDay[] {
  return lastNDays(7, end).map((d) => activityOn(state, d));
}

/** Days where steps were under target but other activity still met the active-minutes target. */
export function savedByTraining(week: ActivityDay[], stepTarget: number, minutesTarget: number): number {
  return week.filter((d) => d.steps > 0 && d.steps < stepTarget && d.total >= minutesTarget && d.total - d.walking > 0).length;
}

// Keep in step with the active-minutes figure shown elsewhere.
export const totalMatches = (state: AppState, date: string) => activeMinutesBreakdown(state, date).total === activityOn(state, date).total;

/*
 * The weekly activity goal, as in the UK Chief Medical Officers' guidelines (2019, refreshed 2026)
 * and WHO (2020): at least 150 minutes of moderate activity a week, where a vigorous minute counts
 * as two, plus muscle strengthening on at least two days. The daily 15 at standard counts as
 * vigorous and as strength; short strength and Pilates count as moderate; yoga, recovery and breathwork
 * as light. Pilates and yoga count as strength days (the NHS lists both as muscle strengthening: to check). For review by a PT.
 */
export const WEEKLY_ACTIVITY_MINUTES = 150;
export const STRENGTH_DAYS = 2;

export interface ActivityMinutes {
  moderate: number;
  vigorous: number;
  /** Light activity: good for you, but not counted towards the 150. */
  light: number;
  /** Moderate plus twice vigorous. */
  counted: number;
  strength: boolean;
}

export function countedOn(state: AppState, date: string): ActivityMinutes {
  const day = activityOn(state, date);
  const r = state.routineLogs[date];
  let moderate = 0;
  let vigorous = 0;
  let light = 0;
  let strength = false;
  if (day.daily15) {
    // Strength is vigorous, unless it felt easy. Pilates and short strength are moderate. Yoga, recovery
    // (mobility and breathing) and breathwork are light: good for you, but not counted towards the 150.
    const mode = r?.mode ?? "standard";
    if (mode === "standard" && r?.feeling !== "easy") vigorous += day.daily15;
    else if (mode === "standard" || mode === "light" || mode.startsWith("pilates")) moderate += day.daily15;
    else light += day.daily15;
    // Pilates and yoga work the muscles, so they count as strength days, as the daily 15 does.
    if (mode !== "recovery" && mode !== "breathe") strength = true;
  }
  for (const w of workoutsOn(state, date)) {
    const m = w.durationMin || 0;
    if (w.intensity === "intense") vigorous += m;
    else if (w.intensity === "light") light += m;
    else moderate += m;
    if (STRENGTH.test(w.category) && w.intensity !== "light") strength = true;
  }
  // Everyday walking beyond logged walks: brisk, so moderate.
  const loggedWalks = workoutsOn(state, date).filter((w) => /walking/i.test(w.category)).reduce((t, w) => t + (w.durationMin || 0), 0);
  moderate += Math.max(0, day.walking - loggedWalks);
  return { moderate, vigorous, light, counted: moderate + 2 * vigorous, strength };
}

export interface ActivityGoal extends ActivityMinutes {
  target: number;
  strengthDays: number;
  days: (ActivityMinutes & { date: string })[];
}

export function weeklyActivity(state: AppState, end: string): ActivityGoal {
  const days = lastNDays(7, end).map((date) => ({ date, ...countedOn(state, date) }));
  const sum = (k: "moderate" | "vigorous" | "light" | "counted") => days.reduce((t, d) => t + d[k], 0);
  return {
    moderate: sum("moderate"),
    vigorous: sum("vigorous"),
    light: sum("light"),
    counted: sum("counted"),
    strength: days.filter((d) => d.strength).length >= STRENGTH_DAYS,
    strengthDays: days.filter((d) => d.strength).length,
    target: state.profile?.targets.weeklyActivity ?? WEEKLY_ACTIVITY_MINUTES,
    days,
  };
}

/** Brisk everyday walking, Compendium of Physical Activities (2024) walking at about 3 mph. */
const EVERYDAY_WALK_MET = 3.5;

export interface DaySources {
  /** Minutes of the day's 15, of logged sessions, and of everyday activity beyond them. */
  daily15: number;
  sessions: number;
  everyday: number;
  /** Where the everyday minutes came from. */
  everydayFrom: "health" | "entered" | "steps" | null;
}

/** The day's active minutes by where they came from, matching activityOn's total. */
export function daySources(state: AppState, date: string): DaySources {
  const day = activityOn(state, date);
  const loggedWalks = workoutsOn(state, date).filter((w) => /walking/i.test(w.category)).reduce((t, w) => t + (w.durationMin || 0), 0);
  const sessions = day.strength + day.cardio + loggedWalks;
  const everyday = day.walking - loggedWalks;
  const a = state.activity[date];
  const everydayFrom = !everyday ? null : a?.activeMinutes ? (state.health?.connected ? "health" : "entered") : "steps";
  return { daily15: day.daily15, sessions, everyday, everydayFrom };
}

/** The day's sources in words: '70 min from Apple Health, 20 min logged'. */
export function sourcesLine(s: DaySources, healthName: string): string {
  const from = { health: `from ${healthName}`, entered: "entered by hand", steps: "estimated from steps" } as const;
  return [
    s.daily15 ? `${s.daily15} min Your 15` : "",
    s.sessions ? `${s.sessions} min logged` : "",
    s.everyday && s.everydayFrom ? `${s.everyday} min ${from[s.everydayFrom]}` : "",
  ].filter(Boolean).join(", ");
}

export interface DayBurn {
  kcal: number;
  /** True when any part is an estimate. */
  estimated: boolean;
  source: string;
}

/**
 * Calories burned in activity on a day. With Apple Health's active energy, that figure, as it
 * already includes workouts the watch recorded; sessions logged here only count when they add up to
 * more. Without it: logged sessions (saved or estimated), Your 15, and everyday walking beyond them.
 */
export function dayBurn(state: AppState, date: string, weightKg: number, sessionKcal: { kcal: number; estimated: boolean }[], daily15Kcal: number, healthName: string): DayBurn | null {
  const logged = sessionKcal.reduce((t, k) => t + k.kcal, 0) + daily15Kcal;
  const loggedEstimated = sessionKcal.some((k) => k.estimated) || daily15Kcal > 0;
  const health = state.health?.connected ? state.activity[date]?.activityKcal ?? 0 : 0;
  if (health && health >= logged) return { kcal: Math.round(health), estimated: false, source: `active energy from ${healthName}` };
  const s = daySources(state, date);
  const walking = !state.health?.connected && s.everyday && weightKg ? Math.round((EVERYDAY_WALK_MET * weightKg * (s.everyday / 60)) / 10) * 10 : 0;
  const total = logged + walking;
  if (!total) return null;
  const parts = [logged ? "sessions" : "", walking ? "everyday walking" : ""].filter(Boolean).join(" and ");
  return { kcal: total, estimated: loggedEstimated || walking > 0, source: parts };
}
