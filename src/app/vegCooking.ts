import type { Nutrients } from "./types";

/*
 * Cooked vegetables: how they were cooked changes the calories far more than the
 * vegetable does. A knob of butter on a portion of cabbage triples it. Amounts per
 * 100 g of vegetable are the app's estimates, for review by a dietitian.
 */

export type VegCook = "plain" | "butter" | "oil" | "bacon";

interface Add {
  label: string;
  hint: string;
  suffix: string;
  /** Added per 100 g of vegetable. */
  add: Required<Nutrients>;
}

export const VEG_COOK: Record<VegCook, Add> = {
  plain: { label: "Steamed or boiled", hint: "nothing added", suffix: "", add: { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, satFat: 0, sugars: 0, salt: 0 } },
  // About a 5 g knob of butter on an 80 g portion.
  butter: { label: "With butter", hint: "a knob on top", suffix: ", with butter", add: { kcal: 46, protein: 0, carbs: 0, fat: 5.1, fibre: 0, satFat: 3.3, sugars: 0, salt: 0.11 } },
  // About a teaspoon of oil for an 80 g portion, roasted, sautéed or stir-fried.
  oil: { label: "Roasted or fried in oil", hint: "about a teaspoon", suffix: ", roasted or fried in oil", add: { kcal: 56, protein: 0, carbs: 0, fat: 6.2, fibre: 0, satFat: 0.9, sugars: 0, salt: 0 } },
  // About 10 g of fried bacon or pancetta with an 80 g portion, cooked in its own fat.
  bacon: { label: "With bacon", hint: "or pancetta", suffix: ", with bacon", add: { kcal: 42, protein: 3.1, carbs: 0, fat: 3.2, fibre: 0, satFat: 1.1, sugars: 0, salt: 0.45 } },
};

const COOKED_VEG = /^(cabbage|red cabbage|savoy|spring greens|greens|kale|cavolo nero|brussels sprouts?|sprouts|broccoli|tenderstem|cauliflower|carrots?|green beans|runner beans|fine beans|peas|garden peas|petits pois|mangetout|sugar snaps?|spinach|leeks?|courgettes?|parsnips?|swede|asparagus|pak choi|chard|celeriac|butternut squash|squash|mushrooms|onions?|mixed vegetables|aubergine|sweetcorn|corn on the cob|sweet potato)\b/i;
const NOT = /\braw\b|tinned|canned|soup|salad|juice|crisps|pickled|with |stuffed|cheese|creamed|mushy/i;
const BACON_OK = /cabbage|savoy|greens|kale|sprouts|peas|green beans|runner beans|fine beans|leeks?/i;

/** The cooking choices for a vegetable, or null if it isn't a cooked vegetable. */
export function vegCookingFor(name: string, fat: number): VegCook[] | null {
  if (!COOKED_VEG.test(name) || NOT.test(name) || fat > 3) return null;
  return BACON_OK.test(name) ? ["plain", "butter", "oil", "bacon"] : ["plain", "butter", "oil"];
}

/** Nutrients per `per` of vegetable, cooked this way. */
export function cooked(plain: Nutrients, per: number, how: VegCook): Nutrients {
  const a = VEG_COOK[how].add;
  const f = per / 100;
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    kcal: Math.round(plain.kcal + a.kcal * f),
    protein: r1(plain.protein + a.protein * f),
    carbs: r1(plain.carbs + a.carbs * f),
    fat: r1(plain.fat + a.fat * f),
    fibre: plain.fibre,
    satFat: r1((plain.satFat ?? 0) + a.satFat * f),
    sugars: r1((plain.sugars ?? 0) + a.sugars * f),
    salt: Math.round(((plain.salt ?? 0) + a.salt * f) * 100) / 100,
  };
}

const KEY = "daily15:veg-cook-by-food";
/** Greens are rarely served plain: they start on butter until the person says otherwise. */
const USUALLY_BUTTERED = /cabbage|savoy|greens|kale|cavolo|sprouts|leeks?|spinach|chard/i;

const base = (name: string) => name.replace(/, (with butter|roasted or fried in oil|with bacon)$/, "");

/** How this vegetable was cooked last time, else how it's usually served. */
export function lastVegCook(name: string): VegCook {
  try {
    const v = (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, VegCook>)[base(name)];
    if (v && v in VEG_COOK) return v;
  } catch {
    /* storage unavailable */
  }
  return USUALLY_BUTTERED.test(name) ? "butter" : "plain";
}

export function rememberVegCook(name: string, v: VegCook) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, VegCook>;
    localStorage.setItem(KEY, JSON.stringify({ ...all, [base(name)]: v }));
  } catch {
    /* storage unavailable */
  }
}
