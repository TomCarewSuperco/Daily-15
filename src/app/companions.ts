import { FOOD_DB, type FoodItem } from "./foods";

/*
 * Foods usually eaten with something that changes the calories a lot: cereal with
 * milk or yoghurt, salad with a dressing. When one is logged, the app asks what went
 * with it and logs that as its own entry, remembering the choice for next time.
 */
export interface Companion {
  key: string;
  /** What the main food is called in 'Logged as two entries: the cereal, and…'. */
  noun: string;
  question: string;
  /** An option can have its own amounts for the same labels: a knob of butter is not a ladle of chilli. */
  options: { label: string; name: string; amounts?: number[] }[];
  amounts: { label: string; amount: number }[];
  usual: { name: string | null; amount: number };
  /** Amounts are per piece (a slice of bread), multiplied by how many were logged. */
  perPiece?: boolean;
  /** Log and show the amount in the food's own pieces (two slices, three oatcakes) when it divides evenly. */
  counted?: boolean;
}

const CEREAL = /granola|muesli|cereal|wheat biscuits?|corn ?flakes|bran flakes|weetabix|shredded wheat|shreddies|crunchy nut|cheerios|rice krispies|special k|frosties|coco pops|fruit ?(and|&|n) ?fibre|bircher|porridge oats, dry|oats, (dry|rolled)|^oats\b/i;
const NOT_CEREAL = /\bbar\b|bars\b|made (up|with)|cooked|cookie|biscuit/i;
const SALAD = /salad leaves|mixed leaves|lettuce|rocket|watercress|baby spinach|iceberg|romaine|little gem|\bcos\b|side salad|green salad|^salad, green|leaf salad/i;
const NOT_SALAD = /dressing|potato|coleslaw|pasta|egg|tuna|chicken|caesar|with |sandwich|taco|burger|wrap|roll/i;

// Bread and toast, eaten as slices. Not flatbreads (no butter or jam on a pitta), sandwiches, toast that already has something on it, or bread in a dish.
const BREAD = /\b(bread|toast|bagels?|crumpets?|english muffins?|bread rolls?|baguette|ciabatta|sourdough|rye|brioche|teacakes?|bloomer|farmhouse|tiger loaf)\b/i;
const NOT_BREAD = /sandwich|buttered|on toast|toast,? with|avocado toast|french toast|garlic|pudding|crumbs|sauce|crispbread|crackers?|croutons?|cheese on|naan|pitta|flat ?bread|chapati|roti|paratha|tortilla|flour|dough, raw|stuffing|\bsoda\b.*farl|toastie|pizza|wrap|\bbuns?\b|and butter|\bwith\b|p[âa]t[ée]/i;

const COMPANIONS: (Companion & { match: (n: string) => boolean })[] = [
  {
    key: "bread",
    noun: "bread",
    match: (n) => BREAD.test(n) && !NOT_BREAD.test(n),
    question: "What's on it?",
    perPiece: true,
    options: [
      { label: "Butter", name: "Butter", amounts: [5, 10, 15] },
      { label: "Light spread", name: "Light spread", amounts: [5, 10, 15] },
      { label: "Olive oil", name: "Olive oil", amounts: [3, 5, 10] },
      { label: "Peanut butter", name: "Peanut butter", amounts: [10, 15, 25] },
      { label: "Jam", name: "Jam", amounts: [10, 15, 20] },
      { label: "Honey", name: "Honey", amounts: [7, 10, 15] },
      { label: "Marmite", name: "Marmite", amounts: [2, 4, 6] },
      { label: "Avocado", name: "Avocado", amounts: [20, 35, 50] },
      { label: "Hummus", name: "Hummus", amounts: [15, 30, 45] },
      { label: "Cream cheese", name: "Cream cheese", amounts: [15, 30, 45] },
    ],
    amounts: [
      { label: "Thin", amount: 0 },
      { label: "Usual", amount: 0 },
      { label: "Thick", amount: 0 },
    ],
    usual: { name: "Butter", amount: 10 },
  },
  {
    key: "pate",
    noun: "pâté",
    match: (n) => /p[aâ]t[eé]|terrine|^(veal|ox) tongue/i.test(n) && !/with|toast|sandwich|pasta|tomato paste/i.test(n),
    question: "What's it on?",
    counted: true,
    options: [
      { label: "Toast", name: "White toast", amounts: [33, 66, 99] },
      { label: "Sourdough toast", name: "Sourdough toast", amounts: [42, 84, 126] },
      { label: "Baguette", name: "Baguette", amounts: [25, 50, 75] },
      { label: "Crackers", name: "Water biscuits", amounts: [12, 18, 30] },
      { label: "Oatcakes", name: "Oatcakes", amounts: [10, 20, 30] },
    ],
    amounts: [
      { label: "A little", amount: 0 },
      { label: "Usual", amount: 0 },
      { label: "Lots", amount: 0 },
    ],
    usual: { name: "White toast", amount: 66 },
  },
  {
    key: "cereal",
    noun: "cereal",
    match: (n) => CEREAL.test(n) && !NOT_CEREAL.test(n),
    question: "What's on it?",
    options: [
      { label: "Semi-skimmed", name: "Semi-skimmed milk" },
      { label: "Whole", name: "Whole milk" },
      { label: "Skimmed", name: "Skimmed milk" },
      { label: "Oat", name: "Oat milk" },
      { label: "Soya", name: "Soya milk, unsweetened" },
      { label: "Almond", name: "Almond milk, unsweetened" },
      { label: "Greek yoghurt", name: "Greek-style yoghurt, full fat (10%)" },
      { label: "0% Greek yoghurt", name: "Greek yoghurt, 0% fat" },
    ],
    amounts: [
      { label: "A splash", amount: 50 },
      { label: "Usual", amount: 125 },
      { label: "Lots", amount: 200 },
    ],
    usual: { name: "Semi-skimmed milk", amount: 125 },
  },
  {
    key: "salad",
    noun: "salad",
    match: (n) => SALAD.test(n) && !NOT_SALAD.test(n),
    question: "Any dressing?",
    options: [
      { label: "Olive oil", name: "Olive oil" },
      { label: "Oil and lemon", name: "Oil and lemon dressing" },
      { label: "Vinaigrette", name: "Vinaigrette" },
      { label: "Caesar", name: "Caesar dressing" },
      { label: "Salad cream", name: "Salad cream" },
      { label: "Mayonnaise", name: "Mayonnaise" },
      { label: "Yogurt dressing", name: "Yogurt dressing" },
      { label: "Balsamic glaze", name: "Balsamic glaze" },
      { label: "Fat-free", name: "Fat-free dressing" },
    ],
    amounts: [
      { label: "A drizzle", amount: 5 },
      { label: "A tablespoon", amount: 15 },
      { label: "Generous", amount: 30 },
    ],
    usual: { name: "Olive oil", amount: 5 },
  },
  {
    key: "potato",
    noun: "potato",
    match: (n) => /jacket potato|baked potato|potatoes?, (old, )?baked/i.test(n) && !/sweet|with|chips|wedges|filled|stuffed/i.test(n),
    question: "What's on it?",
    options: [
      { label: "Butter", name: "Butter", amounts: [5, 10, 20] },
      { label: "Grated cheese", name: "Cheddar cheese", amounts: [20, 40, 60] },
      { label: "Beans", name: "Baked beans", amounts: [100, 200, 300] },
      { label: "Beans and cheese", name: "Baked beans and grated cheese", amounts: [120, 240, 360] },
      { label: "Tuna mayo", name: "Tuna mayonnaise", amounts: [60, 100, 150] },
      { label: "Coleslaw", name: "Coleslaw", amounts: [40, 80, 120] },
      { label: "Chilli", name: "Chilli con carne", amounts: [100, 200, 300] },
    ],
    amounts: [
      { label: "A little", amount: 0 },
      { label: "Usual", amount: 0 },
      { label: "Lots", amount: 0 },
    ],
    usual: { name: "Butter", amount: 10 },
  },
];

/** The amount choices for an option: its own grams under the shared labels, or the companion's. */
export function amountsFor(c: Companion, name: string | null): { label: string; amount: number }[] {
  const own = c.options.find((o) => o.name === name)?.amounts;
  return c.amounts.map((a, i) => ({ label: a.label, amount: own?.[i] ?? a.amount }));
}

/** Switching option keeps the same label: 'Usual' butter becomes 'Usual' beans. */
export function switchOption(c: Companion, from: CompanionChoice, name: string | null): CompanionChoice {
  const i = Math.max(0, amountsFor(c, from.name).findIndex((a) => a.amount === from.amount));
  return { name, amount: name ? amountsFor(c, name)[i === 0 && from.name === null ? 1 : i].amount : from.amount };
}

export function companionFor(name: string): Companion | null {
  return COMPANIONS.find((c) => c.match(name)) ?? null;
}

/** Kept for existing callers: true for breakfast cereals. */
export const isCereal = (name: string) => companionFor(name)?.key === "cereal";

export const companionFood = (name: string): FoodItem | undefined => FOOD_DB.find((f) => f.name === name);

export interface CompanionChoice { name: string | null; amount: number }

const key = (c: Companion) => `daily15:with-${c.key}`;

export function lastChoice(c: Companion): CompanionChoice {
  try {
    // Cereal choices saved before this was generalised.
    const raw = localStorage.getItem(key(c)) ?? (c.key === "cereal" ? localStorage.getItem("daily15:cereal-topping") : null);
    const v = JSON.parse(raw ?? "null") as CompanionChoice | null;
    if (v && (v.name === null || (companionFood(v.name) && c.options.some((o) => o.name === v.name))) && amountsFor(c, v.name).some((a) => a.amount === v.amount)) return v;
  } catch {
    /* storage unavailable */
  }
  return c.usual;
}

export function rememberChoice(c: Companion, v: CompanionChoice): void {
  try {
    localStorage.setItem(key(c), JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
}
