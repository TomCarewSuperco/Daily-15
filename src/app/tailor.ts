import { lastTimeFor } from "./gym";
import { isLegExercise, tiredLegs } from "./gymExtras";
import { todayKey } from "./calc";
import type { Experience, Goal, Profile, Workout } from "./types";

/*
 * Ready-made gym sessions set to the person: their experience and goal from the profile, and the
 * lifts they already do. Saved workouts (My workouts) are never changed.
 *
 * Basis, general guidance only and for review by a personal trainer:
 * - ACSM position stand, Progression models in resistance training for healthy adults (Med Sci
 *   Sports Exerc 2009;41:687-708): novices 1 to 3 sets of 8 to 12 reps; heavier loads of 1 to 6
 *   reps for strength in trained people; 6 to 12 reps for muscle growth.
 * - Free-weight barbell lifts take the most skill. For a beginner with no history of the lift, the
 *   session uses an easier version that trains the same movement (a goblet squat for a back squat).
 *   Anyone who has logged the barbell lift keeps it.
 */

export type Row = [name: string, sets: number, reps: number];

/** Barbell lifts and easier versions of the same movement, in order of preference. */
const EASIER: Record<string, string[]> = {
  "Back squat": ["Goblet squat", "Leg press"],
  Deadlift: ["Kettlebell deadlift", "Dumbbell Romanian deadlift"],
  "Romanian deadlift": ["Dumbbell Romanian deadlift"],
  "Bench press": ["Dumbbell bench press", "Chest press machine"],
  "Overhead press": ["Dumbbell shoulder press"],
  "Bent-over row": ["Dumbbell row", "Seated cable row"],
};

/** Big multi-joint lifts, where the rep range does most of the work of matching the goal. */
export const MAIN_LIFTS = new Set([
  "Back squat", "Deadlift", "Romanian deadlift", "Bench press", "Overhead press", "Bent-over row", "Hip thrust",
  "Goblet squat", "Kettlebell deadlift", "Kettlebell goblet squat", "Dumbbell Romanian deadlift", "Dumbbell bench press",
  "Dumbbell shoulder press", "Dumbbell row", "Leg press", "Chest press machine", "Lat pulldown", "Seated cable row", "Split squat",
]);

type Aim = "strength" | "muscle" | "general";
const aimOf = (g: Goal): Aim => (g === "strength" ? "strength" : g === "build-muscle" ? "muscle" : "general");

const GOAL_WORDS: Record<Aim, string> = { strength: "aiming to build strength", muscle: "aiming to build muscle", general: "aiming for fitness and fat loss" };

/** Reps on the main lifts for each goal and experience. */
const MAIN_REPS: Record<Aim, Record<Experience, [min: number, max: number]>> = {
  strength: { beginner: [8, 8], intermediate: [5, 6], advanced: [3, 5] },
  muscle: { beginner: [10, 10], intermediate: [8, 10], advanced: [6, 10] },
  general: { beginner: [10, 12], intermediate: [8, 12], advanced: [8, 12] },
};

export interface Tailored {
  rows: Row[];
  /** What changed, in words. Empty when the session suits as written. */
  note: string;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function tailorSession(rows: Row[], profile: Pick<Profile, "experience" | "goal"> | null | undefined, workouts: Workout[], date = todayKey()): Tailored {
  const legs = tiredLegs(workouts, date);
  if (!profile) return legsOnly(rows, legs);
  const exp = profile.experience;
  const aim = aimOf(profile.goal);
  const swaps: string[] = [];
  const names = new Set(rows.map((r) => r[0]));

  const out = rows.map(([name, sets, reps]): Row => {
    let n = name;
    if (exp === "beginner" && EASIER[name] && !lastTimeFor(workouts, name)) {
      const alt = EASIER[name].find((a) => !names.has(a));
      if (alt) {
        swaps.push(`${lower(alt)} instead of ${lower(name)}`);
        names.add(alt);
        n = alt;
      }
    }
    let s = sets;
    let r = reps;
    // For strength, only the heavy lifts (written at six reps or fewer) move; back-up work keeps its reps.
    const heavy = aim !== "strength" || exp === "beginner" || reps <= 6;
    if (MAIN_LIFTS.has(n) && heavy) {
      const [min, max] = MAIN_REPS[aim][exp];
      r = Math.min(max, Math.max(min, reps));
      // More sets on the main lifts for trained people building muscle; beginners stay at three.
      if (aim === "muscle" && exp !== "beginner") s = Math.max(s, 4);
    } else if (aim !== "strength") {
      r = Math.max(r, 10);
    }
    if (exp === "beginner") s = Math.min(s, 3);
    return [n, s, r];
  });

  const tailoredSets = out.some((r, i) => r[1] !== rows[i][1]);
  // After a long or hard run or ride, one set fewer on leg exercises.
  const legsCut = legs ? out.filter(([n, sets]) => isLegExercise(n) && sets > 2).length : 0;
  if (legsCut) out.forEach((r, i) => { if (isLegExercise(r[0]) && r[1] > 2) out[i] = [r[0], r[1] - 1, r[2]]; });
  const legNote = legsCut ? `One set fewer on leg exercises after ${legs}.` : "";

  const repsChanged = out.some((r, i) => r[2] !== rows[i][2]);
  if (!swaps.length && !repsChanged && !tailoredSets) return { rows: out, note: legNote };
  const [min, max] = MAIN_REPS[aim][exp];
  const parts = [
    swaps.length ? `${swaps.join(", ")} while you learn the barbell lifts` : "",
    repsChanged ? `${min === max ? min : `${min} to ${max}`} reps on the main lifts` : "",
    tailoredSets && aim === "muscle" && exp !== "beginner" ? "four sets on the main lifts" : "",
  ].filter(Boolean);
  return { rows: out, note: [parts.length ? `Set for ${exp} level, ${GOAL_WORDS[aim]}: ${parts.join("; ")}.` : "", legNote].filter(Boolean).join(" ") };
}

function legsOnly(rows: Row[], legs: string | null): Tailored {
  if (!legs || !rows.some(([n, sets]) => isLegExercise(n) && sets > 2)) return { rows, note: "" };
  return { rows: rows.map(([n, s, r]): Row => [n, isLegExercise(n) && s > 2 ? s - 1 : s, r]), note: `One set fewer on leg exercises after ${legs}.` };
}
