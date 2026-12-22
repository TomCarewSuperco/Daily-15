import { WORKOUT_CATEGORIES } from "./data";
import { EQUIPMENT_LABELS, EXERCISES, PREBUILT, type LibraryExercise, type PrebuiltWorkout } from "./exercises";
import type { WorkoutTemplate } from "./types";

/*
 * Search for the Log a workout sheet: the user's saved workouts, the ready-made sessions, kinds of
 * activity (a run, a swim) and single exercises. Every word typed must match somewhere: the name,
 * the equipment, the kind of workout, the exercises in it or the muscles they work. Common
 * shorthand ('abs', 'kb', 'bike') is widened to the words the app uses.
 */

const SYNONYMS: Record<string, string[]> = {
  abs: ["core", "abs"],
  core: ["core", "abs"],
  arm: ["bicep", "tricep", "arm"],
  biceps: ["bicep"],
  triceps: ["tricep"],
  leg: ["leg", "lower", "squat", "quad", "hamstring", "glute"],
  bum: ["glute"],
  butt: ["glute"],
  chest: ["chest", "bench", "push"],
  back: ["back", "row", "pull", "deadlift"],
  shoulder: ["shoulder", "press", "raise"],
  kb: ["kettlebell"],
  db: ["dumbbell"],
  bodyweight: ["no equipment", "bodyweight", "home"],
  home: ["home", "no equipment"],
  gym: ["gym", "barbell", "machine"],
  weights: ["weight", "dumbbell", "barbell", "kettlebell"],
  lifting: ["weight", "barbell", "deadlift", "squat", "press"],
  strength: ["weight", "strength"],
  cardio: ["cardio", "hiit", "running", "cycling", "rowing", "cross-trainer", "stair"],
  run: ["running"],
  jog: ["running"],
  parkrun: ["running"],
  bike: ["cycling"],
  ride: ["cycling"],
  spin: ["cycling"],
  swim: ["swimming"],
  walk: ["walking"],
  hike: ["walking"],
  row: ["rowing", "row"],
  stairs: ["stair"],
  stepper: ["stair"],
  elliptical: ["cross-trainer"],
  crosstrainer: ["cross-trainer"],
  circuit: ["circuit", "hiit"],
  class: ["hiit", "circuit", "yoga", "pilates", "spin", "boxing"],
};

const stem = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** Each word typed, widened to the forms the app uses. */
function terms(query: string): string[][] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const s = stem(w);
      // First two: the word as typed and its singular. Then the widened forms.
      return [w, s, ...(SYNONYMS[w] ?? SYNONYMS[s] ?? [])];
    });
}

/** Score a text against the terms: null if any word is missing; higher for matches in the name. */
function score(ts: string[][], name: string, rest: string): number | null {
  const n = name.toLowerCase();
  const all = `${n} ${rest.toLowerCase()}`;
  let total = 0;
  const words = n.split(/[\s,-]+/);
  for (const alts of ts) {
    // The word as typed beats a widened form.
    if (alts.slice(0, 2).some((a) => words.some((w) => w.startsWith(a)))) total += 4;
    else if (alts.some((a) => words.some((w) => w.startsWith(a)))) total += 3;
    else if (alts.some((a) => n.includes(a))) total += 2;
    else if (alts.some((a) => all.includes(a))) total += 1;
    else return null;
  }
  return total;
}

export interface WorkoutSearchResults {
  mine: WorkoutTemplate[];
  ready: PrebuiltWorkout[];
  activities: string[];
  exercises: LibraryExercise[];
}

const ranked = <T>(items: T[], scoreOf: (x: T) => number | null, limit: number): T[] =>
  items
    .map((x) => ({ x, s: scoreOf(x) }))
    .filter((r): r is { x: T; s: number } => r.s !== null)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((r) => r.x);

export function searchWorkouts(query: string, templates: WorkoutTemplate[]): WorkoutSearchResults {
  const ts = terms(query);
  if (!ts.length) return { mine: [], ready: [], activities: [], exercises: [] };
  const muscles = (name: string) => EXERCISES.find((e) => e.name === name)?.muscles ?? "";
  return {
    mine: ranked(templates, (t) => score(ts, t.name, `${t.category} ${t.exercises.map((e) => `${e.name} ${muscles(e.name)}`).join(" ")}`), 10),
    ready: ranked(PREBUILT, (w) => score(ts, w.name, `${EQUIPMENT_LABELS[w.equipment]} ${w.category} ${w.description} ${w.exercises.map(([e]) => `${e} ${muscles(e)}`).join(" ")}`), 10),
    activities: ranked([...WORKOUT_CATEGORIES], (c) => score(ts, c, ""), 3),
    exercises: ranked(EXERCISES, (e) => score(ts, e.name, `${EQUIPMENT_LABELS[e.equipment]} ${e.muscles}`), 5),
  };
}
