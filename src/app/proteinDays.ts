import { FOOD_DB } from "./foods";

/** A portion of a food in the app's database: [food name, unit name, how many]. */
type Pick = [string, string, number?];

export interface Portion {
  label: string;
  protein: number;
  kcal: number;
}

function portion([name, unit, n = 1]: Pick, label?: string): Portion {
  const f = FOOD_DB.find((x) => x.name === name);
  if (!f) throw new Error(`proteinDays: no food '${name}'`);
  const u = f.units.find((x) => x.name === unit);
  if (!u) throw new Error(`proteinDays: no unit '${unit}' for '${name}'`);
  const g = u.g * n;
  return { label: label ?? name, protein: (f.protein * g) / f.per, kcal: (f.kcal * g) / f.per };
}

/** Protein in a main meal's protein source, from the app's own food figures. */
export const MAINS: Portion[] = [
  portion(["Chicken breast, roast, skin removed", "breast"], "Chicken breast, 150 g"),
  portion(["Beef mince 5% fat, cooked", "portion"], "5% beef mince, 125 g cooked"),
  portion(["Cod fillet, baked", "fillet"], "Cod fillet, 140 g"),
  portion(["Salmon fillet, cooked, skin removed", "fillet"], "Salmon fillet, 110 g"),
  portion(["Tuna, tinned in water", "tin (145 g tin)"], "Tin of tuna in water"),
  portion(["Chicken thigh, roast, skin removed", "thigh", 2], "Two chicken thighs, skin off"),
  portion(["Prawns, cooked", "handful"], "Handful of cooked prawns, 80 g"),
  portion(["Tofu, firm", "portion"], "Firm tofu, 100 g"),
  portion(["Lentils, cooked", "portion"], "Cooked lentils, 150 g"),
  portion(["Baked beans", "half tin"], "Half a tin of baked beans"),
].sort((a, b) => b.protein - a.protein);

export interface ExampleDay {
  title: string;
  note: string;
  meals: { meal: string; items: Portion[] }[];
}

const meal = (name: string, ...items: [Pick, string][]) => ({ meal: name, items: items.map(([p, l]) => portion(p, l)) });

export const EXAMPLE_DAYS: ExampleDay[] = [
  {
    title: "A cooking day",
    note: "Chicken does the heavy lifting at dinner. Eggs and yoghurt cover the gaps.",
    meals: [
      meal("Breakfast", [["Egg", "large egg", 3], "Three scrambled eggs"], [["Wholemeal toast, buttered", "slice", 2], "Two slices of buttered wholemeal toast"], [["Latte, semi-skimmed milk", "medium 12 oz cup"], "Medium latte"]),
      meal("Lunch", [["Tuna, tinned in water", "tin (145 g tin)"], "Tin of tuna"], [["Hummus", "tablespoon"], "Tablespoon of hummus"], [["Tortilla wrap", "large wrap"], "Large wrap"], [["Mixed salad leaves", "handful"], "Salad"]),
      meal("Snack", [["Greek yoghurt, 0% fat", "small bowl"], "Bowl of 0% Greek yoghurt"], [["Blueberries", "handful"], "Blueberries"], [["Almonds", "handful"], "Handful of almonds"]),
      meal("Dinner", [["Chicken breast, roast, skin removed", "breast"], "Chicken breast"], [["Jacket potato", "medium potato"], "Jacket potato"], [["Butter", "spread"], "Butter on the potato"], [["Broccoli", "5-a-day portion (about 6 florets)"], "Broccoli"]),
    ],
  },
  {
    title: "A busy day",
    note: "Nothing to cook. A shake covers the afternoon and prawns make a five-minute dinner.",
    meals: [
      meal("Breakfast", [["Skyr, natural", "small bowl"], "Bowl of skyr"], [["Granola", "small bowl"], "40 g of granola"], [["Banana", "medium banana"], "Banana"], [["Semi-skimmed milk", "glass"], "Glass of milk"]),
      meal("Lunch", [["Ham, thick-cut", "slice", 3], "Three slices of thick ham"], [["Cheddar cheese", "slice"], "Slice of cheddar"], [["Wholemeal bread", "slice", 2], "Two slices of wholemeal bread"], [["Apple", "medium apple"], "Apple"]),
      meal("Snack", [["Protein shake, ready to drink", "bottle"], "Ready-to-drink protein shake"]),
      meal("Dinner", [["Prawns, cooked", "handful", 3], "240 g of cooked prawns"], [["Egg noodles, stir-fried", "portion"], "Stir-fried egg noodles"], [["Edamame beans", "5-a-day portion"], "Edamame"], [["Soy sauce", "tablespoon"], "Soy sauce"]),
    ],
  },
  {
    title: "A meat-free day",
    note: "Harder, but possible. Dairy and eggs carry it, with lentils and tofu adding more.",
    meals: [
      meal("Breakfast", [["Greek yoghurt, 0% fat", "small bowl"], "Bowl of 0% Greek yoghurt"], [["Whey protein powder", "scoop"], "Scoop of whey stirred in"], [["Granola", "sprinkle on yoghurt"], "Sprinkle of granola"], [["Blueberries", "handful"], "Blueberries"]),
      meal("Lunch", [["Lentils, cooked", "portion"], "Lentils"], [["Egg", "large egg", 2], "Two boiled eggs"], [["Olive oil", "tablespoon"], "Olive oil dressing"], [["Mixed salad leaves", "handful"], "Salad"]),
      meal("Snack", [["Cottage cheese", "half pot"], "Half a pot of cottage cheese"], [["Wholemeal toast", "slice"], "Slice of wholemeal toast"], [["Semi-skimmed milk", "glass"], "Glass of milk"]),
      meal("Dinner", [["Tofu, firm", "portion", 2], "200 g of firm tofu"], [["Brown rice, cooked", "portion"], "Brown rice"], [["Edamame beans", "5-a-day portion"], "Edamame"], [["Olive oil", "tablespoon"], "Oil for frying"]),
    ],
  },
];

export const dayTotal = (d: ExampleDay) =>
  d.meals.flatMap((m) => m.items).reduce((s, x) => ({ protein: s.protein + x.protein, kcal: s.kcal + x.kcal }), { protein: 0, kcal: 0 });
