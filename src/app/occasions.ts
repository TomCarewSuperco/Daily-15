import { foodsOn, maintenanceCalories, uid } from "./calc";
import type { AppState, FoodEntry, Meal } from "./types";

/*
 * Occasions: days with a set menu, logged by ticking what you had. Christmas Day first, then
 * Boxing Day leftovers. Portions and figures are the app's estimates from typical UK home recipes
 * and supermarket labels, to be checked against UK food composition data (CoFID). A plate can be a
 * quarter either way. Alcohol units are volume × ABV ÷ 1,000 at the strength given.
 */

export type OccasionId = "christmas" | "boxing";

export interface OccasionItem {
  id: string;
  name: string;
  /** The portion one count stands for: '4 roast potatoes'. */
  portion: string;
  meal: Meal;
  group: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  satFat: number;
  sugars: number;
  salt: number;
  units?: number;
  /** How many of it a standard day has. */
  standard: number;
  /** Fruit and vegetable portions per count. */
  veg?: number;
}

type R = [id: string, name: string, portion: string, meal: Meal, kcal: number, p: number, c: number, f: number, fib: number, sat: number, sug: number, salt: number, standard: number, extra?: { units?: number; veg?: number }];

const group = (g: string, rows: R[]) => rows.map((r) => ({ g, r }));

const CHRISTMAS: { g: string; r: R }[] = [
  ...group("Breakfast", [
    ["salmon-eggs", "Smoked salmon and scrambled eggs on toast", "1 plate", "breakfast", 520, 35, 30, 28, 2, 10, 3, 3.5, 1],
    ["pastry", "Croissant or pastry", "1", "breakfast", 250, 5, 26, 14, 1.5, 8, 6, 0.5, 0],
    ["bucks-fizz", "Buck's Fizz", "1 glass, 150 ml", "breakfast", 85, 0.3, 8, 0, 0, 0, 7, 0, 1, { units: 0.8 }],
  ]),
  ...group("Starter", [
    ["prawn-cocktail", "Prawn cocktail", "1 starter", "lunch", 330, 12, 6, 28, 1, 3, 5, 1.3, 1],
    ["salmon-starter", "Smoked salmon with brown bread", "1 starter", "lunch", 250, 18, 15, 13, 1.5, 3, 1, 2.2, 0],
    ["soup", "Soup with bread", "1 bowl", "lunch", 250, 7, 32, 10, 4, 4, 6, 1.6, 0],
  ]),
  ...group("The roast", [
    ["turkey", "Roast turkey, light and dark meat", "150 g, about 3 slices", "lunch", 255, 45, 0, 8, 0, 2.5, 0, 0.3, 1],
    ["pigs", "Pigs in blankets", "3", "lunch", 240, 11, 3, 20, 0.3, 7.5, 0.5, 1.6, 1],
    ["stuffing", "Stuffing", "2 balls, 70 g", "lunch", 160, 5, 18, 7, 1.5, 2.5, 1.5, 0.9, 1],
    ["roasties", "Roast potatoes", "4, about 200 g", "lunch", 300, 5.5, 52, 9, 4, 1.5, 1, 0.1, 1],
    ["parsnips", "Roast parsnips", "80 g", "lunch", 110, 1.3, 14, 5, 3.5, 0.6, 7, 0, 1, { veg: 1 }],
    ["sprouts", "Sprouts with butter", "80 g", "lunch", 50, 2.5, 3.5, 2.5, 3, 1.4, 2.5, 0.1, 1, { veg: 1 }],
    ["carrots", "Carrots", "80 g", "lunch", 35, 0.5, 6, 1, 2, 0.5, 5, 0.1, 1, { veg: 1 }],
    ["red-cabbage", "Braised red cabbage", "80 g", "lunch", 60, 1, 12, 0.5, 2, 0.1, 10, 0.2, 0, { veg: 1 }],
    ["gravy", "Gravy", "80 ml", "lunch", 40, 1, 5, 2, 0, 0.8, 0.5, 0.7, 1],
    ["cranberry", "Cranberry sauce", "1 tbsp", "lunch", 30, 0, 7, 0, 0.2, 0, 7, 0, 1],
    ["bread-sauce", "Bread sauce", "2 tbsp", "lunch", 60, 2, 7, 2.5, 0.3, 1.5, 3, 0.3, 0],
  ]),
  ...group("Pudding", [
    ["pudding", "Christmas pudding", "100 g slice", "lunch", 330, 3, 56, 10, 2, 5, 40, 0.4, 1],
    ["brandy-butter", "Brandy butter", "1 heaped tbsp, 25 g", "lunch", 140, 0, 10, 11, 0, 7, 10, 0.1, 1],
    ["cream", "Double cream", "2 tbsp, 30 ml", "lunch", 140, 0.5, 1, 15, 0, 9, 1, 0, 0],
    ["custard", "Custard", "120 ml", "lunch", 120, 3.5, 18, 4, 0, 2.5, 14, 0.1, 0],
    ["trifle", "Trifle", "1 bowl, 150 g", "lunch", 240, 4, 30, 11, 0.5, 6, 22, 0.1, 0],
  ]),
  ...group("Through the day", [
    ["mince-pie", "Mince pie", "1", "snacks", 240, 2.5, 35, 10, 1.3, 4.5, 20, 0.2, 1],
    ["chocolates", "Chocolates from the tin", "4 sweets, 40 g", "snacks", 190, 2, 26, 9, 0.5, 5, 23, 0.1, 2],
    ["nuts", "Nuts", "a handful, 30 g", "snacks", 180, 6, 4, 16, 2, 2, 1.5, 0.3, 1],
    ["crisps", "Crisps", "1 bag, 30 g", "snacks", 160, 2, 15, 10, 1.3, 1, 0.2, 0.4, 0],
    ["cheese", "Cheese board: cheddar, brie, stilton", "60 g", "dinner", 230, 14, 0, 19, 0, 12, 0, 1, 1],
    ["crackers", "Crackers", "4", "dinner", 135, 3, 20, 5, 1, 2, 1, 0.5, 1],
    ["chutney", "Chutney or grapes", "1 tbsp", "dinner", 30, 0, 7, 0, 0.3, 0, 6, 0.2, 1],
    ["cake", "Christmas cake", "1 slice, 70 g", "snacks", 250, 3, 42, 8, 1.5, 3, 32, 0.2, 0],
    ["sandwich-eve", "Turkey sandwich in the evening", "1", "dinner", 450, 30, 40, 18, 3, 4, 3, 2, 0],
  ]),
  ...group("Drinks", [
    ["fizz", "Champagne or prosecco", "1 glass, 125 ml at 12%", "lunch", 90, 0, 2, 0, 0, 0, 1.5, 0, 1, { units: 1.5 }],
    ["wine", "Wine", "1 glass, 175 ml at 13%", "lunch", 160, 0, 4, 0, 0, 0, 1.5, 0, 3, { units: 2.3 }],
    ["beer", "Beer or lager", "1 pint at 4%", "lunch", 210, 2, 17, 0, 0, 0, 0, 0, 0, { units: 2.3 }],
    ["port", "Port", "1 glass, 50 ml at 20%", "dinner", 80, 0, 6, 0, 0, 0, 6, 0, 1, { units: 1 }],
    ["cream-liqueur", "Cream liqueur", "50 ml at 17%", "dinner", 160, 1.5, 10, 6.5, 0, 4, 10, 0.1, 0, { units: 0.9 }],
    ["spirit-mixer", "Spirit and mixer", "a single, 25 ml", "dinner", 120, 0, 15, 0, 0, 0, 15, 0, 0, { units: 1 }],
    ["mulled", "Mulled wine", "1 glass, 150 ml", "dinner", 150, 0, 15, 0, 0, 0, 14, 0, 0, { units: 1.5 }],
  ]),
];

const BOXING: { g: string; r: R }[] = [
  ...group("Leftovers", [
    ["turkey-sandwich", "Turkey sandwich with stuffing", "1", "lunch", 480, 32, 44, 18, 3, 4, 3, 2.2, 1],
    ["cold-cuts", "Cold turkey and ham", "100 g", "lunch", 150, 27, 1, 4, 0, 1.3, 1, 1.5, 0],
    ["bubble-squeak", "Bubble and squeak", "200 g", "breakfast", 260, 4, 30, 14, 4, 2, 3, 0.6, 0, { veg: 1 }],
    ["pickles", "Pickles and chutney", "2 tbsp", "lunch", 45, 0, 10, 0, 0.5, 0, 9, 0.6, 1],
    ["cheese-crackers", "Cheese and crackers", "60 g cheese, 4 crackers", "dinner", 365, 17, 20, 24, 1, 14, 1, 1.5, 1],
    ["pork-pie", "Pork pie", "1 small, 140 g", "lunch", 520, 14, 34, 37, 1.3, 14, 1, 1.4, 0],
    ["boxing-pudding", "Leftover Christmas pudding with cream", "1 slice", "dinner", 470, 3.5, 57, 25, 2, 14, 41, 0.4, 0],
    ["mince-pie-b", "Mince pie", "1", "snacks", 240, 2.5, 35, 10, 1.3, 4.5, 20, 0.2, 1],
    ["chocolates-b", "Chocolates from the tin", "4 sweets, 40 g", "snacks", 190, 2, 26, 9, 0.5, 5, 23, 0.1, 1],
    ["wine-b", "Wine", "1 glass, 175 ml at 13%", "dinner", 160, 0, 4, 0, 0, 0, 1.5, 0, 2, { units: 2.3 }],
    ["beer-b", "Beer or lager", "1 pint at 4%", "dinner", 210, 2, 17, 0, 0, 0, 0, 0, 0, { units: 2.3 }],
  ]),
];

const toItems = (rows: { g: string; r: R }[]): OccasionItem[] =>
  rows.map(({ g, r: [id, name, portion, meal, kcal, protein, carbs, fat, fibre, satFat, sugars, salt, standard, extra] }) => ({ id, name, portion, meal, group: g, kcal, protein, carbs, fat, fibre, satFat, sugars, salt, standard, units: extra?.units, veg: extra?.veg }));

export const OCCASIONS: Record<OccasionId, { title: string; blurb: string; items: OccasionItem[] }> = {
  christmas: { title: "Christmas Day", blurb: "Tick what you had and how many. Or log a standard Christmas Day in one go.", items: toItems(CHRISTMAS) },
  boxing: { title: "Boxing Day leftovers", blurb: "The day after: sandwiches, cold cuts and the rest of the tin.", items: toItems(BOXING) },
};

/** The occasion a date suggests: Christmas Day on 25 December, leftovers on the 26th. */
export function occasionFor(date: string): OccasionId | null {
  const md = date.slice(5);
  return md === "12-25" ? "christmas" : md === "12-26" ? "boxing" : null;
}

export type Counts = Record<string, number>;

export const standardCounts = (id: OccasionId): Counts => Object.fromEntries(OCCASIONS[id].items.filter((i) => i.standard).map((i) => [i.id, i.standard]));

/**
 * Food portions scaled to body size: maintenance against 2,500 kcal, within 0.8 to 1.2. Drinks
 * aren't scaled: a glass is a glass.
 */
export function sizeFactor(state: AppState, weightKg: number | null): number {
  const p = state.profile;
  if (!p) return 1;
  const m = maintenanceCalories(p, weightKg ?? p.startWeightKg);
  return Math.max(0.8, Math.min(1.2, Math.round((m / 2500) * 20) / 20));
}

export function occasionTotals(id: OccasionId, counts: Counts, size = 1) {
  let kcal = 0, units = 0;
  for (const it of OCCASIONS[id].items) {
    const n = counts[it.id] ?? 0;
    kcal += it.kcal * n * (it.units ? 1 : size);
    units += (it.units ?? 0) * n;
  }
  return { kcal: Math.round(kcal / 10) * 10, units: Math.round(units * 10) / 10 };
}

/** One food entry per item ticked, grouped into meals, marked as part of the occasion. */
export function occasionEntries(id: OccasionId, counts: Counts, date: string, size = 1): FoodEntry[] {
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return OCCASIONS[id].items.filter((it) => (counts[it.id] ?? 0) > 0).map((it) => {
    const n = counts[it.id];
    const f = n * (it.units ? 1 : size);
    const portion = `${n === 1 ? "" : `${n} × `}${it.portion}${!it.units && size !== 1 ? `, ${size < 1 ? "smaller" : "larger"} helping` : ""}`;
    return {
      id: uid(), date, meal: it.meal, name: it.name, portion, estimated: true, occasion: id,
      kcal: Math.round(it.kcal * f), protein: r1(it.protein * f), carbs: r1(it.carbs * f), fat: r1(it.fat * f), fibre: r1(it.fibre * f),
      satFat: r1(it.satFat * f), sugars: r1(it.sugars * f), salt: Math.round(it.salt * f * 100) / 100,
      ...(it.units ? { alcoholUnits: r1(it.units * n) } : {}),
      ...(it.veg ? { fiveADay: Math.min(3, it.veg * n), fiveADayKind: "fv" as const } : {}),
    };
  });
}

/** An occasion logged on this day, if any. */
export const occasionOn = (state: AppState, date: string): OccasionId | null => (foodsOn(state, date).find((f) => f.occasion)?.occasion as OccasionId | undefined) ?? null;
