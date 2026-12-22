import { Health, type HealthDataType } from "@capgo/capacitor-health";
import { addDays, lastNDays, todayKey, toKey, uid } from "../calc";
import type { AppState, Workout } from "../types";
import { fromHealthWorkout, fromQuarter, isRideType, mergeHealthWorkouts } from "./healthMap";
import { platform } from "./platform";

/*
 * Apple Health (and Android Health Connect) through @capgo/capacitor-health.
 * Reads steps, walking distance, active energy, exercise minutes, weight and
 * workouts. Writes weigh-ins back. Data stays on the phone apart from the
 * daily totals and workouts copied into the user's Quarter data.
 */

const READ: HealthDataType[] = ["steps", "distance", "calories", "exerciseTime", "weight", "workouts"];
const WRITE: HealthDataType[] = ["weight"];

export const healthName = platform === "android" ? "Health Connect" : "Apple Health";

export async function healthAvailable(): Promise<boolean> {
  if (platform === "web") return false;
  try {
    return (await Health.isAvailable()).available;
  } catch {
    return false;
  }
}

export async function connectHealth(): Promise<boolean> {
  const status = await Health.requestAuthorization({ read: READ, write: WRITE });
  // iOS never reveals whether read access was refused, so treat the request as connected.
  return platform === "ios" || status.readAuthorized.includes("steps");
}

async function dailySums(dataType: HealthDataType, start: string, end: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  try {
    const { samples } = await Health.queryAggregated({ dataType, startDate: start, endDate: end, bucket: "day", aggregation: "sum" });
    for (const s of samples) out[toKey(new Date(s.startDate))] = s.value;
  } catch {
    /* data type not permitted or unavailable */
  }
  return out;
}

export interface HealthSyncResult {
  next: (s: AppState) => AppState;
  days: number;
  workouts: number;
  weights: number;
}

/** Pulls the last `days` days from Health and returns a state updater. */
export async function pullHealth(days = 14): Promise<HealthSyncResult> {
  const keys = lastNDays(days);
  const start = new Date(`${keys[0]}T00:00:00`).toISOString();
  const end = new Date(`${addDays(todayKey(), 1)}T00:00:00`).toISOString();

  const [steps, distance, kcal, minutes] = await Promise.all([
    dailySums("steps", start, end),
    dailySums("distance", start, end),
    dailySums("calories", start, end),
    dailySums("exerciseTime", start, end),
  ]);

  let weightSamples: { date: string; kg: number; time: string }[] = [];
  try {
    const { samples } = await Health.readSamples({ dataType: "weight", startDate: start, endDate: end, limit: 200 });
    weightSamples = samples.map((s) => {
      const at = new Date(s.startDate);
      return { date: toKey(at), kg: Math.round(s.value * 10) / 10, time: `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}` };
    });
  } catch {
    /* not permitted */
  }

  let healthWorkouts: Workout[] = [];
  try {
    const { workouts } = await Health.queryWorkouts({ startDate: start, endDate: end, limit: 100 });
    healthWorkouts = workouts.filter((w) => !fromQuarter(w)).map((w) => fromHealthWorkout(w, healthName));
  } catch {
    /* not permitted */
  }

  const next = (s: AppState): AppState => {
    const activity = { ...s.activity };
    for (const d of keys) {
      const st = Math.round(steps[d] ?? 0);
      if (!st && !minutes[d]) continue;
      activity[d] = {
        date: d,
        steps: st || activity[d]?.steps || 0,
        distanceKm: distance[d] ? Math.round((distance[d] / 1000) * 10) / 10 : activity[d]?.distanceKm ?? 0,
        activeMinutes: Math.round(minutes[d] ?? activity[d]?.activeMinutes ?? 0),
        activityKcal: Math.round(kcal[d] ?? activity[d]?.activityKcal ?? 0),
      };
    }
    // Keep weigh-ins entered in the app. Add Health readings for other days: the earliest reading
    // of each day, since weight is lowest and steadiest first thing.
    const haveDate = new Set(s.weights.map((w) => w.date));
    const perDay = new Map<string, { kg: number; time: string }>();
    weightSamples.forEach((w) => { const had = perDay.get(w.date); if (!had || w.time < had.time) perDay.set(w.date, { kg: w.kg, time: w.time }); });
    const addedWeights = [...perDay].filter(([d]) => !haveDate.has(d)).map(([date, r]) => ({ id: uid(), date, kg: r.kg, time: r.time }));
    const { workouts } = mergeHealthWorkouts(s.workouts, healthWorkouts);
    return { ...s, activity, weights: [...s.weights, ...addedWeights], workouts };
  };

  return { next, days: keys.filter((d) => steps[d]).length, workouts: healthWorkouts.length, weights: weightSamples.length };
}

/** Reads rides from further back than the routine sync. Returns a state updater and counts. */
export async function pullHealthRides(days = 90): Promise<{ next: (s: AppState) => AppState; found: number }> {
  const start = new Date(`${addDays(todayKey(), -(days - 1))}T00:00:00`).toISOString();
  const end = new Date(`${addDays(todayKey(), 1)}T00:00:00`).toISOString();
  const rides: Workout[] = [];
  let anchor: string | undefined;
  // Page through in case there are more than 100 workouts in the window.
  for (let page = 0; page < 10; page++) {
    const r = await Health.queryWorkouts({ startDate: start, endDate: end, limit: 100, ascending: true, ...(anchor ? { anchor } : {}) });
    rides.push(...r.workouts.filter((w) => isRideType(w.workoutType) && !fromQuarter(w)).map((w) => fromHealthWorkout(w, healthName)));
    const nextAnchor = r.anchor;
    if (!nextAnchor || r.workouts.length < 100 || nextAnchor === anchor) break;
    anchor = nextAnchor;
  }
  return { next: (s) => ({ ...s, workouts: mergeHealthWorkouts(s.workouts, rides).workouts }), found: rides.length };
}

export async function saveWeightToHealth(kg: number, date: string): Promise<void> {
  const at = date === todayKey() ? new Date() : new Date(`${date}T08:00:00`);
  await Health.saveSample({ dataType: "weight", value: kg, unit: "kilogram", startDate: at.toISOString(), endDate: at.toISOString() });
}
