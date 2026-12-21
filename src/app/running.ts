import { addDays } from "./calc";
import type { Intensity, Workout } from "./types";
import { swimMet } from "./swim";

/*
 * Runs and walks: where (outdoors or treadmill), the kind of run, and an energy estimate from pace,
 * incline and body weight. Energy uses the ACSM metabolic equations, which hold for steady walking
 * (about 3 to 6 km/h) and running (over about 8 km/h); between those, and for run-and-walk sessions,
 * they're blended. Estimates, shown as such. Wording for review by a personal trainer.
 */

export type RunStyle = "steady" | "run-walk" | "intervals" | "race";

export const RUN_STYLES: { value: RunStyle; label: string; intensity: Intensity }[] = [
  // The NHS counts running as vigorous and brisk walking as moderate. Run and walk mixes the two.
  { value: "steady", label: "Steady run", intensity: "intense" },
  { value: "run-walk", label: "Run and walk", intensity: "moderate" },
  { value: "intervals", label: "Intervals", intensity: "intense" },
  { value: "race", label: "Race or parkrun", intensity: "intense" },
];

/** The talk test, the simplest guide to how hard a session was. */
export const TALK_TEST: Record<Intensity, string> = {
  light: "Light: you could sing. Gentle walking or an easy stretch. Good for you, but it doesn't count towards the 150 weekly minutes.",
  moderate: "Moderate: you can talk but not sing. Brisk walking, or a run-walk where the running is comfortable. Counts minute for minute.",
  intense: "Intense: only a few words before you need a breath. Running, or hard intervals. Each minute counts double towards the 150.",
};

export const isRunOrWalk = (category: string) => category === "Running" || category === "Walking";

const vo2Walk = (mPerMin: number, grade: number) => 0.1 * mPerMin + 1.8 * mPerMin * grade + 3.5;
const vo2Run = (mPerMin: number, grade: number) => 0.2 * mPerMin + 0.9 * mPerMin * grade + 3.5;
/** METs when there's no distance: by kind of session. */
const METS: Record<RunStyle | "walk", number> = { steady: 9.8, "run-walk": 6.5, intervals: 10, race: 11, walk: 3.8 };

/**
 * Calories for a run or walk, gross (including what the body burns at rest), as a watch would show.
 * Incline is the treadmill's; climb is metres of ascent outdoors, spread over the distance.
 */
export function estimateRunKcal(w: Pick<Workout, "category" | "durationMin" | "distanceKm" | "inclinePct" | "climbM" | "runStyle">, weightKg: number): number | null {
  if (!isRunOrWalk(w.category) || !w.durationMin || w.durationMin <= 0 || !weightKg) return null;
  const walking = w.category === "Walking";
  const style: RunStyle = w.runStyle ?? "steady";
  let vo2: number;
  if (w.distanceKm && w.distanceKm > 0) {
    const m = w.distanceKm * 1000;
    const speed = m / w.durationMin;
    const grade = Math.max(0, Math.min(0.25, w.inclinePct != null ? w.inclinePct / 100 : w.climbM ? w.climbM / m : 0));
    if (walking) vo2 = speed > 134 ? vo2Run(speed, grade) : vo2Walk(speed, grade);
    else if (style === "run-walk") vo2 = (vo2Walk(speed, grade) + vo2Run(speed, grade)) / 2;
    else if (speed >= 134) vo2 = vo2Run(speed, grade);
    else {
      // Slow jogging, between walking and running speeds: blend by how close to running pace it is.
      const k = Math.max(0, (speed - 100) / 34);
      vo2 = (1 - k) * vo2Walk(speed, grade) + k * vo2Run(speed, grade);
    }
  } else {
    const met = METS[walking ? "walk" : style] + (w.inclinePct ? w.inclinePct * 0.4 : 0);
    vo2 = met * 3.5;
  }
  // About 5 kcal per litre of oxygen.
  return Math.round(((vo2 * weightKg * w.durationMin) / 1000) * 5 / 10) * 10;
}

/* ---------- Best times and weekly distance ---------- */

export const RACE_DISTANCES: { km: number; label: string }[] = [
  { km: 5, label: "5 km" },
  { km: 10, label: "10 km" },
  { km: 21.0975, label: "Half marathon" },
  { km: 42.195, label: "Marathon" },
];

export interface BestTime {
  label: string;
  km: number;
  /** Minutes for the distance. */
  minutes: number;
  date: string;
  /** Set when the time comes from a longer run, at that run's average pace. */
  fromKm?: number;
}

/**
 * Best time at each standard distance. A run counts if it's the distance (allowing 1% for GPS) up to
 * 15% longer; a longer run's time is scaled to the distance at its average pace, and labelled as such.
 * Walks and run-walk sessions don't count.
 */
export function bestTimes(workouts: Workout[]): BestTime[] {
  const runs = workouts.filter((w) => w.category === "Running" && w.runStyle !== "run-walk" && w.distanceKm && w.distanceKm > 0 && w.durationMin > 0);
  const out: BestTime[] = [];
  for (const { km, label } of RACE_DISTANCES) {
    let best: BestTime | null = null;
    for (const w of runs) {
      const d = w.distanceKm!;
      if (d < km * 0.99 || d > km * 1.15) continue;
      const minutes = d > km * 1.01 ? (w.durationMin * km) / d : w.durationMin;
      if (!best || minutes < best.minutes) best = { label, km, minutes, date: w.date, ...(d > km * 1.01 ? { fromKm: d } : {}) };
    }
    if (best) out.push(best);
  }
  return out;
}

/** 24:05, or 1:52:30 over an hour. */
export function formatRunTime(minutes: number): string {
  const total = Math.round(minutes * 60);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

const mondayOf = (date: string) => addDays(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7));
const plusDays = addDays;

/** Running distance per week, Monday to Sunday, oldest first, ending with the current week. */
export function weeklyRunKm(workouts: Workout[], today: string, weeks = 8): { start: string; km: number }[] {
  const thisMonday = mondayOf(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = plusDays(thisMonday, -7 * (weeks - 1 - i));
    const end = plusDays(start, 6);
    const km = workouts.filter((w) => w.category === "Running" && w.date >= start && w.date <= end).reduce((t, w) => t + (w.distanceKm ?? 0), 0);
    return { start, km: Math.round(km * 10) / 10 };
  });
}

/**
 * A warning when the last seven days' running is well above the usual: big jumps in distance are linked
 * with running injuries. Compares the last seven days with the weekly average of the 28 days before.
 * Thresholds for review by a physiotherapist or running coach.
 */
export function buildUpWarning(workouts: Workout[], today: string): { last7: number; usual: number } | null {
  const sum = (from: string, to: string) => workouts.filter((w) => w.category === "Running" && w.date >= from && w.date <= to).reduce((t, w) => t + (w.distanceKm ?? 0), 0);
  const last7 = sum(plusDays(today, -6), today);
  const before = workouts.filter((w) => w.category === "Running" && w.distanceKm && w.date >= plusDays(today, -34) && w.date <= plusDays(today, -7));
  if (before.length < 3) return null;
  const usual = sum(plusDays(today, -34), plusDays(today, -7)) / 4;
  return last7 >= usual * 1.3 && last7 - usual >= 5 ? { last7: Math.round(last7 * 10) / 10, usual: Math.round(usual * 10) / 10 } : null;
}

/*
 * Everything else: METs by activity and how hard it felt, from the Compendium of Physical
 * Activities (Ainsworth and others). Rides with a distance use their speed instead; swims are in swim.ts.
 * Gross calories, like the run estimate: MET x body weight in kg x hours.
 */
const ACTIVITY_METS: Record<string, [light: number, moderate: number, intense: number]> = {
  HIIT: [6, 8, 10],
  "Circuit training": [4.3, 5.5, 8],
  "Weight training": [3.5, 5, 6],
  Cycling: [4, 6.8, 10],
  "Stair climber": [6, 8.8, 10],
  "Cross-trainer": [4.5, 5, 6.5],
  "Rowing machine": [4.8, 7, 8.5],
  Boxing: [5.5, 7.8, 10],
  Yoga: [2.5, 3, 4],
  Pilates: [2.8, 3, 4],
  "Home workout": [3.5, 5, 8],
  "Sport or other": [4, 6, 8],
};
const LEVEL: Record<Intensity, 0 | 1 | 2> = { light: 0, moderate: 1, intense: 2 };

function metFromSpeed(category: string, km: number, min: number): number | null {
  const kmh = km / (min / 60);
  if (category === "Cycling") return kmh < 16 ? 4 : kmh < 19 ? 6.8 : kmh < 22 ? 8 : kmh < 25 ? 10 : 12;
  return null;
}

/** Calories for any logged workout: runs and walks from pace, everything else from METs. Null without a weight or time. */
export function estimateWorkoutKcal(w: Pick<Workout, "category" | "durationMin" | "distanceKm" | "inclinePct" | "climbM" | "runStyle" | "intensity"> & { swim?: Workout["swim"] }, weightKg: number): number | null {
  if (isRunOrWalk(w.category)) return estimateRunKcal(w, weightKg);
  if (!w.durationMin || w.durationMin <= 0 || !weightKg) return null;
  // Swims by stroke (swim.ts); front crawl with a distance by speed.
  if (w.category === "Swimming") return Math.round((swimMet(w.swim?.stroke, w.intensity, w.distanceKm, w.durationMin) * weightKg * (w.durationMin / 60)) / 10) * 10;
  const mets = ACTIVITY_METS[w.category] ?? ACTIVITY_METS["Sport or other"];
  const met = (w.distanceKm && w.distanceKm > 0 ? metFromSpeed(w.category, w.distanceKm, w.durationMin) : null) ?? mets[LEVEL[w.intensity]];
  return Math.round((met * weightKg * (w.durationMin / 60)) / 10) * 10;
}
