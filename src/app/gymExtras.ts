import { addDays, lastNDays } from "./calc";
import { findExercise } from "./exercises";
import type { Experience, Profile, Sex, Workout } from "./types";

/*
 * Three aids for gym sessions. Rough guides for review by a personal trainer.
 *
 * 1. Starting weights for an exercise never done before: a share of body weight for a
 *    beginner man's working sets of 8 to 12, scaled for women and for experience. Set low on
 *    purpose: the gym player says to go up if the last reps feel easy. The ratios are the app's
 *    own estimates, set at about 60% of typical novice one-rep standards.
 * 2. Legs after endurance: after a long or hard run or ride the day before (or earlier the same
 *    day), one set fewer on leg exercises.
 * 3. Weekly sets per muscle group from logged sessions: about ten hard sets a week per muscle
 *    is the commonly cited mark for building muscle (Schoenfeld, Ogborn and Krieger, J Sports Sci
 *    2017, doi:10.1080/02640414.2016.1210197). The first muscle listed for an exercise counts a
 *    full set, the others half.
 */

/** Working weight as a share of body weight, beginner man. Dumbbells per hand. */
const START_RATIO: Record<string, number> = {
  "Back squat": 0.5, Deadlift: 0.6, "Bench press": 0.4, "Overhead press": 0.25, "Bent-over row": 0.35, "Romanian deadlift": 0.45,
  "Hip thrust": 0.5, "Leg press": 0.8, "Lat pulldown": 0.4, "Seated cable row": 0.4, "Chest press machine": 0.35, "Leg curl": 0.25,
  "Leg extension": 0.3, "Triceps pushdown": 0.15, "Face pull": 0.12, "Goblet squat": 0.15, "Dumbbell Romanian deadlift": 0.12,
  "Dumbbell row": 0.15, "Dumbbell bench press": 0.12, "Dumbbell shoulder press": 0.1, "Split squat": 0.08, "Bicep curl": 0.08,
  "Hammer curl": 0.08, "Lateral raise": 0.04, "Overhead tricep extension": 0.1, "Kettlebell swing": 0.16, "Kettlebell deadlift": 0.2,
  "Kettlebell goblet squat": 0.15, "Calf raise": 0.1, "Dumbbell hip thrust": 0.2, "Dumbbell reverse lunge": 0.08, "Reverse fly": 0.04,
  "Dumbbell floor press": 0.12, "Dumbbell chest fly": 0.06, "Dumbbell pullover": 0.1, "Single-leg Romanian deadlift": 0.08, "Farmer's carry": 0.25,
};
const SEX_SCALE: Record<Sex, number> = { male: 1, female: 0.65 };
const EXP_SCALE: Record<Experience, number> = { beginner: 1, intermediate: 1.4, advanced: 1.8 };

export function startingWeight(exercise: string, profile: Pick<Profile, "sex" | "experience"> | null | undefined, bodyKg: number | null): number | null {
  const ratio = START_RATIO[exercise.trim()];
  if (!ratio || !profile || !bodyKg) return null;
  const eq = findExercise(exercise)?.equipment;
  const kg = ratio * bodyKg * SEX_SCALE[profile.sex] * EXP_SCALE[profile.experience];
  if (eq === "barbell") return Math.max(20, Math.round(kg / 2.5) * 2.5);
  if (eq === "machine") return Math.max(5, Math.round(kg / 5) * 5);
  if (eq === "kettlebell") return Math.max(8, Math.round(kg / 4) * 4);
  return Math.max(2, Math.round(kg / 2) * 2);
}

const LEG = /legs|quads|hamstrings|glutes|calves/i;
export const isLegExercise = (name: string) => LEG.test(findExercise(name)?.muscles.split(",")[0] ?? "");

/** A long or hard run or ride the day before or earlier the same day, in words, or null. */
export function tiredLegs(workouts: Workout[], date: string): string | null {
  const recent = workouts.filter((w) => (w.date === date || w.date === addDays(date, -1)) && /running|cycling/i.test(w.category));
  const big = recent.find((w) => w.durationMin >= 60 || (w.intensity === "intense" && w.durationMin >= 40) || (w.distanceKm ?? 0) >= (w.category === "Running" ? 10 : 40));
  if (!big) return null;
  const what = big.category === "Running" ? "run" : "ride";
  return `${big.date === date ? "today's" : "yesterday's"} ${Math.round(big.durationMin)}-minute ${what}`;
}

export const MUSCLE_GROUPS = ["Legs", "Glutes", "Back", "Chest", "Shoulders", "Arms", "Core"] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
const GROUP_OF: [RegExp, MuscleGroup][] = [
  [/quads|hamstrings|calves|legs/i, "Legs"],
  [/glutes/i, "Glutes"],
  [/back/i, "Back"],
  [/chest/i, "Chest"],
  [/shoulders/i, "Shoulders"],
  [/biceps|triceps|forearms/i, "Arms"],
  [/core|obliques/i, "Core"],
];
export const WEEKLY_SETS_MARK = 10;

/** Sets per muscle group over the seven days to `end`, from logged sessions with exercises. */
export function weeklySets(workouts: Workout[], end: string): Record<MuscleGroup, number> {
  const days = new Set(lastNDays(7, end));
  const out = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0])) as Record<MuscleGroup, number>;
  for (const w of workouts) {
    if (!days.has(w.date)) continue;
    for (const e of w.exercises) {
      const muscles = findExercise(e.name)?.muscles.split(",").map((m) => m.trim()) ?? [];
      const sets = e.sets.length;
      const seen = new Set<MuscleGroup>();
      muscles.forEach((m, i) => {
        const g = GROUP_OF.find(([re]) => re.test(m))?.[1];
        if (!g || seen.has(g)) return;
        seen.add(g);
        out[g] += i === 0 ? sets : sets / 2;
      });
    }
  }
  for (const g of MUSCLE_GROUPS) out[g] = Math.round(out[g] * 2) / 2;
  return out;
}
