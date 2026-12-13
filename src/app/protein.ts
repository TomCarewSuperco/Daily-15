import { foodsOn, sumNutrients } from "./calc";
import { STRENGTH_CATEGORIES } from "./data";
import type { AppState } from "./types";

/*
 * After a strength session, a nudge towards protein if the day is behind. Total protein across the day
 * matters most for building and keeping muscle; a meal with 20 to 40 g within a few hours of training is
 * an easy way to get there. Wording and amounts for review by a dietitian.
 */
export const PROTEIN_IDEAS = "Greek yoghurt (about 15 g in a 150 g pot), two eggs on toast (about 20 g), a chicken breast (about 40 g), a tin of tuna (about 25 g) or a protein shake (about 25 g)";

export function proteinNudge(state: AppState, date: string): { session: string; protein: number; target: number; toGo: number } | null {
  const target = state.profile?.targets.proteinG;
  if (!target) return null;
  const session = state.workouts.find((w) => w.date === date && STRENGTH_CATEGORIES.has(w.category));
  if (!session) return null;
  const protein = Math.round(sumNutrients(foodsOn(state, date)).protein);
  const toGo = target - protein;
  return toGo >= 25 ? { session: session.name, protein, target, toGo } : null;
}
