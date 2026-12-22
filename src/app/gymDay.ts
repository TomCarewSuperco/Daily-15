import { PREBUILT } from "./exercises";
import { tailorSession } from "./tailor";
import type { AppState, ExerciseEntry, Intensity } from "./types";

/*
 * A gym day in place of the daily 15: pick a session from My workouts or the
 * ready-made gym sessions, and the gym player runs its warm-up then the sets.
 * The suggestion follows on from the last gym session: A then B, push then pull
 * then legs, upper then lower.
 */

export interface GymChoice {
  id: string;
  name: string;
  mine: boolean;
  category: string;
  intensity: Intensity;
  exercises: ExerciseEntry[];
  /** For the time estimate: [name, sets, reps]. */
  rows: [string, number, number][];
  description?: string;
  /** How a ready-made session was set to this person, in words. */
  tailored?: string;
}

/** Ready-made sessions that follow on from each other. */
const NEXT: Record<string, string> = {
  "gym-a": "gym-b",
  "gym-b": "gym-a",
  "gym-push": "gym-pull",
  "gym-pull": "gym-legs",
  "gym-legs": "gym-push",
  "db-upper": "db-lower",
  "db-lower": "db-upper",
};

/** The sessions on offer: yours first, then the ready-made ones that use kit. */
export function gymChoices(state: Pick<AppState, "templates"> & Partial<Pick<AppState, "profile" | "workouts">>): GymChoice[] {
  // Only saved workouts with exercises in them: a session with nothing to do can't be run.
  const mine: GymChoice[] = state.templates.filter((t) => t.exercises?.some((e) => e.sets?.length)).map((t) => ({
    id: t.id,
    name: t.name,
    mine: true,
    category: t.category,
    intensity: t.intensity,
    exercises: t.exercises,
    rows: t.exercises.map((e) => [e.name, e.sets.length, e.sets[0]?.reps ?? 10]),
  }));
  const ready: GymChoice[] = PREBUILT.filter((w) => w.equipment !== "none").map((w) => {
    const t = tailorSession(w.exercises, state.profile, state.workouts ?? []);
    return {
      id: w.id,
      name: w.name,
      mine: false,
      category: w.category,
      intensity: w.intensity,
      description: w.description,
      rows: t.rows,
      exercises: t.rows.map(([name, sets, reps]) => ({ name, sets: Array.from({ length: sets }, () => ({ reps, weightKg: 0 })) })),
      ...(t.note ? { tailored: t.note } : {}),
    };
  });
  return [...mine, ...ready];
}

/** Today's suggested session and why. */
export function suggestGym(state: Pick<AppState, "templates" | "workouts" | "routineSettings">): { id: string; reason: string } {
  const choices = gymChoices(state);
  const byName = new Map(choices.map((c) => [c.name.toLowerCase(), c]));
  const last = [...state.workouts].reverse().sort((a, b) => b.date.localeCompare(a.date)).find((w) => byName.has(w.name.toLowerCase()));
  const lastChoice = last && byName.get(last.name.toLowerCase());
  if (lastChoice && NEXT[lastChoice.id]) {
    const next = choices.find((c) => c.id === NEXT[lastChoice.id])!;
    return { id: next.id, reason: `Last time was ${lastChoice.name}, so ${next.name} is next.` };
  }
  const picked = state.routineSettings?.gym && choices.find((c) => c.id === state.routineSettings!.gym);
  if (picked) return { id: picked.id, reason: "The session you picked last time." };
  if (lastChoice) return { id: lastChoice.id, reason: "Your last gym session." };
  return { id: "machines", reason: "Machines are the easiest way to start in a gym: each one guides the movement." };
}
