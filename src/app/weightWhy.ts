import { addDays, foodsOn, formatDay, smoothedWeight, sortedWeights, sumNutrients, todayKey, trendDetail, type WaterDays } from "./calc";
import { energyBalance, isFullDay, KCAL_PER_KG } from "./energy";
import { formatWeightAmount, type WeightUnit } from "./units";
import type { AppState, FoodEntry } from "./types";

/*
 * Why the scale moved this week, from everything the app knows: what was eaten against what this
 * person burns, and short-term causes that pass (a jump in carbohydrate, bigger and saltier meals,
 * alcohol, a hard session). Estimates throughout. Evidence behind the figures and wording:
 *
 * - 7,700 kcal a kilo (Wishnofsky's 3,500 kcal a pound) holds roughly for fat over the long run in
 *   people with plenty of body fat. Early or short-term change has less energy per kilo because it
 *   includes water: about 4,900 kcal a kilo at four weeks in CALERIE (PMC3810417), and Hall,
 *   IJO 2008 (doi:10.1038/sj.ijo.0803720). So the food figure is read as fat, and a rise is
 *   called water only when food explains under half of it.
 * - Glycogen is stored with at least 3 g of water a gram (Fernández-Elías et al., Eur J Appl Physiol
 *   2015, PMID 25911631).
 * - Salt: controlled ward studies found sodium stored without a rise in body water or weight
 *   (PMID 10751219, PMID 19173770, jci.org/articles/view/88530). A possible reason only.
 * - Alcohol: diuresis while drinking, then water retention overnight with raised vasopressin
 *   (PMID 7573805). No study found that measured morning weight, so a possible reason only.
 * - Muscle swelling peaks two to five days after unaccustomed eccentric work.
 * - Weight rises over weekends and falls on weekdays, about 0.35% of body weight a week, and the
 *   authors call it normal (PMID 24504358, PMC7192384).
 */

export type WeekVerdict = "water-up" | "food-up" | "water-down" | "food-down" | "steady" | "unknown";

export interface WeekExplained {
  verdict: WeekVerdict;
  /** The scale: latest weigh-in against the smoothed trend a week earlier. */
  scaleKg: number;
  /** The smoothed trend over the same week. */
  trendKg: number;
  /** What the logged food predicts, from full days scaled to the week. Null with under three full days. */
  foodKg: number | null;
  fullDays: number;
  avgIntake: number | null;
  burn: number;
  /** Things that hold water, from the last three days. */
  water: string[];
  /** The week's biggest extras, largest first. */
  extras: { label: string; kcal: number }[];
  headline: string;
  lines: string[];
}

const MIN_FULL_DAYS = 3;
const NOTICE_KG = 0.4;
const round10 = (n: number) => Math.round(n / 10) * 10;
const fmt = (n: number) => Math.round(n).toLocaleString("en-GB");

/** Restaurant and takeaway meals: tagged when logged from Eating out, or recognised by their portion wording. */
export const isOut = (f: FoodEntry) => !!f.out || /\b(smaller|typical|generous) portion\b|\bof the pizza\b|\bthe whole pizza\b|\bthe pizza\b/.test(f.portion);

function dates(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Weigh-in days that follow something known to hold water for a day or two, from the food log:
 * six or more units of alcohol over the two days before, or on the day before a restaurant or
 * takeaway meal, 8 g or more of salt, or a jump of 700 kcal or 80 g of carbohydrate over that
 * person's usual day. The trend counts a heavy reading on these days mostly as water. Reasons in
 * words, at most two. Possible reasons only: see the evidence notes above.
 */
export function waterDays(state: AppState): WaterDays {
  const out: WaterDays = new Map();
  const logged = (d: string) => foodsOn(state, d).filter((f) => !f.rough);
  const totals = new Map<string, ReturnType<typeof sumNutrients>>();
  const dayN = (d: string) => {
    if (!totals.has(d)) totals.set(d, sumNutrients(logged(d)));
    return totals.get(d)!;
  };
  for (const date of new Set(state.weights.map((w) => w.date))) {
    const eve = addDays(date, -1);
    const reasons: string[] = [];
    // An occasion such as Christmas Day in the three days before: the next few mornings run heavy.
    const feast = [1, 2, 3].map((k) => addDays(date, -k)).find((d) => foodsOn(state, d).some((f) => f.occasion === "christmas"));
    if (feast) reasons.push("Christmas Day");
    const units = [eve, addDays(date, -2)].reduce((s, d) => s + logged(d).reduce((t, f) => t + (f.alcoholUnits ?? 0), 0), 0);
    if (units >= 6) reasons.push(`${Math.round(units)} units of alcohol`);
    const eveFoods = logged(eve);
    if (eveFoods.some(isOut)) reasons.push("a restaurant or takeaway meal");
    if (eveFoods.length) {
      const n = dayN(eve);
      if ((n.salt ?? 0) >= 8) reasons.push(`${Math.round(n.salt ?? 0)} g of salt`);
      const usualDays = dates(addDays(date, -16), addDays(date, -3)).filter((d) => logged(d).length >= 3);
      if (usualDays.length >= 4) {
        const kcal = median(usualDays.map((d) => dayN(d).kcal));
        const carbs = median(usualDays.map((d) => dayN(d).carbs));
        if (n.kcal >= kcal + 700) reasons.push(`a big day (${fmt(n.kcal)} kcal, against your usual ${fmt(kcal)})`);
        else if (n.carbs >= carbs + 80) reasons.push(`${fmt(n.carbs - carbs)} g more carbohydrate than usual`);
      }
    }
    const parts = reasons.length ? [`after ${reasons.slice(0, 2).join(" and ")}`] : [];
    const late = lateWeighIn(state, date);
    if (late) {
      const usual = usualTime(state, date);
      parts.push(`weighed at ${late}, later than ${usual ? `your usual ${usual}` : "first thing"}`);
    }
    if (parts.length) out.set(date, parts.join(", and "));
  }
  return out;
}

/*
 * Time of day. Weight is lowest first thing, after the toilet and before food or drink, and goes
 * up through the day with what is eaten and drunk. A weigh-in from 11:00 onwards, when the usual
 * one is in the morning (or there is no usual yet), is treated like a heavy morning after a big
 * day: the trend counts most of any rise as short-term.
 */
const LATE = "11:00";

/** The median time of the other timed weigh-ins, or null with fewer than three. */
export function usualTime(state: AppState, except?: string): string | null {
  const times = state.weights.filter((w) => w.time && w.date !== except).map((w) => w.time!).sort();
  return times.length >= 3 ? times[Math.floor(times.length / 2)] : null;
}

/** The time of a weigh-in on this day if it was later than usual, or null. */
export function lateWeighIn(state: AppState, date: string): string | null {
  const t = state.weights.find((w) => w.date === date)?.time;
  if (!t || t < LATE) return null;
  const usual = usualTime(state, date);
  return !usual || usual < LATE ? t : null;
}

export function explainWeek(state: AppState, today = todayKey(), unit: WeightUnit = "kg"): WeekExplained | null {
  const p = state.profile;
  if (!p || p.lifeStage) return null;
  const weights = sortedWeights(state.weights);
  const latest = weights[weights.length - 1];
  // Only about a recent weigh-in, against a trend that existed a week earlier.
  if (!latest || latest.date < addDays(today, -3)) return null;
  const wet = waterDays(state);
  const then = smoothedWeight(state.weights, addDays(latest.date, -7), wet);
  const now = smoothedWeight(state.weights, latest.date, wet);
  if (then === null || now === null) return null;
  const scaleKg = Math.round((latest.kg - then) * 10) / 10;
  const trendKg = Math.round((now - then) * 10) / 10;

  // Food: the seven days up to the day before the weigh-in, which is what that morning reflects.
  const week = dates(addDays(latest.date, -7), addDays(latest.date, -1));
  const energy = energyBalance(state, today);
  const burn = energy?.used ?? 0;
  const full = week.filter((d) => isFullDay(state, d));
  const intakes = full.map((d) => sumNutrients(foodsOn(state, d)).kcal);
  const avgIntake = intakes.length ? intakes.reduce((a, b) => a + b, 0) / intakes.length : null;
  const foodKg = avgIntake !== null && full.length >= MIN_FULL_DAYS && burn ? Math.round((((avgIntake - burn) * 7) / KCAL_PER_KG) * 10) / 10 : null;

  // The week's extras: alcohol, eating out and snacks.
  const weekFoods = state.foods.filter((f) => week.includes(f.date) && !f.rough);
  const drinks = weekFoods.filter((f) => (f.alcoholUnits ?? 0) > 0);
  const units = drinks.reduce((s, f) => s + (f.alcoholUnits ?? 0), 0);
  const out = weekFoods.filter(isOut);
  const snacks = weekFoods.filter((f) => f.meal === "snacks" && !(f.alcoholUnits ?? 0));
  const extras = [
    drinks.length ? { label: `alcohol, ${Math.round(units)} ${Math.round(units) === 1 ? "unit" : "units"}`, kcal: round10(drinks.reduce((s, f) => s + f.kcal, 0)) } : null,
    out.length ? { label: `${out.length === 1 ? "a restaurant or takeaway meal" : `${out.length} restaurant or takeaway meals`}`, kcal: round10(out.reduce((s, f) => s + f.kcal, 0)) } : null,
    snacks.length ? { label: "snacks", kcal: round10(snacks.reduce((s, f) => s + f.kcal, 0)) } : null,
  ].filter((x): x is { label: string; kcal: number } => !!x && x.kcal >= 300).sort((a, b) => b.kcal - a.kcal);

  // Water: the three days before the weigh-in, against the two weeks before that.
  const recent = dates(addDays(latest.date, -3), addDays(latest.date, -1));
  const before = dates(addDays(latest.date, -17), addDays(latest.date, -4)).filter((d) => foodsOn(state, d).some((f) => !f.rough));
  const dayTotals = (ds: string[]) => ds.map((d) => sumNutrients(foodsOn(state, d).filter((f) => !f.rough))).filter((n) => n.kcal > 0);
  const recentN = dayTotals(recent);
  const beforeN = dayTotals(before);
  const water: string[] = [];
  if (recentN.length) {
    const salt = recentN.reduce((s, n) => s + (n.salt ?? 0), 0) / recentN.length;
    const saltBefore = beforeN.length ? beforeN.reduce((s, n) => s + (n.salt ?? 0), 0) / beforeN.length : 0;
    if (salt >= 7 || (saltBefore > 0 && salt >= saltBefore * 1.4 && salt >= 5)) water.push(`about ${Math.round(salt)} g of salt a day${saltBefore ? `, against your usual ${Math.round(saltBefore)} g` : ""}`);
    const carbs = recentN.reduce((s, n) => s + n.carbs, 0) / recentN.length;
    const carbsBefore = beforeN.length >= 4 ? beforeN.reduce((s, n) => s + n.carbs, 0) / beforeN.length : null;
    if (carbsBefore !== null && carbs >= carbsBefore + 60 && carbs >= carbsBefore * 1.3) water.push(`${fmt(carbs - carbsBefore)} g more carbohydrate a day than usual (each gram is stored with about 3 g of water)`);
  }
  const recentUnits = state.foods.filter((f) => recent.includes(f.date)).reduce((s, f) => s + (f.alcoholUnits ?? 0), 0);
  if (recentUnits >= 6) water.push(`${Math.round(recentUnits)} units of alcohol`);
  const recentOut = state.foods.filter((f) => recent.includes(f.date) && isOut(f)).length;
  if (recentOut >= 2) water.push(`${recentOut} restaurant or takeaway meals, usually bigger and saltier than home cooking`);
  const hard = state.workouts.filter((w) => recent.includes(w.date) && (w.intensity === "intense" || /weight training|circuit|hiit/i.test(w.category)));
  const quietBefore = !state.workouts.some((w) => w.date >= addDays(latest.date, -10) && w.date < recent[0] && (w.intensity === "intense" || /weight training|circuit|hiit/i.test(w.category)));
  if (hard.length && quietBefore) water.push("a hard session after a quiet spell: worked muscles can swell for two to five days");

  const amt = (kg: number) => formatWeightAmount(kg, unit);
  const lines: string[] = [];
  let verdict: WeekVerdict;
  let headline: string;
  const burnNote = energy?.measured && energy.status === "ready" ? "what you burn" : "what you're likely to burn";
  const vsBurn = (avg: number) => {
    const d = Math.round((avg - burn) / 10) * 10;
    return Math.abs(d) < 100 ? `about level with ${burnNote}` : `about ${fmt(Math.abs(d))} ${d > 0 ? "over" : "under"} ${burnNote}`;
  };

  if (Math.abs(scaleKg) < NOTICE_KG) {
    verdict = foodKg === null ? "unknown" : "steady";
    headline = `About level this week${scaleKg ? ` (${scaleKg > 0 ? "+" : "−"}${amt(scaleKg)})` : ""}.`;
    if (avgIntake !== null && foodKg !== null) lines.push(`You averaged ${fmt(avgIntake)} kcal a day on ${full.length} fully logged days, ${vsBurn(avgIntake)}.`);
  } else if (scaleKg > 0) {
    if (foodKg === null) {
      verdict = "unknown";
      headline = `Up ${amt(scaleKg)} on the scale this week.`;
      lines.push(`Only ${full.length} fully logged ${full.length === 1 ? "day" : "days"} this week, so the food can't say how much is real. Fat can't go on faster than about ${fmt(KCAL_PER_KG)} kcal a kilo over what you burn.`);
    } else if (foodKg < scaleKg * 0.5) {
      verdict = "water-up";
      headline = `Up ${amt(scaleKg)} on the scale, but your food accounts for ${foodKg <= 0.05 ? "none of it" : `about ${amt(foodKg)} of fat`}.`;
      lines.push(`You averaged ${fmt(avgIntake!)} kcal a day, ${vsBurn(avgIntake!)}. The rest is most likely water and food still being digested. Short-term jumps like this usually fade over the following days of normal eating, as weekend gains do.`);
    } else {
      verdict = "food-up";
      headline = `Up ${amt(scaleKg)}, and your food log agrees.`;
      lines.push(`You averaged ${fmt(avgIntake!)} kcal a day, ${vsBurn(avgIntake!)}: enough for about ${amt(foodKg)} of fat in a week.`);
    }
  } else if (foodKg !== null && scaleKg < foodKg - 0.5) {
    verdict = "water-down";
    headline = `Down ${amt(scaleKg)}, more than your food accounts for (about ${foodKg < 0 ? amt(foodKg) : "nothing"}).`;
    lines.push("Some of the drop is likely water, so don't be surprised if a little comes back. The trend line is the one to watch.");
  } else {
    verdict = foodKg === null ? "unknown" : "food-down";
    headline = `Down ${amt(scaleKg)} this week.`;
    if (avgIntake !== null && foodKg !== null) lines.push(`In line with your food: ${fmt(avgIntake)} kcal a day, ${vsBurn(avgIntake)}.`);
  }

  if (foodKg === null && scaleKg <= 0) lines.push(`Log three or more full days a week, or mark them complete on Nutrition, and this will show how much of the change is fat and how much is water.`);
  if (water.length && verdict !== "food-down" && verdict !== "water-down" && scaleKg > 0) lines.push(`Possible reasons from the last three days: ${water.join("; ")}.`);
  // Heavy mornings this week the trend has counted mostly as water.
  const damped = (trendDetail(state.weights, latest.date, wet)?.damped ?? []).filter((d) => d >= addDays(latest.date, -7));
  for (const d of damped) {
    const kg = weights.filter((w) => w.date === d).reduce((s, w, _, a) => s + w.kg / a.length, 0);
    lines.push(`${formatDay(d, { weekday: "long" })}'s ${amt(kg)} was ${wet.get(d)}, so the trend counts most of it as short-term. If the weight stays up, the trend will follow.`);
  }
  // Christmas Day this week, put in proportion. 7,700 kcal a kilo is a long-run figure for fat (see
  // above); over one day it overstates fat gain, so it is used here only as a ceiling.
  const xmas = week.find((d) => foodsOn(state, d).some((f) => f.occasion === "christmas"));
  if (xmas && burn) {
    const ate = sumNutrients(foodsOn(state, xmas)).kcal;
    const over = ate - burn;
    if (over > 0) {
      const kgFat = Math.max(0.1, Math.round((over / KCAL_PER_KG) * 10) / 10);
      lines.push(`Christmas Day came to about ${fmt(ate)} kcal, ${fmt(over)} over what you burn. Even if all of that were stored it would be at most ${kgFat.toFixed(1)} kg of fat. The rest of any rise is water, salt and food still in you, and should go within a few days.`);
    }
  }
  if (Math.abs(scaleKg - trendKg) >= 0.5) lines.push(`The trend line, which evens out daily swings, moved ${trendKg > 0 ? "up" : trendKg < 0 ? "down" : "by"} ${trendKg ? amt(trendKg) : "nothing"}.`);

  // What would help most with the goal, from this week's food.
  const losing = p.targetWeightKg < now - 0.3;
  if (losing && avgIntake !== null && foodKg !== null && burn) {
    const surplus = avgIntake - burn;
    const top = extras[0];
    if (surplus > -250 && top) {
      const perDay = round10(top.kcal / 7);
      lines.push(`Biggest extras this week: ${extras.slice(0, 2).map((e) => `${e.label}, about ${fmt(e.kcal)} kcal`).join("; ")}. Halving the first saves about ${fmt(perDay / 2)} kcal a day.`);
    }
  }
  return { verdict, scaleKg, trendKg, foodKg, fullDays: full.length, avgIntake: avgIntake === null ? null : Math.round(avgIntake), burn, water, extras, headline, lines };
}
