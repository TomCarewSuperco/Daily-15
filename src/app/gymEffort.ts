import { restFor, sessionMinutes } from "./gym";
import { MAIN_LIFTS } from "./tailor";
import type { ExerciseEntry, Intensity } from "./types";

/*
 * A weights session's length and effort from what was in it, for the calorie estimate when no time
 * or effort has been chosen. Energy in a weights session follows time and how little rest there is
 * far more than the load lifted, so the sets and rests set the time, and the rest and the share of
 * big lifts set the effort (light, moderate or intense, at the Compendium's 3.5, 5 and 6 METs).
 * An estimate: weights sessions vary a great deal between people.
 */

export interface GymPlan {
  minutes: number;
  sets: number;
  /** Average rest between sets, seconds. */
  restSec: number;
  /** Share of sets on big multi-joint lifts. */
  bigShare: number;
  intensity: Intensity;
  /** In words, for the calorie note: '12 sets, about 90 s rest, mostly big lifts'. */
  summary: string;
}

export function gymPlan(exercises: ExerciseEntry[], category: string, restSec?: number): GymPlan | null {
  const named = exercises.filter((e) => e.name.trim() && e.sets.length);
  const sets = named.reduce((t, e) => t + e.sets.length, 0);
  if (sets < 2) return null;
  const remembered = restSec ? Object.fromEntries(named.map((e) => [e.name.trim().toLowerCase(), restSec])) : {};
  const rows = named.map((e): [string, number, number] => [e.name, e.sets.length, e.sets[0]?.reps || 10]);
  const minutes = sessionMinutes(rows, category, remembered);
  const circuit = category === "HIIT" || category === "Circuit training";
  const rest = restSec ?? (circuit ? 20 : Math.round(named.reduce((t, e) => t + e.sets.length * restFor(e.name, {}), 0) / sets));
  const big = named.filter((e) => MAIN_LIFTS.has(e.name.trim())).reduce((t, e) => t + e.sets.length, 0) / sets;
  const intensity: Intensity = rest <= 60 && sets >= 8 ? "intense" : rest >= 90 && big < 0.35 ? "light" : "moderate";
  const mix = big >= 0.6 ? "mostly big lifts" : big < 0.35 ? "mostly smaller exercises" : "a mix of big lifts and smaller exercises";
  return { minutes, sets, restSec: rest, bigShare: big, intensity, summary: `${sets} sets, about ${rest} s rest, ${mix}` };
}
