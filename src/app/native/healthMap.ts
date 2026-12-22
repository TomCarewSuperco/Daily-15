import type { Workout as HealthWorkout, WorkoutType } from "@capgo/capacitor-health";
import { toKey } from "../calc";
import type { Intensity, RideDetail, Workout } from "../types";

/*
 * Turns a workout read from Apple Health or Health Connect into a Quarter workout.
 * Kept apart from health.ts so it can be tested without the native plugin.
 *
 * Rides: HealthKit records indoor and outdoor cycling as the same workout type and marks
 * indoor sessions with HKIndoorWorkout = 1 in the metadata. The plugin passes on metadata
 * held as text or numbers only, so elevation (HKElevationAscended, a quantity) usually
 * doesn't arrive. It is read when it does. Average power isn't on the workout itself, so
 * imported rides carry no watts.
 */

export const CATEGORY: Partial<Record<WorkoutType, string>> = {
  running: "Running",
  runningTreadmill: "Running",
  cycling: "Cycling",
  bikingStationary: "Cycling",
  handCycling: "Cycling",
  swimming: "Swimming",
  swimmingPool: "Swimming",
  swimmingOpenWater: "Swimming",
  walking: "Walking",
  hiking: "Walking",
  boxing: "Boxing",
  kickboxing: "Boxing",
  yoga: "Yoga",
  pilates: "Pilates",
  highIntensityIntervalTraining: "HIIT",
  traditionalStrengthTraining: "Weight training",
  functionalStrengthTraining: "Weight training",
  strengthTraining: "Weight training",
  weightlifting: "Weight training",
  crossTraining: "Circuit training",
  mixedCardio: "Circuit training",
  coreTraining: "Home workout",
  stairClimbing: "Stair climber",
  stairClimbingMachine: "Stair climber",
  stairs: "Stair climber",
  stepTraining: "Stair climber",
  elliptical: "Cross-trainer",
  rowing: "Rowing machine",
  rowingMachine: "Rowing machine",
};

export const isRideType = (t: WorkoutType) => CATEGORY[t] === "Cycling";

function intensityFromBurn(minutes: number, kcal: number | undefined): Intensity {
  if (!kcal || minutes <= 0) return "moderate";
  const perMin = kcal / minutes;
  if (perMin >= 9) return "intense";
  if (perMin < 4) return "light";
  return "moderate";
}

const truthy = (v?: string) => !!v && /^(1|true|yes)$/i.test(v.trim());

/** Metres from a metadata value such as "412", "412 m", "41200 cm" or "1352 ft". */
export function parseMetres(v?: string): number | undefined {
  if (!v) return undefined;
  const m = v.trim().match(/^(-?\d+(?:\.\d+)?)\s*(m|cm|ft|km)?$/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  const unit = (m[2] ?? "m").toLowerCase();
  const metres = unit === "cm" ? n / 100 : unit === "ft" ? n * 0.3048 : unit === "km" ? n * 1000 : n;
  return metres > 0 ? Math.round(metres) : undefined;
}

export function rideFromHealth(w: HealthWorkout): RideDetail {
  const md = w.metadata ?? {};
  const indoor = w.workoutType === "bikingStationary" || truthy(md.HKIndoorWorkout);
  const climbM = indoor ? undefined : parseMetres(md.HKElevationAscended);
  return { kind: indoor ? "indoor" : "road", ...(climbM ? { climbM } : {}) };
}

/** Outdoor rides with a distance are graded by speed, using the same bands as the ride estimate. */
function rideIntensity(km: number | undefined, minutes: number, ride: RideDetail, kcal?: number): Intensity {
  if (ride.kind !== "indoor" && km && minutes > 0) {
    const kmh = km / (minutes / 60);
    if (kmh < 16) return "light";
    if (kmh < 22.5) return "moderate";
    return "intense";
  }
  return intensityFromBurn(minutes, kcal);
}

export function fromHealthWorkout(w: HealthWorkout, sourceLabel: string): Workout {
  const durationMin = Math.max(1, Math.round(w.duration / 60));
  const category = CATEGORY[w.workoutType] ?? "Sport or other";
  const distanceKm = w.totalDistance ? Math.round((w.totalDistance / 1000) * 100) / 100 : undefined;
  const source = w.sourceName ?? sourceLabel;
  const base: Workout = {
    id: `health-${w.platformId ?? w.startDate}`,
    date: toKey(new Date(w.startDate)),
    category,
    name: `${CATEGORY[w.workoutType] ?? "Workout"} (${source})`,
    durationMin,
    intensity: intensityFromBurn(durationMin, w.totalEnergyBurned),
    distanceKm,
    ...(w.totalEnergyBurned ? { kcalBurned: Math.round(w.totalEnergyBurned) } : {}),
    exercises: [],
    notes: `Imported from ${sourceLabel}`,
  };
  if (category !== "Cycling") return base;
  const ride = rideFromHealth(w);
  const label = ride.kind === "indoor" ? "Indoor ride" : "Ride";
  return {
    ...base,
    name: `${label} (${source})`,
    intensity: rideIntensity(distanceKm, durationMin, ride, w.totalEnergyBurned),
    ride,
  };
}

/** Workouts Quarter wrote itself, if any, are skipped. */
export const fromQuarter = (w: HealthWorkout) => /daily 15|quarter/.test((w.sourceName ?? "").toLowerCase());

/**
 * Adds imported workouts that aren't already saved. A ride imported before rides had their own
 * details gains them, unless the user has since set them by hand.
 */
export function mergeHealthWorkouts(saved: Workout[], imported: Workout[]): { workouts: Workout[]; added: number; updated: number } {
  const byId = new Map(imported.map((w) => [w.id, w]));
  let updated = 0;
  const workouts = saved.map((w) => {
    const fresh = byId.get(w.id);
    if (!fresh?.ride || w.ride || w.category !== "Cycling") return w;
    updated++;
    return { ...w, ride: fresh.ride, intensity: fresh.intensity, name: w.name.startsWith("Cycling (") ? fresh.name : w.name };
  });
  const have = new Set(saved.map((w) => w.id));
  const added = imported.filter((w) => !have.has(w.id));
  return { workouts: [...workouts, ...added], added: added.length, updated };
}
