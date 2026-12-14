import { addDays, ALCOHOL_UNITS_PER_WEEK, alcoholUnits, coverage, fiveADayOn, foodsOn, isActiveDay, isRestDay, lastNDays, limitsFor, sumNutrients, todayKey } from "./calc";
import { activeCommitments } from "./commitments";
import { bestLifts } from "./review";
import type { AppState, FocusGoal, FoodEntry } from "./types";

/*
 * Yesterday in brief, on Home each day: up to two things that went well and one
 * small thing for today. Never a verdict on weight, which moves too much day to
 * day to mean anything. Wording for review by a dietitian and personal trainer.
 */

export interface Brief {
  wins: string[];
  today: string | null;
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-GB");

/** The food that gave the most of a nutrient: 'Cheddar (9 g)'. */
function biggest(foods: FoodEntry[], key: "satFat" | "sugars" | "salt"): string {
  const top = [...foods].sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0))[0];
  const g = top?.[key] ?? 0;
  return g > 0 ? ` Most came from ${top.name.toLowerCase()} (${g < 10 ? Math.round(g * 10) / 10 : Math.round(g)} g).` : "";
}

function activeRun(state: AppState, end: string): number {
  let n = 0;
  for (let d = end; n < 365 && (isActiveDay(state, d) || isRestDay(state, d)); d = addDays(d, -1)) if (isActiveDay(state, d)) n++;
  return n;
}

export function yesterdayBrief(state: AppState, today = todayKey()): Brief | null {
  const p = state.profile;
  if (!p) return null;
  const t = p.targets;
  const y = addDays(today, -1);
  const foods = foodsOn(state, y).filter((f) => !f.rough);
  const active = isActiveDay(state, y);
  const steps = state.activity[y]?.steps ?? 0;
  if (!foods.length && !active && !steps) return null;

  const wins: [number, string][] = [];
  const n = sumNutrients(foods);
  const focus = new Set<FocusGoal>(p.focus ?? []);
  const limits = limitsFor(p);
  // A nutrient is judged only when most of the day's calories have a figure for it.
  const known = (k: "satFat" | "sugars" | "salt") => foods.length > 0 && coverage(foods, k) >= 0.8 && typeof n[k] === "number";
  const plants = focus.has("fibre") || focus.has("fruit-veg");
  const prior = lastNDays(14, addDays(y, -1));

  // A heavier lift than ever before.
  for (const [name, xs] of bestLifts(state)) {
    const todayBest = xs.filter((x) => x.date === y).reduce((m, x) => Math.max(m, x.kg), 0);
    const before = xs.filter((x) => x.date < y).reduce((m, x) => Math.max(m, x.kg), 0);
    if (todayBest > 0 && before > 0 && todayBest > before) {
      wins.push([90, `New best: ${name} at ${todayBest} kg.`]);
      break;
    }
  }
  const run = activeRun(state, y);
  if (run >= 3) wins.push([80, `${run} active days in a row.`]);
  else if (active) wins.push([60, state.routineLogs[y]?.finished ? "Did your 15." : "Workout done."]);

  if (foods.length) {
    const priorProtein = prior.map((d) => sumNutrients(foodsOn(state, d)).protein).filter((x) => x > 0);
    if (n.protein >= t.proteinG * 0.95) {
      const best = priorProtein.length >= 5 && n.protein > Math.max(...priorProtein);
      wins.push([best ? 75 : 70, best ? `Best protein day in two weeks: ${fmt(n.protein)} g.` : `Protein target hit: ${fmt(n.protein)} g.`]);
    }
    if (fiveADayOn(state, y) >= 5) wins.push([plants ? 72 : 62, "Five or more fruit and veg portions."]);
    // Focus areas: a day inside the limit or on target is worth saying.
    if (plants && n.fibre >= t.fibreG * 0.9) wins.push([74, `Fibre target hit: ${fmt(n.fibre)} g.`]);
    if (focus.has("cholesterol") && known("satFat") && n.satFat! <= limits.satFatG) wins.push([73, `Saturated fat ${fmt(n.satFat!)} g, within your ${limits.satFatG} g limit.`]);
    if (focus.has("sugar") && known("sugars") && n.sugars! <= limits.sugarsG) wins.push([71, `Sugars ${fmt(n.sugars!)} g, within your ${limits.sugarsG} g limit.`]);
    if (focus.has("salt") && known("salt") && n.salt! <= limits.saltG) wins.push([71, `Salt ${Math.round(n.salt! * 10) / 10} g, within ${limits.saltG} g.`]);
    if ((state.foodDiaryDone ?? []).includes(y)) wins.push([50, "Every meal logged."]);
  }
  if (steps >= t.steps) {
    const priorSteps = prior.map((d) => state.activity[d]?.steps ?? 0).filter((x) => x > 0);
    const best = priorSteps.length >= 5 && steps > Math.max(...priorSteps);
    wins.push([best ? 68 : 65, best ? `Most steps in two weeks: ${fmt(steps)}.` : `${fmt(steps)} steps, over your target.`]);
  }
  const unitsY = alcoholUnits(state, [y]);
  if (unitsY === 0 && (focus.has("alcohol") || alcoholUnits(state, [addDays(y, -1)]) > 0) && foods.length) wins.push([focus.has("alcohol") ? 70 : 55, "A drink-free day."]);
  if ((state.water[y] ?? 0) >= t.waterMl) wins.push([40, "Water target met."]);
  if (!wins.length && foods.length) wins.push([10, "Food logged. That's the habit that makes the rest work."]);

  // One small thing for today.
  let todayText: string | null = null;
  const commitment = activeCommitments(state, today).find((c) => !c.ticks.includes(y));
  if (commitment) todayText = `${commitment.text}.`;
  else if (unitsY >= 6) todayText = "Plenty of water and a protein breakfast help after a night out.";
  else if ((todayText = focusNudge())) { /* chosen */ }
  else if (foods.length && n.protein < t.proteinG * 0.8) todayText = "Protein at breakfast: eggs, Greek yoghurt or cottage cheese add 15 to 25 g.";
  else if (steps > 0 && steps < t.steps * 0.7) todayText = "A 15-minute walk adds about 1,500 steps.";
  else if (foods.length && fiveADayOn(state, y) < 3) todayText = "Add a fruit or vegetable to two of today's meals.";
  else if (!active && !isRestDay(state, y)) todayText = "Your 15 minutes. Light mode counts.";

  // The focus area furthest off yesterday, as one concrete change for today.
  function focusNudge(): string | null {
    const options: [over: number, text: string][] = [];
    if (focus.has("cholesterol") && known("satFat") && n.satFat! > limits.satFatG)
      options.push([n.satFat! / limits.satFatG, `Saturated fat was ${fmt(n.satFat!)} g yesterday, over your ${limits.satFatG} g limit.${biggest(foods, "satFat")} Today, swap one fatty meat, cheese or butter for a leaner choice.`]);
    if (focus.has("sugar") && known("sugars") && n.sugars! > limits.sugarsG)
      options.push([n.sugars! / limits.sugarsG, `Sugars were ${fmt(n.sugars!)} g yesterday, over ${limits.sugarsG} g.${biggest(foods, "sugars")} One swap today makes the difference.`]);
    if (focus.has("salt") && known("salt") && n.salt! > limits.saltG)
      options.push([n.salt! / limits.saltG, `Salt was ${Math.round(n.salt! * 10) / 10} g yesterday, over ${limits.saltG} g.${biggest(foods, "salt")} Check labels for salt today.`]);
    if (plants && foods.length && n.fibre < t.fibreG * 0.7)
      options.push([t.fibreG / Math.max(1, n.fibre), `Fibre was ${fmt(n.fibre)} g yesterday, against ${t.fibreG} g. Porridge, a portion of beans or lentils, or a pear each add 4 to 7 g.`]);
    const week = alcoholUnits(state, lastNDays(7, y));
    if (focus.has("alcohol") && unitsY > 0 && week > ALCOHOL_UNITS_PER_WEEK)
      options.push([week / ALCOHOL_UNITS_PER_WEEK, `${fmt(week)} units in the last seven days, over ${ALCOHOL_UNITS_PER_WEEK}. Make today drink-free.`]);
    if (focus.has("protein") && foods.length && n.protein < t.proteinG * 0.9)
      options.push([t.proteinG / Math.max(1, n.protein), `Protein was ${fmt(n.protein)} g yesterday, against ${t.proteinG} g. Add some to breakfast: eggs, Greek yoghurt or cottage cheese give 15 to 25 g.`]);
    return options.sort((a, b) => b[0] - a[0])[0]?.[1] ?? null;
  }

  return { wins: wins.sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, w]) => w), today: todayText };
}
