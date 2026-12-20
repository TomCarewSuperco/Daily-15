import type { FiveADayKind, Nutrients } from "./types";
import CURATED from "./data/curated.json";
import MEASURES from "./data/measures.json";
import { PLATES } from "./sharedPlates";
import { pluralOf } from "./plural";

/** A household measure for a food, such as one large egg = 60 g. */
export interface FoodUnit {
  name: string;
  plural: string;
  /** Grams, or millilitres for drinks, in one unit. */
  g: number;
  /** A short note shown with the size, such as the raw weight a steak is sold by ('8 oz raw'). */
  hint?: string;
}

export interface FoodItem extends Nutrients {
  name: string;
  /** Values are per this many grams or millilitres. */
  per: number;
  unit: "g" | "ml";
  /** Everyday measures, most common first. The first is the default. */
  units: FoodUnit[];
  /** Default amount in grams or millilitres when there are no units. */
  typical: number;
  /** Counts towards 5 a day: 80 g a portion, juice 150 ml. */
  fiveADay?: FiveADayKind;
  /** Alcohol by volume, per cent. */
  abv?: number;
  /** Caffeine, mg per 100 g or 100 ml. */
  caffeine?: number;
  /** CoFID food code when the values come from CoFID 2021; absent for the app's own estimates. */
  cofid?: string;
  /** Values and measures are per raw weight, as sold or on the menu (steak). */
  raw?: boolean;
  /** The measure to start on, when it isn't the first (sizes listed small to large). */
  defaultUnit?: number;
}

const u = (name: string, g: number, plural = pluralOf(name)): FoodUnit => ({ name, plural, g });
const uh = (name: string, g: number, hint: string, plural = pluralOf(name)): FoodUnit => ({ name, plural, g, hint });

/*
 * Meat by the piece as it's sold, in cooked weight of the part you eat (bone out), except steak, which
 * is logged by raw weight as on the pack or the menu (an 8 oz sirloin). Chops as thin-cut, standard and
 * thick-cut. Typical UK supermarket and butcher sizes: estimates.
 */
const oz = (n: number): FoodUnit => u(`${n} oz`, Math.round(n * 28.35), `${n} oz`);
/** Steak by raw weight as sold or on the menu, small to large. The values are scaled to raw weight below. */
const STEAK = (...sizes: number[]): FoodUnit[] => sizes.map(oz);
const PORK_CHOP: FoodUnit[] = [u("chop", 120), u("thin-cut chop", 80), u("thick-cut chop", 185)];
const LAMB_CHOP: FoodUnit[] = [u("chop", 70), u("small chop", 50), u("large chop", 95), u("cutlet", 35)];
const ROAST: FoodUnit[] = [u("slice", 30), u("portion (3 slices)", 90, "portions"), u("large portion (5 slices)", 150, "large portions")];

function food(name: string, unit: "g" | "ml", kcal: number, protein: number, carbs: number, fat: number, fibre: number, units: FoodUnit[] = [], typical?: number): FoodItem {
  return { name, per: 100, unit, kcal, protein, carbs, fat, fibre, units, typical: typical ?? units[0]?.g ?? 100 };
}

/*
 * Everyday foods with household units. The nutrient figures below are the
 * app's original estimates; most are replaced with CoFID 2021 values at the
 * bottom of this file. Unit weights are typical edible weights.
 */
/** Pizza sizes, by where it came from. Takeaway small, medium and large are about 9, 12 and 14 inches; a slice is an eighth of a medium. */
const PIZZA = [
  u("slice", 80),
  u("thin slice", 55),
  u("small takeaway", 400, "small takeaway pizzas"),
  u("medium takeaway", 600, "medium takeaway pizzas"),
  u("large takeaway", 850, "large takeaway pizzas"),
  u("restaurant", 380, "restaurant pizzas"),
  u("supermarket thin", 300, "supermarket thin pizzas"),
  u("supermarket stonebaked", 400, "supermarket stonebaked pizzas"),
  u("supermarket deep pan", 450, "supermarket deep pan pizzas"),
]

const BASE: FoodItem[] = [
  // Breakfast and bakery
  food("Porridge oats, dry", "g", 375, 11, 60, 8, 9, [u("bowl", 50), u("sachet", 27)]),
  // Made-up porridge (CoFID 2021, except oat milk: the app's estimate from water porridge plus a standard
  // oat drink). A bowl is 40 g of oats cooked with about 250 ml of liquid, about 250 g in the bowl.
  food("Porridge, made with water", "g", 47, 1.4, 8.8, 1, 1, [u("bowl (about 40 g oats)", 250, "bowls (about 40 g oats)"), u("small bowl (about 30 g oats)", 190, "small bowls (about 30 g oats)"), u("large bowl (about 55 g oats)", 340, "large bowls (about 55 g oats)")]),
  food("Porridge, made with milk and water", "g", 72, 3.1, 11.2, 1.9, 1, [u("bowl (about 40 g oats)", 250, "bowls (about 40 g oats)"), u("small bowl (about 30 g oats)", 190, "small bowls (about 30 g oats)"), u("large bowl (about 55 g oats)", 340, "large bowls (about 55 g oats)")]),
  food("Porridge, made with semi-skimmed milk", "g", 84, 4.6, 12.1, 2.3, 1, [u("bowl (about 40 g oats)", 250, "bowls (about 40 g oats)"), u("small bowl (about 30 g oats)", 190, "small bowls (about 30 g oats)"), u("large bowl (about 55 g oats)", 340, "large bowls (about 55 g oats)")]),
  food("Porridge, made with whole milk", "g", 112, 4.9, 13.3, 4.7, 0.9, [u("bowl (about 40 g oats)", 250, "bowls (about 40 g oats)"), u("small bowl (about 30 g oats)", 190, "small bowls (about 30 g oats)"), u("large bowl (about 55 g oats)", 340, "large bowls (about 55 g oats)")]),
  food("Porridge, made with oat milk", "g", 87, 2.3, 14.7, 2.3, 1.7, [u("bowl (about 40 g oats)", 250, "bowls (about 40 g oats)"), u("small bowl (about 30 g oats)", 190, "small bowls (about 30 g oats)"), u("large bowl (about 55 g oats)", 340, "large bowls (about 55 g oats)")]),
  food("Granola", "g", 450, 10, 60, 18, 7, [u("bowl", 55), u("small bowl", 40), u("large bowl", 75), u("sprinkle on yoghurt", 20, "sprinkles")]),
  // Branded: values from the pack label (per 100 g).
  food("Bio&Me Super Nutty Granola", "g", 402, 11, 55, 12, 15, [u("serving", 50), u("tablespoon", 10)]),
  food("Muesli", "g", 360, 10, 66, 6, 7, [u("bowl", 55), u("small bowl", 40), u("large bowl", 75)]),
  food("Cornflakes", "g", 378, 7, 84, 0.9, 3, [u("bowl", 40), u("small bowl", 30), u("large bowl", 55)]),
  food("Wholewheat biscuit cereal", "g", 362, 12, 69, 2, 10, [u("biscuit", 19)]),
  food("Wholemeal bread", "g", 240, 10, 41, 2.5, 7, [u("slice", 40), u("thick slice", 50)]),
  food("White bread", "g", 250, 9, 47, 2, 2.7, [u("slice", 40), u("thick slice", 50)]),
  food("Malted wheat bread", "g", 237, 9.6, 47.4, 2.3, 5.3, [u("slice", 40), u("thick slice", 50)]),
  food("Seeded bread", "g", 270, 9.9, 43.8, 7.4, 6.2, [u("slice", 44), u("thick slice", 55)]),
  // Rye is the app's estimate from typical UK labels.
  food("Rye bread", "g", 210, 6.5, 40, 1.5, 7, [u("slice", 45)]),
  // Toast weighs less than the bread it came from (water lost), so a slice keeps the same calories.
  // Seeded and sourdough toast, and buttered toast (7 g butter a slice), are the app's estimates.
  food("White toast", "g", 267, 9.7, 56.2, 2, 3, [u("slice", 33), u("thick slice", 41)]),
  food("Wholemeal toast", "g", 255, 11.2, 49.2, 2.9, 8.2, [u("slice", 34), u("thick slice", 43)]),
  food("Seeded toast", "g", 319, 11.7, 51.7, 8.7, 7.3, [u("slice", 37), u("thick slice", 47)]),
  food("Sourdough toast", "g", 283, 10.6, 54.3, 1.8, 3.5, [u("slice", 42)]),
  food("White toast, buttered", "g", 350, 8.1, 46.4, 16, 2.5, [u("slice", 40), u("thick slice", 48)]),
  food("Wholemeal toast, buttered", "g", 339, 9.4, 40.8, 16.4, 6.8, [u("slice", 41), u("thick slice", 50)]),
  food("Bagel, plain", "g", 260, 10, 50, 1.6, 2.5, [u("bagel", 85)]),
  food("Crumpet", "g", 180, 6, 37, 0.7, 2, [u("crumpet", 55)]),
  // Not in CoFID 2021: typical UK supermarket label values.
  food("Pain au chocolat", "g", 414, 7.8, 44, 22, 2.4, [u("pain au chocolat", 60, "pains au chocolat"), u("mini pain au chocolat", 25, "mini pains au chocolat")]),
  food("Pain aux raisins", "g", 300, 6, 44, 11, 2, [u("pastry", 100, "pastries")]),
  food("Cinnamon swirl", "g", 380, 6.5, 45, 19, 2, [u("swirl", 90)]),
  food("Tortilla wrap", "g", 300, 8.5, 50, 7, 3, [u("wrap", 62), u("mini wrap", 31), u("large wrap", 72)]),
  // Flatbreads. Pieces from typical UK supermarket packs; restaurant naans are bigger.
  food("Flatbread, plain", "g", 290, 9, 52, 4.5, 2.5, [u("flatbread", 70), u("large flatbread", 110)]),
  food("Pitta bread, white", "g", 255, 9.1, 55.1, 1.3, 2.3, [u("pitta", 58), u("mini pitta", 30)]),
  food("Pitta bread, wholemeal", "g", 245, 10.5, 45, 1.8, 6.5, [u("pitta", 58), u("mini pitta", 30)]),
  food("Naan bread", "g", 285, 7.8, 50.2, 7.3, 2.9, [u("naan", 130), u("mini naan", 65), u("restaurant naan", 160)]),
  food("Garlic naan", "g", 290, 7.5, 46, 8.5, 2.2, [u("naan", 130), u("mini naan", 65), u("restaurant naan", 160)]),
  food("Chapati, shop-bought", "g", 328, 8.1, 48.3, 12.8, 2.5, [u("chapati", 42)]),
  food("Chapati or roti, homemade, no fat", "g", 202, 7.3, 43.7, 1, 3, [u("chapati", 40)]),
  food("Paratha", "g", 333, 7.8, 45.8, 14.4, 4.9, [u("paratha", 80)]),
  food("Tortilla wrap, wholemeal", "g", 275, 9, 45, 6, 6, [u("wrap", 62), u("mini wrap", 31), u("large wrap", 72)]),
  food("Burger bun", "g", 265, 9, 47, 4.5, 2.5, [u("bun", 60)]),
  food("Egg", "g", 143, 12.6, 0.7, 9.5, 0, [u("large egg", 60), u("medium egg", 50)]),
  food("Egg, fried", "g", 196, 13.6, 0.8, 15, 0, [u("egg", 60)]),
  food("Egg, poached", "g", 149, 13.3, 0, 10.6, 0, [u("egg", 60)]),
  food("Scrambled eggs, with butter and milk", "g", 160, 10, 1.5, 12, 0, [u("2-egg portion", 120), u("3-egg portion", 180)]),
  food("Scrambled eggs, no butter or milk", "g", 152, 14.6, 0, 10.4, 0, [u("2-egg portion", 105), u("3-egg portion", 158)]),
  food("Butter", "g", 717, 0.9, 0.1, 81, 0, [u("thin spread", 5), u("spread", 10), u("thick spread", 15), u("knob", 10)]),
  food("Jam", "g", 250, 0.4, 61, 0, 0.8, [u("on a slice of toast", 15, "slices of toast"), u("teaspoon", 10)]),
  food("Honey", "g", 304, 0.3, 82, 0, 0, [u("teaspoon", 7), u("tablespoon", 20), u("drizzle", 10)]),
  food("Peanut butter", "g", 588, 25, 20, 50, 6, [u("tablespoon", 15), u("teaspoon", 5)]),
  // Spreads for bread and toast (CoFID 2021). A slice takes about 10 g of a spread, 30 g of cream cheese.
  food("Light spread", "g", 353, 0.1, 0.5, 38.9, 0, [u("thin spread", 5), u("spread", 10), u("thick spread", 15)]),
  food("Cream cheese", "g", 252, 5.3, 3, 24.4, 0, [u("on a slice", 30, "on slices"), u("tablespoon", 30)]),
  food("Cream cheese, light", "g", 153, 9.8, 3.5, 11.2, 0, [u("on a slice", 30, "on slices"), u("tablespoon", 30)]),
  food("Marmite", "g", 180, 40.7, 3.5, 0.4, 0, [u("thin spread", 4), u("teaspoon", 5)]),

  // Dairy
  food("Semi-skimmed milk", "ml", 47, 3.5, 4.8, 1.7, 0, [u("glass", 200), u("splash", 30, "splashes"), u("pint", 568)]),
  food("Skimmed milk", "ml", 35, 3.5, 5, 0.1, 0, [u("glass", 200), u("splash", 30, "splashes"), u("pint", 568)]),
  food("Whole milk", "ml", 64, 3.4, 4.7, 3.6, 0, [u("glass", 200), u("splash", 30, "splashes"), u("pint", 568)]),
  // Plant milks. Oat and almond are typical UK unsweetened label values (estimates); soya is CoFID.
  food("Oat milk", "ml", 46, 1, 6.7, 1.5, 0.8, [u("glass", 200), u("splash", 30, "splashes")]),
  food("Soya milk, unsweetened", "ml", 26, 2.4, 0.5, 1.6, 0.5, [u("glass", 200), u("splash", 30, "splashes")]),
  food("Almond milk, unsweetened", "ml", 13, 0.4, 0, 1.1, 0.4, [u("glass", 200), u("splash", 30, "splashes")]),
  // Yoghurts: by the spoonful from a tub, a bowl, or a pot. Fat % in the name so '10%' finds it.
  food("Greek yoghurt, 0% fat", "g", 57, 10, 3.6, 0.2, 0, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Greek-style yoghurt, full fat (10%)", "g", 130, 5, 5, 10, 0, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Natural yoghurt, whole milk (3%)", "g", 79, 5.7, 7.8, 3, 0, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Natural yoghurt, low fat (1%)", "g", 57, 4.8, 7.8, 1, 0, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Fruit yoghurt, low fat", "g", 78, 4.2, 13.7, 1.1, 0.3, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Greek-style yoghurt, fruit", "g", 137, 4.8, 11.2, 8.4, 0, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Soya yoghurt, fruit", "g", 72, 3.3, 11, 2, 1, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Cheddar cheese", "g", 416, 25, 0.1, 35, 0, [u("slice", 20), u("matchbox-size piece", 30, "matchbox-size pieces"), u("handful, grated", 40, "handfuls, grated")]),
  food("Cottage cheese", "g", 98, 11, 3.4, 4.3, 0, [u("tablespoon", 30), u("half pot", 150, "half pots")]),
  food("Single cream", "g", 193, 2.6, 3.9, 19, 0, [u("tablespoon", 15), u("pour", 45)]),
  food("Vanilla ice cream", "g", 200, 3.5, 24, 10, 0.5, [u("scoop", 50)]),

  // Meat, fish and alternatives
  food("Pork sausage, grilled", "g", 290, 14, 9, 23, 0.9, [u("sausage", 45), u("chipolata", 20)]),
  // Bakery sausage rolls: CoFID for the pork one; vegan is the app's estimate from typical UK bakery labels.
  food("Sausage roll", "g", 352, 8.4, 27, 24.1, 3.4, [u("sausage roll (bakery)", 100), u("mini sausage roll", 20), u("large sausage roll", 150)]),
  food("Vegan sausage roll", "g", 310, 10, 27, 18, 3, [u("sausage roll (bakery)", 100), u("mini sausage roll", 20)]),
  food("Premium pork sausage, grilled", "g", 275, 19, 2.3, 21.1, 0.6, [u("sausage", 45), u("chipolata", 20)]),
  food("Reduced-fat pork sausage, grilled", "g", 160, 16.2, 10.7, 6.1, 2.5, [u("sausage", 45), u("chipolata", 20)]),
  food("Beef sausage, grilled", "g", 265, 17.2, 11, 17.2, 1.6, [u("sausage", 45), u("chipolata", 20)]),
  // Chicken or turkey and venison: the app's estimates from typical UK supermarket labels.
  food("Chicken or turkey sausage, grilled", "g", 170, 17, 5, 9, 1, [u("sausage", 45), u("chipolata", 20)]),
  food("Venison sausage, grilled", "g", 165, 16, 7, 8, 1, [u("sausage", 45), u("chipolata", 20)]),
  food("Vegetarian sausage, grilled", "g", 179, 14.9, 9.2, 9.4, 2.6, [u("sausage", 45), u("chipolata", 20)]),
  food("Bacon, back rasher, grilled, fat trimmed", "g", 214, 27, 0, 12.3, 0, [u("rasher", 20)]),
  food("Bacon, streaky rasher, grilled", "g", 337, 23, 0, 26.9, 0, [u("rasher", 12)]),
  food("Bacon, back rasher, grilled", "g", 287, 23, 0, 22, 0, [u("rasher", 25)]),
  food("Ham, sliced", "g", 107, 18, 1.4, 3.3, 0, [u("slice", 15)]),
  // Kinds of ham slice. Wafer-thin and thick-cut are the same cooked ham, cut differently.
  food("Ham, wafer-thin", "g", 107, 18, 1.4, 3.3, 0, [u("slice", 6)]),
  food("Ham, thick-cut", "g", 107, 18, 1.4, 3.3, 0, [u("slice", 30)]),
  food("Ham, gammon joint, carved", "g", 204, 23.3, 0, 12.3, 0, [u("slice", 35)]),
  // The app's estimate from typical UK labels.
  food("Parma or Serrano ham", "g", 240, 27, 0.3, 15, 0, [u("slice", 8)]),
  // Salami and cured sausage by the slice: CoFID where it exists; pepperoni and bresaola are estimates from typical UK labels.
  food("Salami, pre-sliced", "g", 438, 20.9, 0.5, 39.2, 0.4, [u("slice", 5), u("portion (6 slices)", 30, "portions (6 slices)")]),
  food("Salami, thick-cut or deli", "g", 438, 20.9, 0.5, 39.2, 0.4, [u("slice", 10), u("chunk", 20)]),
  food("Pepperoni", "g", 480, 22, 2, 43, 0, [u("slice", 2), u("handful (10 slices)", 20, "handfuls (10 slices)")]),
  food("Chorizo, sliced", "g", 395, 24, 2.4, 32.2, 1, [u("slice", 5), u("chunk", 15)]),
  food("Salami snack stick", "g", 504, 25.1, 1.9, 44, 0.5, [u("stick", 22)]),
  food("Bresaola", "g", 150, 32, 0.5, 2.5, 0, [u("slice", 7)]),
  food("Beef carpaccio", "g", 220, 21, 1.5, 14.5, 0.5, [u("starter", 100), u("main portion", 180, "main portions")]),
  food("Steak tartare", "g", 190, 18, 2, 12, 0.3, [u("starter", 100), u("main portion", 180, "main portions")]),
  food("Tuna tartare", "g", 150, 20, 3, 6.5, 0.5, [u("starter", 100), u("main portion", 160, "main portions")]),
  food("Salmon tartare", "g", 180, 18, 2, 11, 0.3, [u("starter", 100), u("main portion", 160, "main portions")]),
  // Dried meat snacks: the app's estimates from typical UK labels. Jerky is usually sweetened; biltong isn't.
  food("Biltong", "g", 260, 52, 3, 4.5, 0, [u("handful", 15), u("snack bag", 30), u("large bag", 70)]),
  food("Beef jerky", "g", 270, 40, 15, 5, 0.5, [u("handful", 15), u("snack bag", 25), u("large bag", 70)]),
  // Roast chicken by the part, skin on or removed (CoFID; thigh and leg without skin use casseroled values, the nearest CoFID has).
  food("Chicken breast, roast, skin on", "g", 173, 28.9, 0, 6.4, 0, [u("breast", 150), u("small breast", 120, "small breasts"), u("large breast", 200, "large breasts"), u("slice", 30)]),
  food("Chicken breast, roast, skin removed", "g", 153, 30.2, 0, 3.6, 0, [u("breast", 150), u("small breast", 120, "small breasts"), u("large breast", 200, "large breasts"), u("slice", 30)]),
  food("Chicken thigh, roast, skin on", "g", 233, 21.5, 0, 16.3, 0, [u("thigh", 80)]),
  food("Chicken thigh, roast, skin removed", "g", 180, 25.6, 0, 8.6, 0, [u("thigh", 80)]),
  food("Chicken drumstick, roast, skin on", "g", 185, 25.8, 0, 9.1, 0, [u("drumstick", 50)]),
  food("Chicken drumstick, roast, skin removed", "g", 152, 26.6, 0, 5.1, 0, [u("drumstick", 50)]),
  food("Chicken leg, roast, skin on", "g", 236, 20.9, 0, 16.9, 0, [u("leg (thigh and drumstick)", 130, "legs (thigh and drumstick)")]),
  food("Chicken leg, roast, skin removed", "g", 176, 25.0, 0, 8.4, 0, [u("leg (thigh and drumstick)", 130, "legs (thigh and drumstick)")]),
  food("Chicken wing, roast, skin on", "g", 226, 24.8, 0, 14.1, 0, [u("whole wing", 30, "whole wings"), u("wing piece", 15, "wing pieces"), u("large whole wing", 45, "large whole wings")]),
  food("Chicken wing, roast, skin removed", "g", 164, 26.9, 0, 6.3, 0, [u("whole wing", 30, "whole wings"), u("wing piece", 15, "wing pieces"), u("large whole wing", 45, "large whole wings")]),
  // A roast chicken's meat: about 700 g with skin from a typical 1.5 to 1.6 kg bird (shop rotisserie or home roast). The app's estimate of the yield.
  food("Chicken, whole roast, skin on", "g", 218, 26.3, 0, 12.5, 0, [u("whole chicken", 700, "whole chickens"), u("half chicken", 350, "half chickens"), u("quarter chicken", 175, "quarter chickens")]),
  food("Chicken, whole roast, skin removed", "g", 177, 27.3, 0, 7.5, 0, [u("whole chicken", 630, "whole chickens"), u("half chicken", 315, "half chickens"), u("quarter chicken", 160, "quarter chickens")]),
  // Mince by fat: 5% (extra lean) and regular (around 15 to 20%), CoFID stewed values.
  food("Beef mince 5% fat, cooked", "g", 175, 27, 0, 7.5, 0, [u("portion", 125)]),
  food("Beef mince, regular, cooked", "g", 209, 21.8, 0, 13.5, 0, [u("portion", 125)]),
  food("Turkey mince, cooked", "g", 165, 27, 0, 6, 0, [u("portion", 125)]),
  food("Beef burger, grilled", "g", 250, 23, 2, 17, 0, [u("burger", 90)]),
  // Steaks, chops and roasts with the fat eaten, and with it cut off (', fat trimmed'). CoFID 'lean and fat'
  // and 'lean' values. The fat choice is on the portion screen.
  food("Sirloin steak, grilled", "g", 213, 26, 0, 12.6, 0, STEAK(6, 8, 10, 12, 16)),
  food("Sirloin steak, grilled, fat trimmed", "g", 176, 27, 0, 7.7, 0, STEAK(6, 8, 10, 12, 16)),
  food("Rump steak, grilled", "g", 203, 29, 0, 9.4, 0, STEAK(6, 8, 10, 12, 16)),
  food("Rump steak, grilled, fat trimmed", "g", 177, 31, 0, 5.9, 0, STEAK(6, 8, 10, 12, 16)),
  food("Fillet steak, grilled", "g", 200, 31, 0, 9.5, 0, STEAK(4, 6, 8, 10)),
  food("Fillet steak, grilled, fat trimmed", "g", 188, 31, 0, 8, 0, STEAK(4, 6, 8, 10)),
  // Cuts CoFID doesn't list, grilled: estimates from typical values for each cut.
  food("Ribeye steak, grilled", "g", 290, 24, 0, 21.5, 0, STEAK(8, 10, 12, 16)),
  food("Ribeye steak, grilled, fat trimmed", "g", 205, 28, 0, 10, 0, STEAK(8, 10, 12, 16)),
  food("T-bone steak, grilled", "g", 270, 24, 0, 19, 0, STEAK(12, 16, 20, 24)),
  food("T-bone steak, grilled, fat trimmed", "g", 195, 27, 0, 9.5, 0, STEAK(12, 16, 20, 24)),
  food("Flat iron steak, grilled", "g", 220, 26, 0, 12.8, 0, STEAK(6, 8, 10, 12, 16)),
  food("Bavette steak, grilled", "g", 195, 28, 0, 8.5, 0, STEAK(6, 8, 10, 12, 16)),
  food("Minute steak, grilled", "g", 195, 29, 0, 8.5, 0, STEAK(4, 5, 6, 8)),
  food("Pork chop, grilled", "g", 237, 33, 0, 11.5, 0, PORK_CHOP),
  food("Pork chop, grilled, fat trimmed", "g", 194, 35, 0, 5.9, 0, PORK_CHOP),
  food("Lamb chop, grilled", "g", 305, 26, 0, 22, 0, LAMB_CHOP),
  food("Lamb chop, grilled, fat trimmed", "g", 213, 29, 0, 10.7, 0, LAMB_CHOP),
  food("Lamb leg steak, grilled", "g", 231, 29, 0, 13.2, 0, [u("steak", 120), u("small steak", 90), u("large steak", 160)]),
  food("Lamb leg steak, grilled, fat trimmed", "g", 198, 30, 0, 9, 0, [u("steak", 120), u("small steak", 90), u("large steak", 160)]),
  food("Roast lamb, leg", "g", 240, 28, 0, 14.2, 0, ROAST),
  food("Roast lamb, leg, fat trimmed", "g", 203, 30, 0, 9.4, 0, ROAST),
  food("Roast lamb, shoulder", "g", 298, 24, 0, 22.1, 0, ROAST),
  food("Roast lamb, shoulder, fat trimmed", "g", 218, 27, 0, 12.1, 0, ROAST),
  food("Roast beef", "g", 222, 30, 0, 11.4, 0, ROAST),
  food("Roast beef, fat trimmed", "g", 175, 33, 0, 5.1, 0, ROAST),
  food("Roast pork, leg", "g", 261, 30, 0, 15.9, 0, ROAST),
  food("Roast pork, leg, fat trimmed", "g", 186, 33, 0, 5.9, 0, ROAST),
  food("Pork belly, roast", "g", 293, 25, 0, 21.4, 0, [u("slice", 50), u("portion", 150), u("small portion", 100), u("large portion", 200)]),
  food("Gammon steak, grilled", "g", 199, 28, 0, 9.9, 0, [u("steak", 150), u("small steak", 110), u("large steak", 200)]),
  // Oily fish, with the skin eaten or left. CoFID lists flesh only; skin-on values add the skin and the
  // fat just under it (about 8% more energy, 12% more fat): the app's estimate.
  food("Salmon fillet, cooked, skin on", "g", 250, 24.5, 0, 16.4, 0, [u("fillet", 120), u("half fillet", 60, "half fillets")]),
  // Trout: CoFID rainbow trout, baked (brown trout is a little leaner). A supermarket fillet is about 120 g raw, 100 g cooked.
  food("Trout fillet, cooked", "g", 150, 23.8, 0, 6.1, 0, [u("fillet", 100), u("whole fish (2 fillets)", 200, "whole fish (2 fillets)")]),
  food("Salmon fillet, cooked, skin removed", "g", 232, 25.2, 0, 14.6, 0, [u("fillet", 110), u("half fillet", 55, "half fillets")]),
  food("Hot-smoked salmon", "g", 186, 25.4, 1.3, 8.8, 0, [u("fillet", 100), u("flaked portion", 60, "flaked portions")]),
  food("Smoked salmon", "g", 184, 22.8, 0.5, 10.1, 0, [u("slice", 25), u("pack (100 g)", 100, "packs (100 g)")]),
  food("Smoked mackerel, skin on", "g", 325, 20.6, 0, 27, 0, [u("fillet", 100), u("half fillet", 50, "half fillets")]),
  food("Smoked mackerel, skin removed", "g", 301, 21.1, 0, 24.1, 0, [u("fillet", 92), u("half fillet", 46, "half fillets")]),
  food("Mackerel, grilled, skin on", "g", 306, 19.8, 0, 25.1, 0, [u("fillet", 110), u("half fillet", 55, "half fillets")]),
  food("Mackerel, grilled, skin removed", "g", 283, 20.3, 0, 22.4, 0, [u("fillet", 100), u("half fillet", 50, "half fillets")]),
  // Tinned mackerel fillets: CoFID has none, so these are averages of UK labels.
  food("Mackerel, tinned in olive oil, drained", "g", 290, 19, 0, 24, 0, [u("tin (2 fillets)", 90, "tins"), u("fillet", 45)]),
  food("Mackerel, tinned in sunflower oil, drained", "g", 280, 19, 0, 23, 0, [u("tin (2 fillets)", 90, "tins"), u("fillet", 45)]),
  food("Mackerel, tinned in tomato sauce", "g", 200, 14, 4, 14, 0.5, [u("tin (2 fillets, with the sauce)", 125, "tins"), u("fillet with sauce", 62, "fillets with sauce")]),
  food("Mackerel, tinned in brine, drained", "g", 230, 20, 0, 17, 0, [u("tin (2 fillets)", 90, "tins"), u("fillet", 45)]),
  food("Cod fillet, baked", "g", 100, 22, 0, 1, 0, [u("fillet", 140)]),
  // Offal and game (CoFID 2021). Liver is sold and served in slices; restaurant portions run large.
  food("Lamb's liver, fried", "g", 237, 30.1, 0, 12.9, 0, [u("slice", 40), u("portion (3 slices)", 120, "portions"), u("restaurant portion", 200, "restaurant portions")]),
  food("Calf's liver, fried", "g", 176, 22.3, 0, 9.6, 0, [u("slice", 40), u("portion (3 slices)", 120, "portions"), u("restaurant portion", 200, "restaurant portions")]),
  food("Chicken livers, fried", "g", 169, 22.1, 0, 8.9, 0, [u("portion", 100), u("on toast (starter)", 60, "starters")]),
  food("Pig's liver, stewed", "g", 189, 25.6, 3.6, 8.1, 0, [u("portion", 120)]),
  food("Liver and onions", "g", 142, 14.7, 5.4, 6.9, 1.5, [u("portion", 250)]),
  food("Liver and bacon", "g", 247, 28.9, 0, 14.7, 0, [u("portion", 200)]),
  food("Lamb's kidneys, fried", "g", 188, 23.7, 0, 10.3, 0, [u("kidney", 35), u("portion", 100)]),
  food("Black pudding", "g", 297, 10.3, 16.6, 21.5, 0.2, [u("slice", 30)]),
  food("Haggis", "g", 310, 10.7, 19.2, 21.7, 0.2, [u("portion", 150), u("slice", 75)]),
  food("Oxtail, stewed", "g", 243, 30.5, 0, 13.4, 0, [u("portion", 200)]),
  food("Duck, roast, meat only", "g", 195, 25.3, 0, 10.4, 0, [u("breast", 160), u("leg", 140)]),
  food("Duck, roast, with skin", "g", 423, 20, 0, 38.1, 0, [u("breast", 180), u("leg", 160)]),
  food("Venison, roast", "g", 165, 35.6, 0, 2.5, 0, [u("steak", 150), u("slice", 40)]),
  food("Pheasant, roast", "g", 220, 27.9, 0, 12, 0, [u("breast", 100), u("portion", 150)]),
  food("Partridge, roast", "g", 212, 36.7, 0, 7.2, 0, [u("bird", 150), u("half a bird", 75, "halves")]),
  food("Grouse, roast", "g", 128, 27.6, 0, 2, 0, [u("bird", 150)]),
  food("Rabbit, stewed", "g", 114, 21.2, 0, 3.2, 0, [u("portion", 150)]),
  food("Goose, roast, with skin", "g", 301, 27.5, 0, 21.2, 0, [u("portion", 150)]),
  food("Liver pâté", "g", 349, 12.6, 1.2, 32.7, 0.6, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  // Pâtés and terrines, grouped as 'Pâté'. Estimates from typical UK labels unless CoFID covers them.
  food("Chicken liver pâté", "g", 230, 11, 3, 19, 0.3, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  food("Coarse pork pâté (Ardennes)", "g", 300, 14, 3, 26, 0.5, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  food("Duck pâté", "g", 290, 12, 4, 25, 0.5, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  food("Pâté, reduced fat", "g", 191, 18, 3, 12, 0.8, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  food("Mushroom pâté", "g", 160, 4, 8, 12, 2, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  food("Smoked mackerel pâté", "g", 300, 13, 2, 27, 0, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  food("Tuna pâté", "g", 312, 16.2, 1.5, 26.8, 0.7, [u("tablespoon", 20), u("starter portion", 60, "starter portions")]),
  food("Ham hock terrine", "g", 180, 19, 1, 11, 0, [u("slice", 60), u("starter portion", 80, "starter portions")]),
  food("Veal tongue, cooked", "g", 200, 26, 0, 10, 0, [u("slice", 25), u("starter portion", 80, "starter portions")]),
  food("Ox tongue, sliced", "g", 242, 19.4, 0, 18.3, 0, [u("slice", 25), u("starter portion", 80, "starter portions")]),
  food("Baguette", "g", 263, 9, 56.1, 1.9, 3.3, [u("slice", 25), u("chunk", 50)]),
  // Gravy by kind. Granules are CoFID; the rest are the app's estimates from typical recipes.
  food("Gravy, from granules", "ml", 30, 0.3, 4.7, 1.2, 0.1, [u("drizzle", 30), u("ladle", 75), u("generous pour", 125, "generous pours")]),
  food("Gravy, homemade from meat juices", "ml", 60, 1.5, 4, 4.3, 0, [u("drizzle", 30), u("ladle", 75), u("generous pour", 125, "generous pours")]),
  food("Gravy, homemade, fat skimmed", "ml", 35, 1.5, 4, 1.2, 0, [u("drizzle", 30), u("ladle", 75), u("generous pour", 125, "generous pours")]),
  food("Onion gravy", "ml", 45, 1, 6, 2, 0.5, [u("drizzle", 30), u("ladle", 75), u("generous pour", 125, "generous pours")]),
  food("Red wine jus", "ml", 55, 1.5, 6, 2, 0.2, [u("drizzle", 30), u("ladle", 75), u("generous pour", 125, "generous pours")]),
  food("Gravy, restaurant or pub", "ml", 75, 1.5, 5, 5.5, 0.2, [u("drizzle", 30), u("ladle", 75), u("generous pour", 125, "generous pours")]),
  food("Tuna, tinned in water", "g", 109, 25, 0, 1, 0, [u("tin (145 g tin)", 102, "tins"), u("half a tin", 51, "half tins"), u("heaped tablespoon", 30)]),
  food("Tuna, tinned in sunflower oil, drained", "g", 159, 25.4, 0, 6.4, 0, [u("tin (145 g tin)", 112, "tins"), u("half a tin", 56, "half tins"), u("heaped tablespoon", 30)]),
  // A standard UK tin of sardines is 120 g with 4 or 5 fish, about 90 g once the oil is drained.
  food("Sardines, tinned in olive oil, drained", "g", 220, 23.3, 0, 14.1, 0, [u("tin (4 or 5 sardines)", 90, "tins"), u("sardine", 20), u("half a tin (2 sardines)", 45, "half tins")]),
  food("Sardines, tinned in tomato sauce", "g", 175, 18.5, 0.9, 10.8, 0, [u("tin (3 or 4 sardines, with the sauce)", 120, "tins"), u("sardine with sauce", 30, "sardines with sauce"), u("half a tin", 60, "half tins")]),
  food("Salmon, tinned, drained", "g", 138, 23.6, 0, 4.8, 0, [u("small tin (105 g)", 80, "small tins"), u("half a large tin (213 g tin)", 85, "halves of a large tin")]),
  food("Prawns, cooked", "g", 99, 24, 0.2, 0.3, 0, [u("handful", 80)]),
  food("Fish fingers, grilled", "g", 214, 15, 19, 9, 0.7, [u("fish finger", 28)]),
  food("Tofu, firm", "g", 144, 15, 3, 8.7, 2.3, [u("portion", 100)]),

  // Beans and pulses
  food("Baked beans", "g", 80, 4.7, 13, 0.4, 3.7, [u("half tin", 207, "half tins"), u("tablespoon", 40)]),
  food("Chickpeas, tinned, drained", "g", 120, 7, 17, 2.4, 6, [u("half tin", 120, "half tins"), u("tablespoon", 30)]),
  food("Kidney beans, tinned, drained", "g", 100, 7, 15, 0.5, 6, [u("half tin", 120, "half tins")]),
  food("Lentils, cooked", "g", 116, 9, 20, 0.4, 7.9, [u("portion", 150), u("tablespoon", 40)]),
  food("Hummus", "g", 280, 7, 13, 22, 6, [u("tablespoon", 30), u("dipping portion", 60), u("spread in a wrap or sandwich", 25, "spreads in a wrap or sandwich"), u("quarter of a 200 g pot", 50, "quarters of a 200 g pot"), u("half a 200 g pot", 100, "halves of a 200 g pot")]),
  // Reduced-fat houmous: the app's estimate from typical UK supermarket labels, about a third less fat.
  food("Hummus, reduced fat", "g", 220, 7.5, 13, 15, 6, [u("tablespoon", 30), u("dipping portion", 60), u("spread in a wrap or sandwich", 25, "spreads in a wrap or sandwich"), u("quarter of a 200 g pot", 50, "quarters of a 200 g pot"), u("half a 200 g pot", 100, "halves of a 200 g pot")]),

  // Carbohydrates
  food("White rice, cooked", "g", 130, 2.7, 28, 0.3, 0.4, [u("portion", 180), u("takeaway portion", 300), u("heaped tablespoon", 30)]),
  food("Brown rice, cooked", "g", 123, 2.7, 26, 1, 1.6, [u("portion", 180), u("takeaway portion", 300), u("heaped tablespoon", 30)]),
  food("Microwave rice, pouch", "g", 161, 4.1, 33.9, 1.9, 1.1, [u("half pouch", 125, "half pouches"), u("pouch", 250, "pouches"), u("portion", 180), u("heaped tablespoon", 30)]),
  food("Pilau rice", "g", 134, 2.5, 24.3, 3.7, 0.6, [u("portion", 180), u("takeaway portion", 300), u("heaped tablespoon", 30)]),
  food("Egg fried rice, takeaway", "g", 186, 4.3, 33.3, 4.9, 1.1, [u("portion", 180), u("takeaway portion", 300), u("heaped tablespoon", 30)]),
  food("Pasta, cooked", "g", 158, 5.8, 31, 0.9, 1.8, [u("portion", 180), u("bowl", 230), u("side portion", 120)]),
  food("Wholewheat pasta, cooked", "g", 134, 5.2, 27.5, 1.1, 4.2, [u("portion", 180), u("bowl", 230), u("side portion", 120)]),
  food("Fresh egg pasta, cooked", "g", 152, 5.8, 30.6, 1.6, 2, [u("portion", 180), u("bowl", 230), u("side portion", 120)]),
  // The app's estimate: dried pasta (CoFID 11-1129) with about a tablespoon of butter or oil per two portions.
  food("Pasta, cooked, with butter or oil", "g", 187, 5.4, 36.2, 3.4, 2.4, [u("portion", 180), u("bowl", 230), u("side portion", 120)]),
  food("Egg noodles, cooked", "g", 138, 4.5, 25, 2, 1.2, [u("portion", 180)]),
  food("Egg noodles, stir-fried", "g", 244, 5, 30.5, 12.2, 2, [u("portion", 180)]),
  food("Rice noodles, cooked", "g", 89, 1.9, 21.3, 0.2, 1.1, [u("portion", 180)]),
  food("Couscous, cooked", "g", 112, 3.8, 23, 0.2, 1.4, [u("portion", 150)]),
  food("Quinoa, cooked", "g", 120, 4.4, 21, 1.9, 2.8, [u("portion", 150)]),
  food("Potato, boiled", "g", 87, 1.9, 20, 0.1, 1.8, [u("medium potato", 175, "medium potatoes")]),
  food("Jacket potato", "g", 93, 2.5, 21, 0.1, 2.5, [u("medium potato", 220, "medium potatoes"), u("small potato", 150, "small potatoes"), u("large potato", 330, "large potatoes")]),
  // Jacket potato toppings. Beans and cheese, and tuna mayonnaise, are worked out from their parts
  // (half a tin of beans with 40 g of cheddar; a tin of tuna with a heaped tablespoon of mayonnaise).
  food("Baked beans and grated cheese", "g", 137, 8.4, 12.5, 6.3, 4.1, [u("usual topping", 240, "usual toppings")]),
  food("Tuna mayonnaise", "g", 226, 20.2, 0.3, 15.9, 0, [u("heaped tablespoon", 30), u("portion", 100)]),
  food("Coleslaw", "g", 173, 0.8, 6, 16.3, 1.2, [u("tablespoon", 20), u("side pot", 100, "side pots")]),
  food("Chilli con carne", "g", 120, 9.2, 4.4, 7.5, 1.1, [u("regular portion", 300), u("small portion", 225), u("ladle", 150)]),
  // Pies and pasties (CoFID 2021).
  food("Chicken pie, individual", "g", 288, 9, 24.6, 17.7, 1.7, [u("pie", 150), u("large pie", 230)]),
  food("Chicken and mushroom pie, homemade", "g", 202, 13.6, 14.3, 10.4, 1, [u("slice of a family pie", 200, "slices of a family pie"), u("large slice", 300)]),
  food("Steak pie, individual", "g", 292, 9.2, 25.5, 17.7, 2.1, [u("pie", 150), u("large pie", 230)]),
  food("Steak and kidney pie, homemade", "g", 243, 17, 15.3, 13.1, 1.2, [u("slice of a family pie", 200, "slices of a family pie"), u("large slice", 300)]),
  food("Pork pie", "g", 370, 9.9, 25.7, 26, 2.9, [u("individual pork pie", 140, "individual pork pies"), u("mini pork pie", 50, "mini pork pies"), u("slice of a large pork pie", 75, "slices of a large pork pie")]),
  food("Cottage pie", "g", 126, 6.3, 10.4, 6.3, 1.3, [u("portion", 300), u("small portion", 200), u("ready meal", 400, "ready meals")]),
  food("Shepherd's pie", "g", 107, 5.9, 9.5, 5.4, 0.9, [u("portion", 300), u("small portion", 200), u("ready meal", 400, "ready meals")]),
  food("Fish pie", "g", 124, 6.6, 14.4, 4.8, 2.1, [u("portion", 300), u("small portion", 200), u("ready meal", 400, "ready meals")]),
  food("Mince pie", "g", 377, 3.8, 60.7, 14.9, 2.6, [u("mince pie", 55)]),
  food("Apple pie", "g", 245, 3.8, 30.3, 12.9, 2.6, [u("slice", 110)]),
  food("Cornish pasty", "g", 278, 7, 24, 17.8, 2.9, [u("pasty", 200, "pasties"), u("large pasty", 280, "large pasties")]),
  food("New potatoes, boiled", "g", 68, 1.8, 14.9, 0.1, 1.8, [u("new potato", 40, "new potatoes"), u("portion", 175)]),
  food("Potato wedges, homemade", "g", 145, 2.9, 26.5, 3.8, 3, [u("wedge", 25), u("portion", 150)]),
  food("Mashed potato", "g", 100, 1.8, 15, 4, 1.2, [u("portion", 180), u("serving spoon", 90), u("heaped tablespoon", 45)]),
  // Other ways of making mash, worked out from boiled potato (CoFID 13-490) plus what goes in.
  food("Mashed potato, plain", "g", 74, 1.8, 17.5, 0.1, 1.6, [u("portion", 180), u("serving spoon", 90), u("heaped tablespoon", 45)]),
  food("Mashed potato, with milk", "g", 71, 2, 16, 0.3, 1.4, [u("portion", 180), u("serving spoon", 90), u("heaped tablespoon", 45)]),
  food("Mashed potato, with olive oil", "g", 124, 1.7, 16.5, 6.1, 1.5, [u("portion", 180), u("serving spoon", 90), u("heaped tablespoon", 45)]),
  food("Mashed potato, with butter and cream", "g", 192, 1.7, 14, 14.7, 1.3, [u("portion", 180), u("serving spoon", 90), u("heaped tablespoon", 45)]),
  // Polenta. Soft with water is CoFID 11-905. The others are the app's estimates built from it:
  // milk swaps the water for semi-skimmed; butter and Parmesan add 5 g of each per 100 g;
  // set slices are firmer (less water) and take up about 5 g of oil per 100 g when fried or grilled.
  food("Polenta, soft, made with water", "g", 68, 1.9, 15.2, 0.4, 1.7, [u("portion", 200), u("serving spoon", 100)]),
  food("Polenta, soft, made with semi-skimmed milk", "g", 106, 4.8, 19.1, 1.8, 1.7, [u("portion", 200), u("serving spoon", 100)]),
  food("Polenta, soft, with butter and Parmesan", "g", 118, 3.5, 13.7, 6, 1.5, [u("portion", 200), u("serving spoon", 100)]),
  food("Polenta, grilled or fried slices", "g", 135, 2.4, 20, 5.8, 2.1, [u("slice", 60), u("portion (3 slices)", 180, "portions")]),
  food("Polenta chips, baked", "g", 170, 3.5, 25, 6, 2.4, [u("side portion", 100), u("portion", 150)]),
  food("Polenta chips, fried", "g", 230, 3, 25, 13, 2.3, [u("side portion", 100), u("portion", 150)]),
  food("Polenta, dry (cornmeal)", "g", 368, 9.4, 73.1, 3.3, 2.2, [u("portion, dry", 60, "portions, dry")]),
  food("Oven chips", "g", 200, 3.2, 30, 7, 2.5, [u("side portion", 100), u("portion", 150), u("large portion", 250)]),
  // Ways of cooking chips and roast potatoes. Air-fried values are the app's estimates:
  // boiled potato (CoFID 13-490) losing about a fifth of its water, plus about 2 g of oil per 100 g.
  food("Chips, air-fried", "g", 130, 2.8, 26, 2.4, 2.6, [u("side portion", 100), u("portion", 150), u("large portion", 250)]),
  food("Chips, homemade, deep-fried", "g", 202, 3.6, 34.1, 6.7, 3.4, [u("side portion", 100), u("portion", 150), u("large portion", 250)]),
  food("Chip shop chips", "g", 214, 3.5, 33.2, 8.4, 3.2, [u("chip shop portion", 300), u("half portion", 150)]),
  food("Fast-food fries", "g", 290, 3.5, 39.7, 14.2, 3.8, [u("medium fries", 115, "medium fries"), u("small fries", 80, "small fries"), u("large fries", 150, "large fries")]),
  food("Roast potatoes", "g", 161, 2.6, 26.4, 5.7, 2.7, [u("roast potato", 50, "roast potatoes"), u("portion of 4", 200, "portions of 4")]),
  food("Roast potatoes, air-fried", "g", 111, 2.3, 21.9, 2.1, 2, [u("roast potato", 50, "roast potatoes"), u("portion of 4", 200, "portions of 4")]),
  food("Roast potatoes, in goose fat or lard", "g", 161, 2.6, 26.4, 5.7, 2.7, [u("roast potato", 50, "roast potatoes"), u("portion of 4", 200, "portions of 4")]),
  food("Roast potatoes, frozen, oven-cooked", "g", 157, 2.5, 23.4, 6.6, 3, [u("roast potato", 50, "roast potatoes"), u("portion of 4", 200, "portions of 4")]),
  food("Sweet potato, baked", "g", 90, 2, 21, 0.2, 3.3, [u("medium sweet potato", 150, "medium sweet potatoes")]),
  // Pizza: the kind sets the figures per 100 g, the size sets the weight (estimates for typical UK pizzas).
  food("Pizza, margherita", "g", 250, 11, 32, 9, 2, PIZZA),
  food("Pizza, pepperoni", "g", 280, 12.5, 30, 12, 2, PIZZA),
  food("Pizza, ham and mushroom", "g", 230, 12, 30, 7, 2, PIZZA),
  food("Pizza, ham and pineapple", "g", 260, 13.5, 34.4, 8.6, 2.5, PIZZA),
  food("Pizza, meat feast", "g", 255, 13.2, 29.1, 10.3, 2, PIZZA),
  food("Pizza, chicken", "g", 246, 13.4, 31.3, 8.3, 2.7, PIZZA),
  food("Pizza, vegetarian", "g", 216, 10.8, 29.6, 6.9, 3.1, PIZZA),
  food("Pizza, four cheese", "g", 285, 13.5, 30, 12.5, 1.8, PIZZA),
  food("Pizza, tuna", "g", 226, 13.3, 28, 7.5, 2, PIZZA),
  food("Pizza, BBQ chicken", "g", 245, 13.5, 33, 7.5, 2, PIZZA),
  food("Pizza, hot and spicy", "g", 265, 13, 29, 11, 2, PIZZA),
  food("Dough balls with garlic butter", "g", 330, 9, 45, 13, 2, [u("portion", 130), u("dough ball", 16)]),
  food("Garlic and herb dip", "g", 610, 1, 4, 65, 0, [u("pot", 28)]),
  food("Pizza, homemade", "g", 193, 3.3, 22.6, 10.6, 1.4, PIZZA),

  // Vegetables
  food("Broccoli", "g", 34, 2.8, 7, 0.4, 2.6, [u("floret", 15), u("5-a-day portion (about 6 florets)", 80, "5-a-day portions")]),
  food("Carrots", "g", 41, 0.9, 9.6, 0.2, 2.8, [u("medium carrot", 60), u("5-a-day portion", 80), u("heaped tablespoon, sliced", 27, "heaped tablespoons, sliced")]),
  food("Peas, boiled", "g", 79, 5.4, 14, 0.4, 5, [u("heaped tablespoon", 27), u("5-a-day portion (3 heaped tbsp)", 80, "5-a-day portions")]),
  food("Sweetcorn", "g", 86, 3.3, 19, 1.4, 2.7, [u("heaped tablespoon", 27), u("5-a-day portion (3 heaped tbsp)", 80, "5-a-day portions")]),
  food("Mushrooms", "g", 22, 3.1, 3.3, 0.3, 1, [u("mushroom", 15), u("handful (4)", 60, "handfuls (4)"), u("5-a-day portion", 80)]),
  food("Spinach", "g", 23, 2.9, 3.6, 0.4, 2.2, [u("handful", 30)]),
  // Everyday vegetables under their plain names, measured as served (CoFID values).
  food("Courgette", "g", 15, 1.3, 1.8, 0.3, 0.8, [u("slice", 10), u("half courgette", 100), u("courgette", 200)]),
  food("Aubergine", "g", 14, 0.7, 1.8, 0.5, 1.8, [u("slice", 25), u("half aubergine", 125), u("aubergine", 250)]),
  food("Corn on the cob", "g", 67, 3.6, 9.5, 1.9, 5.1, [u("cob", 100), u("half cob", 50, "half cobs"), u("mini cob", 30)]),
  food("Leeks", "g", 16, 1.2, 2.5, 0.2, 1.9, [u("half leek", 75, "half leeks"), u("leek", 150), u("5-a-day portion", 80)]),
  food("Green beans", "g", 26, 2.1, 4, 0.3, 4.1, [u("handful", 40), u("5-a-day portion", 80)]),
  food("Tenderstem broccoli", "g", 34, 4.1, 3.5, 0.5, 3.8, [u("stem", 15), u("5-a-day portion (5 stems)", 80, "5-a-day portions")]),
  food("Parsnip", "g", 66, 1.2, 14.7, 0.7, 2.6, [u("parsnip", 120), u("half parsnip", 60, "half parsnips")]),
  food("Cabbage", "g", 17, 1.1, 2.8, 0.2, 2.2, [u("serving spoon", 40), u("5-a-day portion (2 serving spoons)", 80, "5-a-day portions")]),
  food("Lettuce", "g", 11, 1.2, 1.4, 0.1, 1.5, [u("leaf", 10), u("handful", 30)]),
  food("Pak choi", "g", 14, 1.5, 1.9, 0.1, 2, [u("head", 100), u("half head", 50, "half heads")]),
  food("Beansprouts", "g", 31, 2.9, 4, 0.5, 1.5, [u("handful", 40), u("5-a-day portion", 80)]),
  food("Edamame beans", "g", 142, 12.2, 6.5, 7.6, 5.9, [u("handful", 40), u("5-a-day portion", 80)]),
  food("Tomato", "g", 18, 0.9, 3.9, 0.2, 1.2, [u("medium tomato", 85, "medium tomatoes"), u("5-a-day portion", 80)]),
  food("Cherry tomatoes", "g", 22, 1.1, 3.6, 0.5, 1.3, [u("cherry tomato", 15, "cherry tomatoes"), u("5-a-day portion", 80)]),
  // Salad vegetables by the slice or piece people actually use (CoFID values below).
  food("Cucumber", "g", 14, 1, 1.2, 0.6, 0.7, [u("slice", 7), u("few slices (5)", 35, "few slices (5)"), u("5-a-day portion", 80), u("half cucumber", 160, "half cucumbers")]),
  food("Red pepper", "g", 21, 0.8, 4.3, 0.2, 2.2, [u("slice", 10), u("half pepper", 80, "half peppers"), u("whole pepper", 160, "whole peppers")]),
  food("Green pepper", "g", 15, 0.8, 2.6, 0.3, 1.6, [u("slice", 10), u("half pepper", 80, "half peppers"), u("whole pepper", 160, "whole peppers")]),
  food("Celery", "g", 9, 0.5, 1.4, 0.1, 1.5, [u("stick", 40), u("5-a-day portion (2 sticks)", 80, "5-a-day portions (2 sticks)")]),
  food("Radishes", "g", 12, 0.7, 1.4, 0.4, 1.1, [u("radish", 8, "radishes"), u("5-a-day portion (10)", 80, "5-a-day portions (10)")]),
  food("Spring onions", "g", 23, 2, 3, 0.5, 1.5, [u("spring onion", 15), u("tablespoon, chopped", 6, "tablespoons, chopped")]),
  food("Onion", "g", 40, 1.1, 9.3, 0.1, 1.7, [u("medium onion", 150)]),
  food("Mixed salad leaves", "g", 17, 1.3, 3, 0.2, 1.5, [u("handful", 30), u("bowl", 80)]),
  food("Avocado", "g", 160, 2, 8.5, 15, 6.7, [u("half", 70, "halves"), u("whole avocado", 140, "whole avocados")]),

  // Fruit
  food("Banana", "g", 89, 1.1, 23, 0.3, 2.6, [u("medium banana", 110)]),
  food("Apple", "g", 52, 0.3, 14, 0.2, 2.4, [u("medium apple", 150)]),
  food("Orange", "g", 47, 0.9, 12, 0.1, 2.4, [u("medium orange", 130)]),
  food("Grapes", "g", 69, 0.7, 18, 0.2, 0.9, [u("handful", 80)]),
  food("Strawberries", "g", 32, 0.7, 7.7, 0.3, 2, [u("handful", 80)]),
  food("Blueberries", "g", 57, 0.7, 14, 0.3, 2.4, [u("handful", 80)]),
  // More fruit, CoFID 2021 (clementines, satsumas, tangerines and mandarins are CoFID 'easy peelers').
  food("Clementine (easy peeler)", "g", 41, 0.7, 9.6, 0.2, 1.5, [u("clementine", 60), u("small clementine", 45)]),
  food("Blood orange", "g", 47, 0.9, 12, 0.1, 2.4, [u("medium orange", 130)]),
  food("Satsuma", "g", 41, 0.7, 9.6, 0.2, 1.5, [u("satsuma", 70)]),
  food("Tangerine", "g", 41, 0.7, 9.6, 0.2, 1.5, [u("tangerine", 70)]),
  food("Mandarin", "g", 41, 0.7, 9.6, 0.2, 1.5, [u("mandarin", 70)]),
  food("Pear", "g", 44, 0.3, 11.3, 0.1, 2.7, [u("medium pear", 160)]),
  food("Plum", "g", 41, 0.6, 9.7, 0.3, 1.3, [u("plum", 55)]),
  food("Apricot", "g", 31, 0.9, 7.2, 0.1, 1.7, [u("apricot", 40)]),
  food("Cherries", "g", 63, 1.2, 14.6, 0.4, 1.9, [u("handful (about 12)", 80, "handfuls (about 12)"), u("cherry", 7, "cherries")]),
  food("Raspberries", "g", 25, 0.8, 5.1, 0.3, 3.7, [u("handful", 80)]),
  food("Blackberries", "g", 27, 1.1, 5.6, 0.2, 3.4, [u("handful", 80)]),
  food("Peach", "g", 33, 1.0, 7.6, 0.1, 1.5, [u("medium peach", 130, "medium peaches")]),
  food("Nectarine", "g", 43, 1.0, 9.8, 0.3, 1.3, [u("nectarine", 130)]),
  food("Pineapple", "g", 45, 0.5, 11.4, 0.1, 1.2, [u("handful of chunks", 80, "handfuls of chunks"), u("slice", 80)]),
  food("Mango", "g", 48, 0.7, 10.7, 0.6, 1.1, [u("handful of chunks", 80, "handfuls of chunks"), u("half mango", 150, "half mangoes")]),
  food("Melon", "g", 24, 0.5, 5.5, 0.1, 1.3, [u("slice", 150)]),
  food("Watermelon", "g", 31, 0.5, 7.1, 0.3, 0.1, [u("slice", 200)]),
  food("Kiwi fruit", "g", 44, 0.8, 8.6, 0.9, 2.7, [u("kiwi", 60)]),
  food("Fig", "g", 43, 1.3, 9.5, 0.3, 1.5, [u("fig", 55)]),
  food("Grapefruit", "g", 34, 0.9, 6.9, 0.5, 0.9, [u("half grapefruit", 130, "half grapefruits")]),
  food("Pomegranate seeds", "g", 51, 1.3, 11.8, 0.2, 3.4, [u("tablespoon", 15), u("handful", 80)]),
  food("Passion fruit", "g", 36, 2.6, 5.8, 0.4, 3.3, [u("passion fruit", 18, "passion fruits")]),
  food("Lychees", "g", 58, 0.9, 14.3, 0.1, 0.7, [u("lychee", 15)]),
  food("Sharon fruit (persimmon)", "g", 73, 0.8, 18.6, 0.0, 1.6, [u("fruit", 110)]),
  // Not in CoFID: typical label values, estimates.
  food("Dragon fruit", "g", 60, 1.2, 13, 0.4, 3, [u("half", 100, "halves")]),
  food("Mixed berries, frozen", "g", 35, 1, 7, 0.3, 4, [u("handful", 80)]),
  food("Dried mango", "g", 320, 2.5, 78, 1, 2.4, [u("handful", 30)]),
  food("Dried cranberries", "g", 325, 0.1, 82, 1.4, 5.7, [u("handful", 30), u("tablespoon", 10)]),
  food("Goji berries", "g", 349, 14, 77, 0.4, 13, [u("tablespoon", 10)]),
  food("Banana chips", "g", 520, 2.3, 58, 34, 7.7, [u("handful", 30)]),

  // Snacks and treats
  food("Almonds", "g", 579, 21, 22, 50, 12.5, [u("handful", 30)]),
  food("Mixed nuts", "g", 607, 20, 13, 53, 7, [u("handful", 30)]),
  food("Crisps, ready salted", "g", 530, 6, 53, 32, 4, [u("bag", 35), u("multipack bag", 25), u("sharing bag", 150)]),
  food("Digestive biscuit", "g", 480, 7, 63, 21, 3.5, [u("biscuit", 15)]),
  // Cookies by kind: they differ more in size than in recipe. Packet and bakery chocolate chip are
  // CoFID 2021; the rest are averages of typical labels.
  food("Chocolate chip cookies, packet", "g", 471, 5.4, 60, 24.9, 3, [u("cookie", 11), u("large packet cookie", 17, "large packet cookies")]),
  food("Chocolate chip cookie, bakery", "g", 440, 5.2, 60.6, 21.3, 2.5, [u("cookie", 60), u("giant cookie", 90, "giant cookies")]),
  food("Double chocolate cookie, bakery", "g", 460, 5.5, 58, 23, 3.5, [u("cookie", 60), u("giant cookie", 90, "giant cookies")]),
  food("White chocolate and macadamia cookie", "g", 490, 5.5, 56, 27, 2, [u("cookie", 60), u("giant cookie", 90, "giant cookies")]),
  food("Oat and raisin cookie", "g", 430, 5.5, 64, 17, 3.5, [u("cookie", 50), u("small cookie", 20, "small cookies")]),
  food("Soft-baked cookie", "g", 450, 5, 60, 21, 2, [u("cookie", 40)]),
  food("Cookie, homemade", "g", 470, 5.5, 60, 23, 2, [u("cookie", 35), u("large cookie", 60, "large cookies")]),
  food("Milk chocolate", "g", 530, 7.5, 57, 30, 2, [u("standard bar", 45), u("square", 6)]),
  // KitKat: typical UK label values per 100 g (an estimate; the barcode gives the exact pack). Sizes are the usual UK bars.
  food("KitKat", "g", 507, 6.5, 61, 26, 1.5, [u("2-finger bar", 21), u("4-finger bar", 42), u("Chunky", 40, "Chunky bars"), u("Chunky Duo", 64, "Chunky Duo packs"), u("single finger", 10.5)]),
  food("Plain (dark) chocolate", "g", 598, 7.8, 46, 43, 11, [u("square", 10)]),
  food("Protein bar", "g", 360, 30, 35, 12, 8, [u("bar", 60)]),
  food("Rice cakes", "g", 380, 8, 80, 3, 3, [u("rice cake", 8)]),
  food("Whey protein powder", "g", 380, 75, 8, 6, 0, [u("scoop", 30)]),

  // Sauces and extras
  food("Olive oil", "g", 899, 0, 0, 99.9, 0, [u("tablespoon", 14), u("teaspoon", 5)]),
  food("Mayonnaise", "g", 680, 1, 1.3, 75, 0, [u("tablespoon", 15)]),
  // Not in CoFID 2021: typical UK supermarket label values.
  food("Caesar dressing", "g", 430, 2.5, 4, 44, 0.2, [u("tablespoon", 15)]),
  food("Vinaigrette", "g", 335, 0.3, 11.7, 32.2, 0.5, [u("tablespoon", 15)]),
  food("Oil and lemon dressing", "g", 652, 0.1, 3.4, 72.4, 0.1, [u("tablespoon", 15)]),
  food("Fat-free dressing", "g", 33, 0.1, 8.7, 0, 0.5, [u("tablespoon", 15)]),
  food("Salad cream", "g", 326, 1.5, 21.2, 26.7, 0.5, [u("tablespoon", 15)]),
  food("Yogurt dressing", "g", 72, 5.3, 7.1, 2.7, 0.1, [u("tablespoon", 15)]),
  // The app's estimate from typical UK labels.
  food("Balsamic glaze", "g", 250, 0.5, 55, 0, 0, [u("tablespoon", 15), u("drizzle", 5)]),
  food("Sweet chilli sauce", "g", 220, 0.4, 52, 0.3, 1, [u("tablespoon", 15)]),
  food("Soy sauce", "ml", 79, 3, 17.9, 0, 0, [u("tablespoon", 15), u("teaspoon", 5), u("dash", 2, "dashes")]),
  food("Sesame oil", "g", 898, 0.2, 0, 99.7, 0, [u("teaspoon", 5), u("tablespoon", 14)]),
  // Chilli oil or chilli crisp: an average of label values.
  food("Chilli oil or chilli crisp", "g", 830, 1, 5, 90, 1, [u("teaspoon", 5), u("tablespoon", 15)]),
  food("Sriracha", "g", 105, 1.9, 22, 0.9, 1.5, [u("teaspoon", 5), u("tablespoon", 15)]),
  food("Tomato ketchup", "g", 100, 1.2, 23, 0.1, 0.9, [u("tablespoon", 15)]),
  food("Sugar", "g", 400, 0, 100, 0, 0, [u("teaspoon", 4)]),
  food("Tomato soup, cream of", "g", 57, 0.9, 6.7, 3, 0.5, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)"), u("half tin", 200, "half tins")]),
  // Chicken broth by how it's made. Ready-made stock is CoFID; the rest are the app's estimates
  // (typical stock-cube and bone-broth labels; homemade with the fat skimmed off or left in).
  food("Chicken broth, stock cube or pot", "ml", 7, 0.3, 0.6, 0.3, 0, [u("mug", 250), u("bowl", 300), u("cup", 200)]),
  food("Chicken stock, ready-made", "ml", 12, 2.3, 0.2, 0.2, 0.3, [u("mug", 250), u("bowl", 300), u("cup", 200)]),
  food("Chicken bone broth, shop-bought", "ml", 30, 6.5, 0.5, 0.4, 0, [u("mug", 250), u("bowl", 300), u("cup", 200)]),
  food("Chicken broth, homemade, fat skimmed", "ml", 15, 2.5, 0.5, 0.4, 0, [u("mug", 250), u("bowl", 300), u("cup", 200)]),
  food("Chicken broth, homemade, fat left in", "ml", 40, 3, 0.5, 3, 0, [u("mug", 250), u("bowl", 300), u("cup", 200)]),

  // Newer and international foods not in CoFID 2021: typical UK label or recipe values (estimates).
  food("Kimchi", "g", 25, 1.6, 3.5, 0.4, 2.0, [u("tablespoon", 20), u("side portion", 50)]),
  food("Kombucha", "ml", 18, 0, 4.2, 0, 0, [u("can", 250), u("bottle", 330)]),
  food("Kefir, milk drink", "ml", 50, 3.4, 4.4, 1.8, 0, [u("glass", 250), u("small bottle", 330, "small bottles")]),
  food("Skyr, natural", "g", 63, 11, 4, 0.2, 0, [u("heaped tablespoon", 30), u("small bowl", 150), u("pot", 125)]),
  food("Sourdough bread", "g", 240, 9, 46, 1.5, 3, [u("slice", 50)]),
  food("Brioche bun", "g", 340, 8.5, 50, 11, 2, [u("bun", 50)]),
  food("Focaccia", "g", 290, 7.5, 42, 10, 2.2, [u("slice", 70)]),
  food("Chia seeds", "g", 486, 17, 8, 31, 34, [u("tablespoon", 12)]),
  food("Almond butter", "g", 620, 24, 6, 55, 8, [u("tablespoon", 15)]),
  food("Cashew butter", "g", 600, 18, 23, 49, 3, [u("tablespoon", 15)]),
  food("Labneh", "g", 170, 6, 4, 14, 0, [u("tablespoon", 30)]),
  food("Miso paste", "g", 200, 12, 26, 6, 5, [u("tablespoon", 18)]),
  food("Miso soup", "ml", 25, 2, 2.5, 0.8, 0.5, [u("bowl", 250)]),
  // Soups: CoFID 2021 where listed, else typical UK labels (estimates). A bowl is about 300 g, a tin 400 g.
  food("Carrot and coriander soup", "g", 45, 0.9, 4.7, 2.6, 1.0, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Leek and potato soup", "g", 56, 1.5, 6.2, 2.2, 0.8, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Pea and ham soup", "g", 73, 4.1, 9.8, 2.2, 1.4, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Minestrone soup", "g", 31, 1.1, 6.6, 0.2, 0.9, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Lentil soup", "g", 46, 3.1, 8.5, 0.2, 1.2, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Cream of chicken soup", "g", 58, 1.7, 4.5, 3.8, 0, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Mushroom soup", "g", 48, 1.5, 4.9, 2.7, 0.3, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Vegetable soup", "g", 55, 1.0, 3.7, 4.2, 0.9, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("French onion soup", "g", 41, 0.9, 5.0, 2.2, 1.3, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Broccoli and stilton soup", "g", 51, 2.3, 3.8, 3.1, 0, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Chicken noodle soup", "g", 19, 1.0, 3.2, 0.3, 0.2, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Beetroot soup", "g", 45, 1.3, 6.5, 1.3, 1.6, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Butternut squash soup", "g", 45, 0.9, 6.5, 1.6, 1.2, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Scotch broth", "g", 50, 2.0, 7.0, 1.4, 1.2, [u("bowl", 300), u("mug", 250), u("tin (400 g)", 400, "tins (400 g)")]),
  food("Seitan", "g", 120, 25, 4, 1.5, 0.5, [u("portion", 100)]),
  food("Gnocchi, potato", "g", 155, 3.6, 33, 0.3, 1.8, [u("portion", 200), u("large portion", 300)]),
  food("Overnight oats, made with milk", "g", 120, 5.5, 17, 3, 2, [u("pot", 250)]),
  food("Acai bowl", "g", 110, 1.5, 19, 3.5, 3, [u("bowl", 350)]),
  food("Gyoza, pork, pan-fried", "g", 220, 9, 25, 9, 1.5, [u("gyoza", 25), u("portion of 5", 125, "portions of 5")]),
  food("Bao bun, pork belly", "g", 250, 9, 32, 9, 1.2, [u("bao", 90, "bao")]),
  food("Burrito, chicken", "g", 180, 9, 22, 6, 2.5, [u("burrito", 450)]),
  food("Nachos with cheese", "g", 300, 9, 30, 16, 3, [u("portion", 200), u("sharing plate", 400)]),
  food("Ramen, pork, restaurant", "g", 86, 5, 10, 3, 0.6, [u("bowl", 700)]),
  food("Pho, beef", "g", 55, 4, 6.5, 1.3, 0.4, [u("bowl", 700)]),
  food("Pad thai, chicken", "g", 170, 8, 21, 6, 1.2, [u("plate", 400)]),
  food("Katsu curry, chicken, with rice", "g", 165, 7.5, 22, 5.5, 1.3, [u("portion", 500)]),
  food("Poke bowl, salmon", "g", 150, 8, 18, 5, 1.5, [u("bowl", 450)]),
  food("Bibimbap", "g", 130, 6, 18, 4, 1.8, [u("bowl", 500)]),

  // More dishes and products not in CoFID 2021: typical UK label or recipe values (estimates).
  food("Udon noodles, cooked", "g", 130, 3.5, 27, 0.5, 1.2, [u("straight-to-wok pack", 150, "straight-to-wok packs"), u("portion", 200)]),
  food("Soba noodles, cooked", "g", 113, 5, 22, 0.3, 1.5, [u("portion", 180)]),
  food("Glass noodles, cooked", "g", 85, 0.1, 21, 0, 0.5, [u("portion", 150)]),
  food("Instant noodles, made up", "g", 150, 3.5, 20, 6, 1, [u("pack", 290)]),
  food("Singapore noodles, takeaway", "g", 160, 7, 20, 6, 1.5, [u("portion", 400)]),
  food("Crispy chilli beef, takeaway", "g", 280, 12, 30, 12.5, 1, [u("portion", 300)]),
  food("Salt and pepper chicken, takeaway", "g", 230, 18, 14, 11, 1, [u("portion", 300)]),
  food("Kung pao chicken, takeaway", "g", 150, 13, 9, 7, 1.5, [u("portion", 350)]),
  food("Char siu pork", "g", 210, 22, 12, 8, 0.3, [u("portion", 250)]),
  food("Beef in oyster sauce, takeaway", "g", 120, 12, 6, 5.5, 1, [u("portion", 350)]),
  food("Special fried rice, takeaway", "g", 190, 7, 28, 5.5, 1, [u("portion", 300)]),
  food("Salt and pepper chips", "g", 230, 3, 28, 12, 2.5, [u("portion", 200)]),
  food("Crispy seaweed, takeaway", "g", 430, 4, 25, 35, 5, [u("portion", 40)]),
  food("Chinese curry sauce, takeaway", "g", 100, 1.5, 10, 6, 1, [u("portion", 150)]),
  food("Pad see ew", "g", 175, 7, 24, 6, 1, [u("plate", 400)]),
  food("Orzo, cooked", "g", 150, 5.5, 30, 0.8, 1.6, [u("portion", 180)]),
  food("Tortellini, cheese, cooked", "g", 180, 8, 27, 5, 2, [u("portion", 200)]),
  food("Chicken nuggets", "g", 250, 15, 18, 13, 1, [u("nugget", 18), u("portion of 6", 108, "portions of 6")]),
  food("Chicken kiev, baked", "g", 245, 14, 14, 15, 1, [u("kiev", 130)]),
  food("Fish cake, baked", "g", 190, 9, 20, 8, 1.3, [u("fish cake", 90)]),
  food("Hash brown, baked", "g", 200, 2, 25, 10, 2.5, [u("hash brown", 45)]),
  food("Teacake, toasted", "g", 300, 8, 52, 6, 2.5, [u("teacake", 70)]),
  // Cakes (CoFID 2021, or typical labels where marked). A café slice is about half as big again as a home one.
  food("Chocolate cake", "g", 413, 4.5, 48.6, 23.7, 2.9, [u("slice", 75), u("café slice", 120)]),
  food("Victoria sponge", "g", 390, 4, 53, 18, 1, [u("slice", 70), u("café slice", 110)]), // typical label
  food("Carrot cake", "g", 374, 4.2, 46.8, 20.2, 1.9, [u("slice", 90), u("café slice", 140)]),
  food("Lemon drizzle cake", "g", 380, 4.5, 52, 17, 0.8, [u("slice", 65), u("café slice", 100)]), // typical label
  food("Coffee and walnut cake", "g", 420, 5, 48, 23, 1.2, [u("slice", 80), u("café slice", 120)]), // typical label
  food("Fruit cake", "g", 334, 4.5, 55.2, 12.1, 3, [u("slice", 70)]),
  food("Chocolate brownie", "g", 506, 6.2, 54.3, 30.8, 1.7, [u("brownie", 60), u("small square", 30)]),
  food("Cheesecake", "g", 325, 6.2, 25.4, 22.8, 0.6, [u("slice", 100)]),
  food("Muffin, chocolate", "g", 436, 5.5, 49.5, 25.4, 1, [u("muffin", 110), u("mini muffin", 25)]),
  food("Muffin, blueberry", "g", 375, 5, 47.8, 19.5, 1.8, [u("muffin", 110), u("mini muffin", 25)]),
  // Crackers and savoury biscuits (CoFID 2021, or typical labels where marked).
  food("Cream crackers", "g", 445, 8.9, 69.7, 16.4, 3.9, [u("cracker", 8)]),
  food("Oatcakes", "g", 453, 9.3, 62.8, 20, 9.4, [u("oatcake", 10)]),
  food("Water biscuits", "g", 410, 10, 76, 7, 3.5, [u("biscuit", 6)]), // typical label
  food("Rye crispbread", "g", 284, 8.6, 63.4, 1.4, 20, [u("crispbread", 10)]),
  food("Butter crackers", "g", 490, 7, 60, 24, 2.5, [u("cracker", 3.5)]), // typical label
  food("Cheese straws", "g", 510, 14.1, 48.3, 30.3, 2.5, [u("straw", 8)]),
  food("Cheese-flavoured crackers", "g", 520, 11, 53, 28, 2.5, [u("small bag", 25, "small bags"), u("handful", 20)]), // typical label
  food("Millionaire's shortbread", "g", 480, 4.5, 58, 26, 1, [u("piece", 55)]),
  food("Panna cotta", "g", 230, 3, 20, 15, 0, [u("pot", 100)]),
  food("Creme brulee", "g", 300, 4, 22, 22, 0, [u("ramekin", 100)]),
  food("Pretzel, soft", "g", 340, 9, 68, 3, 2.5, [u("pretzel", 115)]),
  food("Pretzels, crunchy snack", "g", 380, 10, 77, 3, 3, [u("bag", 30)]),
  food("Protein shake, ready to drink", "ml", 60, 7.5, 4.5, 1.4, 0.3, [u("bottle", 330)]),
  // Chicken wraps, the app's estimates per wrap. Homemade, light: 62 g wholemeal tortilla, 100 g grilled
  // chicken breast, salad and a yogurt sauce. With cheese and mayo: white tortilla, 25 g Cheddar, 15 g mayonnaise.
  food("Chicken wrap, homemade, light", "g", 146, 15, 13.7, 3.5, 2, [u("wrap", 250)]),
  food("Chicken wrap, homemade, with cheese and mayo", "g", 210, 16.2, 12.7, 10.5, 1.1, [u("wrap", 260)]),
  food("Chicken wrap, shop-bought", "g", 205, 11, 22, 8, 2, [u("wrap", 220)]),
  food("Chicken wrap, fast-food, crispy", "g", 250, 11, 25, 12, 1.5, [u("wrap", 200)]),
  food("Shawarma wrap, chicken", "g", 215, 12, 22, 9, 1.8, [u("wrap", 350)]),
  food("Quesadilla, chicken and cheese", "g", 270, 14, 24, 13, 1.6, [u("quesadilla", 250)]),
  food("Tacos, beef", "g", 210, 10, 17, 11, 2.5, [u("taco", 90)]),
  food("Paella, seafood", "g", 145, 8, 19, 4, 1, [u("portion", 350)]),
  food("Salsa, tomato", "g", 35, 1.3, 6.5, 0.3, 1.5, [u("tablespoon", 15)]),
  food("Sashimi, salmon", "g", 200, 20, 0, 13, 0, [u("slice", 15), u("portion", 100)]),
  food("Tempura prawns", "g", 240, 12, 20, 12, 1, [u("piece", 25)]),
  food("Teriyaki chicken", "g", 160, 18, 8, 6, 0.3, [u("portion", 200)]),
  food("Dim sum, steamed dumplings", "g", 190, 8, 24, 7, 1, [u("piece", 25)]),
  food("Wontons, fried", "g", 290, 9, 26, 16, 1.2, [u("piece", 20)]),
  food("Laksa, chicken", "g", 110, 5.5, 8, 6, 0.8, [u("bowl", 600)]),
  food("Massaman curry, chicken", "g", 160, 9, 8, 10, 1.5, [u("portion", 350)]),
  food("Chicken tikka masala", "g", 156, 12.4, 4.9, 9.8, 1.4, [u("portion", 300)]),
  food("Chicken korma", "g", 127, 14.6, 4.6, 5.1, 0.7, [u("portion", 300)]),
  food("Chicken balti", "g", 105, 10.5, 4.8, 5, 2, [u("portion", 300)]),
  food("Chicken vindaloo", "g", 192, 18.5, 2.6, 12.5, 0.7, [u("portion", 300)]),
  food("Lamb rogan josh", "g", 149, 14.4, 3.9, 9.1, 1.8, [u("portion", 300)]),
  food("Lamb vindaloo", "g", 199, 19.8, 2.7, 12.9, 0.9, [u("portion", 300)]),
  food("Chicken biryani", "g", 163, 8.5, 16.6, 7.4, 1.2, [u("portion", 350)]),
  food("Thai green curry, chicken", "g", 119, 8.8, 1.5, 8.7, 2.6, [u("portion", 300)]),
  food("Prawn madras", "g", 115, 7.8, 2.5, 8.3, 2.4, [u("portion", 300)]),
  food("Prawn bhuna", "g", 120, 8.6, 1.8, 8.7, 2.5, [u("portion", 300)]),
  food("Beef curry", "g", 209, 17.7, 1.2, 15.4, 0.1, [u("portion", 300)]),
  food("Chicken curry", "g", 145, 11.7, 2.5, 9.8, 2.2, [u("portion", 300)]),
  food("Red lentil dhal", "g", 173, 7.6, 19.2, 7.9, 1.9, [u("portion", 300)]),
  food("Chickpea curry (chana masala)", "g", 112, 5.6, 12.4, 4.9, 2.9, [u("portion", 300)]),
  food("Vegetable curry", "g", 90, 2.5, 7.2, 6.1, 0, [u("portion", 300)]),
  food("Bombay potatoes", "g", 118, 1.8, 13.8, 6.7, 1.9, [u("portion", 225)]),
  food("Chicken jalfrezi", "g", 110, 12.5, 5, 4.5, 1.5, [u("portion", 300)]),
  food("Chicken madras", "g", 135, 13, 4.5, 7, 1.5, [u("portion", 300)]),
  food("Butter chicken", "g", 165, 12, 6, 10.5, 1, [u("portion", 300)]),
  food("Chicken bhuna", "g", 125, 13, 4, 6.5, 1.5, [u("portion", 300)]),
  food("Thai red curry, chicken", "g", 125, 9.5, 4.5, 7.5, 1.5, [u("portion", 300)]),
  food("Jerk chicken", "g", 190, 25, 3, 9, 0.5, [u("portion", 200)]),
  food("Jollof rice", "g", 150, 3, 25, 4, 1, [u("portion", 250)]),
  food("Peri peri chicken", "g", 200, 27, 1, 10, 0.2, [u("quarter chicken", 200, "quarter chickens")]),
  food("Pulled pork, barbecue", "g", 200, 20, 10, 9, 0.5, [u("portion", 150)]),
  food("Onion rings, battered", "g", 290, 4, 32, 16, 2.5, [u("portion", 100)]),
  food("Mozzarella sticks", "g", 310, 13, 25, 18, 1.2, [u("stick", 30)]),
  food("Crepe, plain", "g", 190, 6, 25, 7, 0.8, [u("crepe", 60)]),
  food("French toast", "g", 230, 8, 25, 11, 1, [u("slice", 80)]),
  food("Eggs benedict", "g", 230, 11, 12, 16, 0.6, [u("half", 140, "halves"), u("portion of 2", 280, "portions of 2")]),
  food("Shakshuka", "g", 100, 6, 6, 6, 1.8, [u("portion", 300)]),
  food("Frittata", "g", 160, 10, 4, 12, 0.8, [u("slice", 150)]),
  food("Frozen yogurt", "g", 130, 3.5, 24, 2.5, 0, [u("portion", 100)]),
  food("Chai latte, semi-skimmed milk", "ml", 57, 2.8, 9.5, 1.4, 0, [u("medium 12 oz cup", 340), u("small 8 oz cup", 230), u("large 16 oz cup", 450)]),
  food("Matcha latte, semi-skimmed milk", "ml", 48, 3.3, 5.8, 1.6, 0.1, [u("medium 12 oz cup", 340), u("small 8 oz cup", 230), u("large 16 oz cup", 450)]),
  food("Iced latte, semi-skimmed milk", "ml", 35, 2.4, 3.4, 1.2, 0, [u("medium 12 oz cup", 340), u("large 16 oz cup", 450)]),
  food("Coconut water", "ml", 19, 0.2, 4.5, 0, 0, [u("carton", 330)]),
  food("Protein yoghurt, fat free", "g", 60, 10, 4.5, 0.2, 0, [u("pot", 200)]),
  food("Beans on toast", "g", 105, 4.8, 18, 1.3, 3.6, [u("slice with half a tin", 240, "slices with half a tin")]),
  food("Avocado toast", "g", 193, 5, 21, 10, 4.7, [u("slice", 120)]),

  // Coated nuts and fruit, not in CoFID 2021: typical UK label values (estimates).
  food("Chocolate almonds, milk chocolate", "g", 540, 11, 40, 37, 5, [u("handful", 30), u("small bag", 40)]),
  food("Chocolate almonds, dark chocolate", "g", 560, 11, 32, 42, 8, [u("handful", 30), u("small bag", 40)]),
  food("Chocolate peanuts", "g", 520, 13, 44, 33, 3.5, [u("handful", 30), u("small bag", 40)]),
  food("Chocolate raisins", "g", 420, 4.5, 64, 16, 2.5, [u("handful", 30), u("small bag", 40)]),
  food("Yogurt-coated raisins", "g", 440, 3, 70, 17, 1.5, [u("handful", 30), u("small bag", 40)]),

  // Drinks
  food("Tea with semi-skimmed milk", "ml", 7, 0.5, 0.7, 0.2, 0, [u("mug", 250), u("teacup", 180)]),
  food("Coffee with semi-skimmed milk", "ml", 20, 1.3, 1.9, 0.7, 0, [u("mug", 250), u("teacup", 180)]),
  food("Filter coffee with semi-skimmed milk", "ml", 20, 1.3, 1.9, 0.7, 0, [u("mug", 250)]),
  food("Decaf coffee with semi-skimmed milk", "ml", 20, 1.3, 1.9, 0.7, 0, [u("mug", 250)]),
  food("Orange juice", "ml", 45, 0.7, 10, 0.2, 0.2, [u("glass", 150)]),
  food("Cola", "ml", 42, 0, 10.6, 0, 0, [u("can", 330)]),
  food("Diet cola", "ml", 0.4, 0, 0, 0, 0, [u("can", 330)]),
  food("Energy drink", "ml", 45, 0, 11, 0, 0, [u("can", 250), u("large can", 500)]),
  food("Beer, bitter", "ml", 43, 0.5, 3.6, 0, 0, [u("pint", 568), u("bottle", 330)]),
  food("Red wine", "ml", 85, 0.1, 2.6, 0, 0, [u("medium glass", 175), u("large glass", 250), u("bottle", 750)]),
  food("White wine", "ml", 82, 0.1, 2.6, 0, 0, [u("medium glass", 175), u("large glass", 250), u("bottle", 750)]),
  food("Spirits, 40%", "ml", 222, 0, 0, 0, 0, [u("single", 25), u("double", 50)]),
  // Alcohol-free and soft drinks not in CoFID 2021: typical UK label values (estimates). UK 'alcohol-free' means 0.05% ABV or less, so no alcohol units are counted.
  food("Alcohol-free sparkling wine", "ml", 18, 0.1, 4.2, 0, 0, [u("flute", 125), u("bottle", 750)]),
  food("Alcohol-free white wine", "ml", 20, 0.1, 4.5, 0, 0, [u("medium glass", 175), u("bottle", 750)]),
  food("Alcohol-free red wine", "ml", 22, 0.1, 5, 0, 0, [u("medium glass", 175), u("bottle", 750)]),
  food("Alcohol-free rosé wine", "ml", 20, 0.1, 4.5, 0, 0, [u("medium glass", 175), u("bottle", 750)]),
  food("Alcohol-free beer", "ml", 18, 0.3, 4, 0, 0, [u("pint", 568), u("bottle", 330)]),
  food("Alcohol-free cider", "ml", 25, 0, 6, 0, 0, [u("bottle", 500), u("can", 330)]),
  food("Alcohol-free spirit", "ml", 1, 0, 0.2, 0, 0, [u("measure", 50)]),
  food("Alcohol-free gin and tonic", "ml", 19, 0, 4.6, 0, 0, [u("drink", 200)]),
  food("Alcohol-free gin and slimline tonic", "ml", 1, 0, 0.2, 0, 0, [u("drink", 200)]),
  food("Virgin mojito", "ml", 30, 0, 7.5, 0, 0, [u("glass", 250)]),
  // Tomato juice with lemon, Worcestershire sauce and celery salt: a Bloody Mary without the vodka.
  food("Virgin Mary", "ml", 14, 0.7, 3, 0, 0.5, [u("drink", 160)]),
  food("Ginger beer", "ml", 40, 0, 10, 0, 0, [u("can", 330)]),
  food("Elderflower pressé", "ml", 30, 0, 7.5, 0, 0, [u("bottle", 275)]),
  // Lager: typical UK label values. CoFID 2021 lists no carbohydrate for lager, which puts it
  // about a third below what brewers declare (a 4.6% lager is about 40 kcal per 100 ml).
  food("Lager", "ml", 33, 0.3, 2.5, 0, 0, [u("pint", 568), u("can", 440), u("bottle", 330), u("large bottle", 620)]),
  food("Lager, premium", "ml", 41, 0.4, 3, 0, 0, [u("pint", 568), u("can", 440), u("bottle", 330), u("large bottle", 620)]),
  food("Cider", "ml", 36, 0, 2.6, 0, 0, [u("pint", 568), u("can", 440), u("bottle", 500)]),
  // Hot and festive drinks: the app's estimates from typical UK recipes and labels.
  // Mulled cider about 4.5% with 8 g sugar per 100 ml; shop-bought mulled wine about 9% with 12 g;
  // a hot toddy is 25 ml whisky, 2 tsp honey and hot water to 200 ml; eggnog is homemade with rum or brandy.
  food("Mulled cider", "ml", 58, 0, 8.5, 0, 0, [u("mug", 250), u("glass", 200)]),
  food("Mulled wine, shop-bought", "ml", 110, 0.1, 12, 0, 0, [u("mug", 200), u("glass", 175)]),
  // Homemade without spirit: red wine with about 5 g sugar per 100 ml, a little diluted by fruit and water.
  food("Mulled wine, homemade", "ml", 96, 0.1, 7.5, 0, 0, [u("mug", 200), u("glass", 175)]),
  // CoFID 17-812, whose recipe includes brandy (13.9%).
  food("Mulled wine, homemade with brandy", "ml", 155, 0.3, 20.2, 0.2, 0.4, [u("mug", 200), u("glass", 175)]),
  food("Hot toddy", "ml", 45, 0, 4.5, 0, 0, [u("mug", 200)]),
  food("Eggnog, with rum or brandy", "ml", 175, 4, 13, 7.5, 0, [u("glass", 150), u("small glass", 100)]),
  // Popular beers by brand: averages of UK labels and brewers' figures, with their strength.
  food("Peroni Nastro Azzurro lager", "ml", 43, 0.4, 3.2, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Peroni Nastro Azzurro 0.0% lager", "ml", 19, 0.3, 4.1, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  // Alcohol-free versions: UK retailer and brewer figures per 100 ml (estimates, check the label).
  food("Asahi Super Dry 0.0% alcohol-free lager", "ml", 25, 0.3, 6.1, 0, 0, [u("can", 330), u("bottle", 330), u("pint", 568)]),
  food("Heineken 0.0% alcohol-free lager", "ml", 21, 0.3, 4.8, 0, 0, [u("bottle", 330), u("can", 330), u("pint", 568)]),
  food("Guinness 0.0% alcohol-free stout", "ml", 17, 0.3, 3.8, 0, 0, [u("can", 440), u("pint", 568)]),
  food("Lucky Saint alcohol-free lager", "ml", 16, 0.3, 3.5, 0, 0, [u("bottle", 330), u("can", 330), u("pint", 568)]),
  food("Stella Artois lager", "ml", 41, 0.4, 3.1, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Heineken lager", "ml", 42, 0.4, 3.2, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Corona lager", "ml", 42, 0.4, 3.4, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Birra Moretti lager", "ml", 40, 0.4, 3, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Madri lager", "ml", 40, 0.4, 3, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Camden Hells lager", "ml", 42, 0.4, 3.3, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Asahi Super Dry lager", "ml", 42, 0.3, 3, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("San Miguel lager", "ml", 43, 0.4, 3.3, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Kronenbourg 1664 lager", "ml", 42, 0.4, 3.2, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Budweiser lager", "ml", 41, 0.3, 3.2, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Cobra lager", "ml", 40, 0.3, 3, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Carling lager", "ml", 33, 0.3, 2.5, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Coors lager", "ml", 33, 0.3, 2.4, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Foster's lager", "ml", 33, 0.3, 2.5, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Guinness Draught stout", "ml", 35, 0.3, 2.9, 0, 0, [u("bottle", 330), u("pint", 568), u("can", 440), u("large bottle", 620)]),
  food("Stout", "ml", 37, 0.3, 3, 0, 0, [u("pint", 568), u("can", 440)]),
  food("Prosecco or sparkling wine", "ml", 84, 0.3, 5, 0, 0, [u("glass", 125), u("bottle", 750)]),
  food("Rosé wine", "ml", 79, 0.1, 2.5, 0, 0, [u("medium glass", 175), u("large glass", 250), u("bottle", 750)]),
  food("Gin", "ml", 222, 0, 0, 0, 0, [u("single", 25), u("double", 50)]),
  food("Vodka", "ml", 222, 0, 0, 0, 0, [u("single", 25), u("double", 50)]),
  food("Whisky", "ml", 222, 0, 0, 0, 0, [u("single", 25), u("double", 50)]),
  food("Rum", "ml", 222, 0, 0, 0, 0, [u("single", 25), u("double", 50)]),
  food("Brandy", "ml", 222, 0, 0, 0, 0, [u("single", 25), u("double", 50)]),
  food("Tequila", "ml", 222, 0, 0, 0, 0, [u("shot", 25), u("double", 50)]),
  food("Tonic water", "ml", 22, 0, 5.9, 0, 0, [u("mixer", 150), u("can", 150), u("glass", 200)]),
  food("Port", "ml", 157, 0.1, 12, 0, 0, [u("glass", 50)]),
  food("Sherry", "ml", 116, 0.2, 5.9, 0, 0, [u("glass", 50)]),
  food("Cream liqueur", "ml", 305, 3, 22, 16, 0, [u("glass", 50)]),
  food("Campari", "ml", 234, 0, 24, 0, 0, [u("single", 25), u("double", 50)]),
  food("Aperol", "ml", 150, 0, 22, 0, 0, [u("single", 25), u("measure for a spritz", 60, "measures for a spritz")]),
  food("Vermouth, sweet (rosso)", "ml", 143, 0, 15, 0, 0, [u("measure", 50), u("single", 25)]),
  food("Vermouth, dry", "ml", 110, 0, 3, 0, 0, [u("measure", 50), u("single", 25)]),
  food("Campari and soda", "ml", 78, 0, 8, 0, 0, [u("drink", 150)]),
  food("Campari and orange", "ml", 107, 0.4, 14, 0, 0.1, [u("drink", 150)]),
  food("Aperol spritz", "ml", 92, 0.1, 10, 0, 0, [u("glass", 180)]),
  food("Campari spritz", "ml", 120, 0.1, 10.5, 0, 0, [u("glass", 180)]),
  food("Negroni", "ml", 167, 0, 11, 0, 0, [u("drink", 90)]),
  food("Americano (cocktail)", "ml", 75, 0, 8, 0, 0, [u("drink", 150)]),
  food("Negroni sbagliato", "ml", 136, 0.1, 12.5, 0, 0, [u("drink", 100)]),
  food("Martini (gin or vodka)", "ml", 170, 0, 0.5, 0, 0, [u("drink", 85)]),

  // Mixed drinks and cocktails: values come from scripts/mixed-drinks.json via build-curated.py.
  food("Gin and tonic", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Gin and tonic, double", "ml", 0, 0, 0, 0, 0, [u("drink", 200)]),
  food("Gin and slimline tonic", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Vodka and tonic", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Vodka and cola", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Vodka and diet cola", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Vodka and lemonade", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Vodka and cranberry", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Vodka and orange", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Rum and cola", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Rum and diet cola", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Whisky and cola", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Whisky and diet cola", "ml", 0, 0, 0, 0, 0, [u("drink", 175)]),
  food("Bucks fizz", "ml", 0, 0, 0, 0, 0, [u("drink", 150)]),
  food("Mojito", "ml", 0, 0, 0, 0, 0, [u("drink", 185)]),
  food("Margarita", "ml", 0, 0, 0, 0, 0, [u("drink", 100)]),
  food("Cosmopolitan", "ml", 0, 0, 0, 0, 0, [u("drink", 100)]),
  food("Espresso martini", "ml", 0, 0, 0, 0, 0, [u("drink", 110)]),
  food("Bloody Mary", "ml", 0, 0, 0, 0, 0, [u("drink", 210)]),
  food("Long Island iced tea", "ml", 0, 0, 0, 0, 0, [u("drink", 215)]),
];

/*
 * Saturated fat, total sugars and salt per 100 g or 100 ml, 5 a day category
 * and alcohol strength. Same caveat as above: typical figures, shown as estimates.
 */
type Extra = [satFat: number, sugars: number, salt: number, fiveADay?: FiveADayKind | null, abv?: number];
const EXTRA: Record<string, Extra> = {
  "Porridge oats, dry": [1.5, 1, 0.01],
  Granola: [3, 20, 0.3],
  "Bio&Me Super Nutty Granola": [2, 9.9, 0.1],
  Muesli: [1.2, 16, 0.1],
  Cornflakes: [0.2, 8, 1.1],
  "Wholewheat biscuit cereal": [0.6, 4.4, 0.28],
  "Wholemeal bread": [0.5, 3, 1],
  "White bread": [0.4, 3.5, 1],
  "Rye bread": [0.3, 3, 1.1],
  "Seeded toast": [1.2, 4.5, 1.06],
  "Sourdough toast": [0.35, 2.4, 1.3],
  "White toast, buttered": [9.35, 3.4, 1.3],
  "Wholemeal toast, buttered": [9.3, 2.7, 1.2],
  "Bagel, plain": [0.4, 6, 1],
  Crumpet: [0.2, 2, 1.2],
  "Pain au chocolat": [12, 11, 0.6],
  "Pain aux raisins": [6, 18, 0.5],
  "Cinnamon swirl": [9, 17, 0.6],
  "Tortilla wrap": [2.5, 2.5, 1.2],
  "Flatbread, plain": [0.6, 2.5, 1.1],
  "Pitta bread, wholemeal": [0.3, 2.5, 0.9],
  "Garlic naan": [3.5, 3, 1.1],
  "Tortilla wrap, wholemeal": [1.5, 2.5, 1.1],
  "Burger bun": [1, 6, 1.1],
  Egg: [2.6, 0.2, 0.35],
  "Egg, fried": [3.5, 0.2, 0.4],
  "Scrambled eggs, with butter and milk": [5, 1.5, 0.6],
  "Scrambled eggs, no butter or milk": [3, 0, 0.4],
  Butter: [52, 0.6, 1.5],
  Jam: [0, 60, 0.03],
  Honey: [0, 82, 0.01],
  "Peanut butter": [9, 6, 1],
  "Semi-skimmed milk": [1.1, 4.8, 0.1],
  "Skimmed milk": [0.1, 5, 0.1],
  "Whole milk": [2.3, 4.7, 0.1],
  "Greek yoghurt, 0% fat": [0.1, 3.6, 0.1],
  "Greek-style yoghurt, full fat (10%)": [6.5, 5, 0.1],
  "Cheddar cheese": [22, 0.1, 1.8],
  "Cottage cheese": [2.7, 3.4, 0.7],
  "Single cream": [12, 3.9, 0.1],
  "Vanilla ice cream": [6.5, 22, 0.15],
  "Pork sausage, grilled": [8.5, 2, 1.8],
  "Bacon, back rasher, grilled": [8, 0, 3.5],
  "Ham, sliced": [1.1, 1, 2],
  "Parma or Serrano ham": [5.5, 0.3, 5],
  Pepperoni: [16, 1, 4],
  Bresaola: [1, 0.5, 4],
  "Beef carpaccio": [4, 1, 0.9],
  "Steak tartare": [4.5, 1, 1.1],
  "Tuna tartare": [1.2, 1.5, 1],
  "Salmon tartare": [2, 1, 1],
  "Campari": [0, 24, 0, null, 25],
  "Aperol": [0, 22, 0, null, 11],
  "Vermouth, sweet (rosso)": [0, 15, 0, null, 15],
  "Vermouth, dry": [0, 3, 0, null, 18],
  "Campari and soda": [0, 8, 0, null, 8.3],
  "Campari and orange": [0, 13.5, 0, null, 8.3],
  "Aperol spritz": [0, 9.8, 0, null, 9.7],
  "Campari spritz": [0, 10.5, 0, null, 14.3],
  "Negroni": [0, 10.8, 0, null, 22],
  "Americano (cocktail)": [0, 7.8, 0, null, 8],
  "Negroni sbagliato": [0, 12.3, 0, null, 15.5],
  "Martini (gin or vodka)": [0, 0.5, 0, null, 30],
  Biltong: [2, 2, 4.5],
  "Beef jerky": [2, 12, 4.5],
  "Beef mince 5% fat, cooked": [3.2, 0, 0.2],
  "Turkey mince, cooked": [1.8, 0, 0.2],
  "Beef burger, grilled": [7.5, 1, 1],
  "Sirloin steak, grilled": [3.8, 0, 0.15],
  "Ribeye steak, grilled": [9, 0, 0.15],
  "Ribeye steak, grilled, fat trimmed": [4, 0, 0.15],
  "T-bone steak, grilled": [7.8, 0, 0.15],
  "T-bone steak, grilled, fat trimmed": [3.6, 0, 0.15],
  "Flat iron steak, grilled": [5.2, 0, 0.15],
  "Bavette steak, grilled": [3.4, 0, 0.15],
  "Minute steak, grilled": [3.2, 0, 0.15],
  "Pork chop, grilled": [4.3, 0, 0.18],
  "Salmon fillet, cooked, skin on": [3.2, 0, 0.13],
  "Trout fillet, cooked": [1.4, 0, 0.23],
  "Salmon fillet, cooked, skin removed": [2.8, 0, 0.12],
  "Hot-smoked salmon": [1.9, 1.3, 2.12],
  "Smoked salmon": [2.1, 0.5, 2.96],
  "Smoked mackerel, skin on": [5.6, 0, 1.86],
  "Smoked mackerel, skin removed": [5, 0, 1.86],
  "Mackerel, grilled, skin on": [5.7, 0, 0.41],
  "Mackerel, grilled, skin removed": [5.1, 0, 0.41],
  "Mackerel, tinned in olive oil, drained": [4.5, 0, 0.8],
  "Peroni Nastro Azzurro lager": [0, 0, 0.01, null, 5.1],
  "Peroni Nastro Azzurro 0.0% lager": [0, 0, 0.01, null, 0],
  "Asahi Super Dry 0.0% alcohol-free lager": [0, 0.9, 0.01, null, 0],
  "Heineken 0.0% alcohol-free lager": [0, 1.3, 0.01, null, 0],
  "Guinness 0.0% alcohol-free stout": [0, 1.2, 0.01, null, 0],
  "Lucky Saint alcohol-free lager": [0, 1, 0.01, null, 0],
  "Stella Artois lager": [0, 0, 0.01, null, 4.6],
  "Heineken lager": [0, 0, 0.01, null, 5.0],
  "Corona lager": [0, 0, 0.01, null, 4.5],
  "Birra Moretti lager": [0, 0, 0.01, null, 4.6],
  "Madri lager": [0, 0, 0.01, null, 4.6],
  "Camden Hells lager": [0, 0, 0.01, null, 4.6],
  "Asahi Super Dry lager": [0, 0, 0.01, null, 5.2],
  "San Miguel lager": [0, 0, 0.01, null, 5.0],
  "Kronenbourg 1664 lager": [0, 0, 0.01, null, 5.0],
  "Budweiser lager": [0, 0, 0.01, null, 4.5],
  "Cobra lager": [0, 0, 0.01, null, 4.5],
  "Carling lager": [0, 0, 0.01, null, 4.0],
  "Coors lager": [0, 0, 0.01, null, 4.0],
  "Foster's lager": [0, 0, 0.01, null, 4.0],
  "Guinness Draught stout": [0, 0, 0.01, null, 4.2],
  "Lamb's liver, fried": [3.9, 0, 0.2],
  "Calf's liver, fried": [2.9, 0, 0.17],
  "Chicken livers, fried": [2.7, 0, 0.2],
  "Pig's liver, stewed": [2.5, 0, 0.33],
  "Liver and onions": [1.3, 4.3, 0.13],
  "Liver and bacon": [5, 0, 0.87],
  "Lamb's kidneys, fried": [3, 0, 0.57],
  "Black pudding": [8.5, 0.2, 2.35],
  Haggis: [7.6, 0, 1.93],
  "Oxtail, stewed": [5, 0, 0.47],
  "Duck, roast, meat only": [3.3, 0, 0.24],
  "Duck, roast, with skin": [11.4, 0, 0.22],
  "Venison, roast": [1, 0, 0.13],
  "Pheasant, roast": [4.1, 0, 0.17],
  "Partridge, roast": [1.9, 0, 0.25],
  "Grouse, roast": [0.5, 0, 0.28],
  "Rabbit, stewed": [1.7, 0, 0.12],
  "Goose, roast, with skin": [6.6, 0, 0.2],
  "Liver pâté": [9.5, 0.4, 1.88],
  "Chicken liver pâté": [7.5, 1.5, 1.3],
  "Coarse pork pâté (Ardennes)": [9.5, 0.8, 1.6],
  "Duck pâté": [9, 2.5, 1.4],
  "Mushroom pâté": [3, 2.5, 1],
  "Smoked mackerel pâté": [6, 1, 1.5],
  "Ham hock terrine": [4, 0.5, 2],
  "Veal tongue, cooked": [4, 0, 0.2],
  "Gravy, from granules": [0.8, 0.4, 0.96],
  "Gravy, homemade from meat juices": [1.8, 0.5, 0.8],
  "Gravy, homemade, fat skimmed": [0.5, 0.5, 0.8],
  "Onion gravy": [0.6, 2.5, 0.7],
  "Red wine jus": [0.8, 3, 0.8],
  "Gravy, restaurant or pub": [3, 1, 0.9],
  "Tuna, tinned in sunflower oil, drained": [0.8, 0, 0.92],
  "Sardines, tinned in olive oil, drained": [3.3, 0, 1],
  "Sardines, tinned in tomato sauce": [2.9, 0.9, 0.79],
  "Salmon, tinned, drained": [0.9, 0, 0.88],
  "Mackerel, tinned in sunflower oil, drained": [4, 0, 0.8],
  "Mackerel, tinned in tomato sauce": [3, 3.5, 0.9],
  "Mackerel, tinned in brine, drained": [3.5, 0, 1],
  "Cod fillet, baked": [0.2, 0, 0.3],
  "Tuna, tinned in water": [0.3, 0, 0.6],
  "Prawns, cooked": [0.1, 0, 1],
  "Fish fingers, grilled": [1, 1.5, 0.8],
  "Tofu, firm": [1.3, 0.5, 0.02],
  "Baked beans": [0.1, 4.7, 0.6, "pulses"],
  "Chickpeas, tinned, drained": [0.3, 0.5, 0.3, "pulses"],
  "Kidney beans, tinned, drained": [0.1, 1, 0.3, "pulses"],
  "Lentils, cooked": [0.1, 0.8, 0.01, "pulses"],
  Hummus: [2, 0.8, 0.9],
  "Hummus, reduced fat": [1.4, 0.8, 0.9],
  "White rice, cooked": [0.1, 0, 0],
  "Brown rice, cooked": [0.2, 0.3, 0],
  "Pasta, cooked": [0.2, 0.6, 0],
  "Egg noodles, cooked": [0.5, 0.5, 0.1],
  "Couscous, cooked": [0.1, 0.1, 0],
  "Quinoa, cooked": [0.2, 0.9, 0.01],
  "Potato, boiled": [0, 0.8, 0],
  "Jacket potato": [0, 1, 0.02],
  "Baked beans and grated cheese": [3.7, 4, 0.84],
  "Tuna mayonnaise": [1.4, 0.3, 0.6],
  Coleslaw: [1.6, 6, 0.74],
  "Chilli con carne": [2.9, 2.9, 0.25],
  "Chicken pie, individual": [7, 1.6, 0.68],
  "Chocolate chip cookies, packet": [12.2, 30, 0.74],
  "Chocolate chip cookie, bakery": [9.6, 40.5, 1.05],
  "Double chocolate cookie, bakery": [12, 38, 0.6],
  "White chocolate and macadamia cookie": [13, 36, 0.6],
  "Oat and raisin cookie": [8, 36, 0.6],
  "Soft-baked cookie": [10, 35, 0.7],
  "Cookie, homemade": [12, 32, 0.5],
  "Cream crackers": [7.4, 1.5, 0.96],
  Oatcakes: [5.7, 3.2, 1.99],
  "Water biscuits": [3, 2, 1],
  "Rye crispbread": [0.2, 3.4, 0.66],
  "Butter crackers": [11, 8, 1.6],
  "Cheese straws": [17.5, 1.6, 2.44],
  "Cheese-flavoured crackers": [10, 4, 2.1],
  Tequila: [0, 0, 0, null, 40.2],
  "Mulled cider": [0, 8.5, 0.01, null, 4.5],
  "Mulled wine, shop-bought": [0, 12, 0.01, null, 9],
  "Mulled wine, homemade": [0, 7.5, 0.01, null, 11],
  "Hot toddy": [0, 4.5, 0, null, 5],
  "Eggnog, with rum or brandy": [4.4, 13, 0.1, null, 5],
  "Chicken and mushroom pie, homemade": [4.3, 2, 0.25],
  "Steak pie, individual": [7.9, 1.2, 0.86],
  "Steak and kidney pie, homemade": [6.1, 0.6, 0.52],
  "Pork pie": [10.1, 1.5, 1.35],
  "Cottage pie": [2.4, 1.6, 0.39],
  "Shepherd's pie": [2, 0.9, 0.58],
  "Fish pie": [2.5, 1.8, 0.64],
  "Mince pie": [6, 35.5, 0.25],
  "Apple pie": [4, 7, 0.4],
  "Cornish pasty": [8.5, 2.1, 1.18],
  "Mashed potato": [2.5, 1.2, 0.4],
  "Mashed potato, plain": [0.03, 0.8, 0.1],
  "Mashed potato, with milk": [0.15, 1.3, 0.1],
  "Mashed potato, with olive oil": [0.9, 0.8, 0.1],
  "Mashed potato, with butter and cream": [9.2, 0.8, 0.2],
  "Polenta, soft, made with semi-skimmed milk": [1.1, 3.9, 0.1],
  "Polenta, soft, with butter and Parmesan": [3.6, 0.1, 0.3],
  "Polenta, grilled or fried slices": [0.8, 0.2, 0.3],
  "Polenta chips, baked": [1.2, 0.3, 0.6],
  "Polenta chips, fried": [1.5, 0.3, 0.6],
  "Egg, poached": [2.9, 0, 0.4],
  "Oven chips": [0.7, 0.5, 0.3],
  "Balsamic glaze": [0, 45, 0.1],
  "Chicken or turkey sausage, grilled": [2.8, 1, 1.5],
  "Vegan sausage roll": [7, 1.5, 1.2],
  "Chicken broth, stock cube or pot": [0.1, 0.3, 0.9],
  "Chicken bone broth, shop-bought": [0.1, 0.2, 0.4],
  "Chicken broth, homemade, fat skimmed": [0.1, 0.2, 0.3],
  "Chicken broth, homemade, fat left in": [0.9, 0.2, 0.3],
  "Venison sausage, grilled": [3, 1, 1.5],
  "Oat milk": [0.2, 4, 0.1],
  "Almond milk, unsweetened": [0.1, 0, 0.13],
  "Pasta, cooked, with butter or oil": [1.3, 0.6, 0.1],
  "Chips, air-fried": [0.2, 0.8, 0.05],
  "Roast potatoes, air-fried": [0.2, 0.8, 0.02],
  "Porridge, made with oat milk": [0.4, 3.5, 0.1],
  "Sweet potato, baked": [0.1, 6.5, 0.1, "fv"],
  "Pizza, margherita": [4.5, 3.5, 1.2],
  "Pizza, pepperoni": [5.2, 3.5, 1.5],
  "Pizza, ham and mushroom": [3.5, 3, 1.2],
  "Pizza, four cheese": [6.5, 3, 1.3],
  "Pizza, ham and pineapple": [3.8, 4, 1],
  "Pizza, meat feast": [4.5, 3, 1.1],
  "Pizza, chicken": [3.3, 3, 0.95],
  "Pizza, vegetarian": [3, 4, 0.82],
  "Pizza, tuna": [2.8, 3, 1],
  "Pizza, BBQ chicken": [3.2, 6, 1.2],
  "Pizza, hot and spicy": [4.8, 3.5, 1.4],
  "Dough balls with garlic butter": [6, 3, 1.1],
  "Garlic and herb dip": [5, 3, 1.2],
  "Pizza, homemade": [3, 3, 0.85],
  Broccoli: [0.1, 1.7, 0.03, "fv"],
  Carrots: [0, 4.7, 0.1, "fv"],
  "Peas, boiled": [0.1, 4, 0, "fv"],
  Sweetcorn: [0.2, 4.5, 0.01, "fv"],
  Mushrooms: [0.1, 0.2, 0.01, "fv"],
  Spinach: [0.1, 0.4, 0.2, "fv"],
  Tomato: [0, 2.6, 0.01, "fv"],
  "Cherry tomatoes": [0.1, 3.6, 0.01, "fv"],
  Cucumber: [0, 1.2, 0.01, "fv"],
  "Courgette": [0.1, 1, 0.01, "fv"],
  "Aubergine": [0.1, 1, 0.01, "fv"],
  "Corn on the cob": [0.1, 1, 0.01, "fv"],
  "Leeks": [0.1, 1, 0.01, "fv"],
  "Green beans": [0.1, 1, 0.01, "fv"],
  "Tenderstem broccoli": [0.1, 1, 0.01, "fv"],
  "Parsnip": [0.1, 1, 0.01, "fv"],
  "Cabbage": [0.1, 1, 0.01, "fv"],
  "Lettuce": [0.1, 1, 0.01, "fv"],
  "Pak choi": [0.1, 1, 0.01, "fv"],
  "Beansprouts": [0.1, 1, 0.01, "fv"],
  "Edamame beans": [0.1, 1, 0.01, "fv"],
  "Red pepper": [0.1, 4.2, 0, "fv"],
  "Green pepper": [0.1, 2.4, 0.01, "fv"],
  Celery: [0, 1.4, 0.19, "fv"],
  Radishes: [0.2, 1.4, 0.05, "fv"],
  "Spring onions": [0.1, 2.8, 0.02, "fv"],
  Onion: [0, 4.2, 0.01, "fv"],
  "Mixed salad leaves": [0, 1.5, 0.05, "fv"],
  Avocado: [2.1, 0.7, 0.02, "fv"],
  Banana: [0.1, 12, 0, "fv"],
  Apple: [0, 10, 0, "fv"],
  Orange: [0, 9, 0, "fv"],
  Grapes: [0.1, 16, 0, "fv"],
  Strawberries: [0, 4.9, 0, "fv"],
  Blueberries: [0, 10, 0, "fv"],
  "Clementine (easy peeler)": [0, 9.6, 0, "fv"],
  "Blood orange": [0, 8.5, 0, "fv"],
  "Satsuma": [0, 9.6, 0, "fv"],
  "Tangerine": [0, 9.6, 0, "fv"],
  "Mandarin": [0, 9.6, 0, "fv"],
  "Pear": [0, 11.3, 0, "fv"],
  "Plum": [0, 9.7, 0, "fv"],
  "Apricot": [0, 7.2, 0, "fv"],
  "Cherries": [0, 14.6, 0, "fv"],
  "Raspberries": [0, 5.1, 0, "fv"],
  "Blackberries": [0, 5.6, 0, "fv"],
  "Peach": [0, 7.6, 0, "fv"],
  "Nectarine": [0, 9.8, 0, "fv"],
  "Pineapple": [0, 11.4, 0, "fv"],
  "Mango": [0, 10.4, 0, "fv"],
  "Melon": [0, 5.5, 0, "fv"],
  "Watermelon": [0, 7.1, 0, "fv"],
  "Kiwi fruit": [0, 8.3, 0, "fv"],
  "Fig": [0, 9.5, 0, "fv"],
  "Grapefruit": [0, 6.9, 0, "fv"],
  "Pomegranate seeds": [0, 11.8, 0, "fv"],
  "Passion fruit": [0, 5.8, 0, "fv"],
  "Lychees": [0, 14.3, 0, "fv"],
  "Sharon fruit (persimmon)": [0, 18.6, 0, "fv"],
  "Dragon fruit": [0.1, 8, 0, "fv"],
  "Mixed berries, frozen": [0, 6, 0, "fv"],
  "Dried mango": [0.3, 66, 0.05, "dried"],
  "Dried cranberries": [0.1, 65, 0, "dried"],
  "Goji berries": [0, 46, 0.7, "dried"],
  "Banana chips": [29, 35, 0.02, null],
  Almonds: [3.8, 4.4, 0],
  "Mixed nuts": [6, 4, 0.03],
  "Crisps, ready salted": [2.5, 0.5, 1.3],
  "Digestive biscuit": [10, 17, 1.1],
  "Milk chocolate": [18, 56, 0.2],
  KitKat: [15.5, 48, 0.2],
  "Plain (dark) chocolate": [25, 24, 0.02],
  "Protein bar": [6, 5, 0.5],
  "Rice cakes": [0.6, 0.5, 0.3],
  "Whey protein powder": [3, 6, 0.4],
  "Olive oil": [14, 0, 0],
  Mayonnaise: [6, 1.3, 1.5],
  "Caesar dressing": [4, 2.5, 2.2],
  "Chocolate almonds, milk chocolate": [12, 35, 0.1],
  "Chocolate almonds, dark chocolate": [13, 25, 0.02],
  "Chocolate peanuts": [13, 38, 0.1],
  "Chocolate raisins": [9.5, 62, 0.1],
  "Yogurt-coated raisins": [15, 65, 0.15],
  "Sweet chilli sauce": [0.1, 48, 1.9],
  "Soy sauce": [0, 16.4, 13.75],
  "Sesame oil": [14.6, 0, 0.01],
  "Chilli oil or chilli crisp": [12, 1, 1.5],
  "Sriracha": [0.1, 20, 5.3],
  "Udon noodles, cooked": [0.1, 0.4, 0.5],
  "Soba noodles, cooked": [0.1, 0.5, 0.1],
  "Glass noodles, cooked": [0, 0, 0.01],
  "Instant noodles, made up": [2.8, 1, 1.0],
  "Singapore noodles, takeaway": [1, 2, 1.0],
  "Crispy chilli beef, takeaway": [2.5, 14, 1.3],
  "Salt and pepper chicken, takeaway": [1.8, 1.5, 1.4],
  "Kung pao chicken, takeaway": [1.2, 5, 1.2],
  "Char siu pork": [2.8, 10, 1.6],
  "Beef in oyster sauce, takeaway": [1.8, 3, 1.5],
  "Special fried rice, takeaway": [1, 1, 0.9],
  "Salt and pepper chips": [1.2, 1, 1.2],
  "Crispy seaweed, takeaway": [3, 18, 1.5],
  "Chinese curry sauce, takeaway": [0.8, 4, 1.2],
  "Pad see ew": [1.2, 4, 1.1],
  "Orzo, cooked": [0.2, 0.6, 0.01],
  "Tortellini, cheese, cooked": [2.5, 1.5, 0.6],
  "Chicken nuggets": [1.5, 0.5, 0.9],
  "Chicken kiev, baked": [5, 1, 0.8],
  "Fish cake, baked": [0.8, 1, 0.8],
  "Hash brown, baked": [1, 0.5, 0.7],
  "Teacake, toasted": [2, 16, 0.8],
  "Chocolate cake": [9.5, 36.6, 0.65],
  "Victoria sponge": [7, 35, 0.5],
  "Carrot cake": [5.1, 34.5, 0.55],
  "Lemon drizzle cake": [6.5, 35, 0.4],
  "Coffee and walnut cake": [8, 34, 0.4],
  "Fruit cake": [4.6, 39.6, 0.48],
  "Chocolate brownie": [16.4, 46.1, 0.47],
  "Cheesecake": [13.2, 15.5, 0.67],
  "Muffin, chocolate": [4.8, 30.9, 0.99],
  "Muffin, blueberry": [2.4, 27.7, 0.62],
  "Millionaire's shortbread": [14, 40, 0.4],
  "Panna cotta": [10, 18, 0.1],
  "Creme brulee": [13, 21, 0.1],
  "Pretzel, soft": [0.6, 4, 2.0],
  "Pretzels, crunchy snack": [0.5, 2, 2.5],
  "Protein shake, ready to drink": [0.9, 4, 0.2],
  "Shawarma wrap, chicken": [2.2, 2.5, 1.1],
  "Chicken wrap, homemade, light": [1.2, 2, 0.6],
  "Chicken wrap, homemade, with cheese and mayo": [3.8, 1.5, 0.9],
  "Chicken wrap, shop-bought": [2.2, 2, 1],
  "Chicken wrap, fast-food, crispy": [2.5, 2, 1.2],
  "Quesadilla, chicken and cheese": [6, 1.5, 1.0],
  "Tacos, beef": [4.5, 1.5, 0.8],
  "Paella, seafood": [0.8, 1, 0.6],
  "Salsa, tomato": [0, 4.5, 0.9],
  "Sashimi, salmon": [2.6, 0, 0.1],
  "Tempura prawns": [1, 0.5, 0.8],
  "Teriyaki chicken": [1.5, 7, 1.5],
  "Dim sum, steamed dumplings": [2, 2, 1.0],
  "Wontons, fried": [3, 1.5, 0.9],
  "Laksa, chicken": [4, 1.5, 0.7],
  "Massaman curry, chicken": [5, 4, 0.7],
  "Chicken jalfrezi": [0.8, 3.5, 0.6],
  "Chicken madras": [1.5, 2.5, 0.6],
  "Butter chicken": [5.5, 4, 0.6],
  "Chicken bhuna": [1.2, 2.5, 0.6],
  "Thai red curry, chicken": [5, 2.5, 1.2],
  "Jerk chicken": [2.5, 2.5, 1.2],
  "Jollof rice": [0.6, 2, 0.5],
  "Peri peri chicken": [2.8, 0.5, 0.9],
  "Pulled pork, barbecue": [3, 8, 1.0],
  "Onion rings, battered": [1.5, 4, 0.9],
  "Mozzarella sticks": [7, 2, 1.4],
  "Crepe, plain": [2.5, 6, 0.3],
  "French toast": [3.5, 6, 0.6],
  "Eggs benedict": [7, 1.5, 1.2],
  "Shakshuka": [1.5, 4, 0.6],
  "Frittata": [4.5, 1.5, 0.6],
  "Frozen yogurt": [1.6, 20, 0.15],
  "Chai latte, semi-skimmed milk": [0.9, 9, 0.1],
  "Matcha latte, semi-skimmed milk": [1, 5.5, 0.1],
  "Iced latte, semi-skimmed milk": [0.8, 3.4, 0.1],
  "Coconut water": [0, 4.5, 0.05],
  "Protein yoghurt, fat free": [0.1, 4, 0.1],
  "Beans on toast": [0.3, 4, 0.9],
  "Avocado toast": [2, 1, 0.5],
  "Kimchi": [0.1, 2.0, 1.6],
  "Kombucha": [0, 4.0, 0.01],
  "Kefir, milk drink": [1.2, 4.4, 0.1],
  "Skyr, natural": [0.1, 4, 0.1],
  "Sourdough bread": [0.3, 2, 1.1],
  "Brioche bun": [5, 12, 0.9],
  "Focaccia": [1.5, 2, 1.4],
  "Chia seeds": [3.3, 0, 0.04],
  "Almond butter": [4.5, 4, 0.01],
  "Cashew butter": [9, 6, 0.02],
  "Labneh": [9, 4, 1],
  "Miso paste": [1, 6, 11],
  "Miso soup": [0.1, 0.5, 1.2],
  "Beetroot soup": [0.5, 5.0, 0.5],
  "Butternut squash soup": [0.6, 3.0, 0.5],
  "Scotch broth": [0.5, 1.0, 0.6],
  "Seitan": [0.2, 0.5, 1.0],
  "Gnocchi, potato": [0.1, 0.5, 1.2],
  "Overnight oats, made with milk": [1.2, 6, 0.1],
  "Acai bowl": [0.8, 12, 0.02],
  "Gyoza, pork, pan-fried": [2.5, 2, 1.1],
  "Bao bun, pork belly": [3, 7, 1],
  "Burrito, chicken": [2.5, 1.5, 0.9],
  "Nachos with cheese": [6, 2, 1.2],
  "Ramen, pork, restaurant": [1, 0.8, 0.9],
  "Pho, beef": [0.5, 0.8, 0.8],
  "Pad thai, chicken": [1, 5, 1],
  "Katsu curry, chicken, with rice": [1.2, 2.5, 0.7],
  "Poke bowl, salmon": [1, 3, 0.8],
  "Bibimbap": [0.8, 2.5, 0.8],
  "Tomato ketchup": [0, 22, 1.8],
  Sugar: [0, 100, 0],
  "Tomato soup, cream of": [0.3, 5, 0.7],
  "Tea with semi-skimmed milk": [0.1, 0.7, 0],
  "Coffee with semi-skimmed milk": [0.4, 1.9, 0.03],
  "Filter coffee with semi-skimmed milk": [0.4, 1.9, 0.03],
  "Decaf coffee with semi-skimmed milk": [0.4, 1.9, 0.03],
  "Energy drink": [0, 11, 0.1],
  "Orange juice": [0, 9, 0, "juice"],
  Cola: [0, 10.6, 0],
  "Diet cola": [0, 0, 0.02],
  "Beer, bitter": [0, 0, 0, null, 4],
  "Red wine": [0, 0.6, 0, null, 13],
  Lager: [0, 0.5, 0.01, null, 4],
  "Lager, premium": [0, 0.5, 0.01, null, 5],
  "Alcohol-free sparkling wine": [0, 4, 0.01, null],
  "Alcohol-free white wine": [0, 4, 0.01, null],
  "Alcohol-free red wine": [0, 4.5, 0.01, null],
  "Alcohol-free rosé wine": [0, 4, 0.01, null],
  "Alcohol-free beer": [0, 1.5, 0.01, null],
  "Alcohol-free cider": [0, 5.5, 0.01, null],
  "Alcohol-free spirit": [0, 0, 0.01, null],
  "Alcohol-free gin and tonic": [0, 4.6, 0.01, null],
  "Alcohol-free gin and slimline tonic": [0, 0.2, 0.01, null],
  "Virgin mojito": [0, 7, 0.01, null],
  "Virgin Mary": [0, 2.8, 0.6, null],
  "Ginger beer": [0, 9.8, 0.02, null],
  "Elderflower pressé": [0, 7, 0.01, null],
  "White wine": [0, 1, 0, null, 12.5],
  "Spirits, 40%": [0, 0, 0, null, 40],
};

/*
 * Caffeine, mg per 100 g or 100 ml. Approximate figures that match the NHS
 * rule of thumb (mug of instant coffee about 100 mg, filter coffee 140 mg,
 * tea 75 mg, can of cola 40 mg, energy drink 80 mg per 250 ml, 50 g plain
 * chocolate under 25 mg, milk chocolate under 10 mg). Not verified.
 */
const CAFFEINE: Record<string, number> = {
  "Coffee with semi-skimmed milk": 40,
  "Filter coffee with semi-skimmed milk": 56,
  "Decaf coffee with semi-skimmed milk": 1,
  "Tea with semi-skimmed milk": 30,
  Cola: 12,
  "Diet cola": 13,
  "Energy drink": 32,
  "Plain (dark) chocolate": 50,
  "Milk chocolate": 20,
  KitKat: 15,
};

type CofidValues = { ml?: number; code: string; kcal: number; protein: number | null; carbs: number | null; fat: number | null; fibre: number | null; satFat: number | null; sugars: number | null; salt: number | null; abv: number | null; caffeine?: number; units?: [string, number][] };
const COFID = CURATED as unknown as Record<string, CofidValues>;

/*
 * Everyday foods: units and categories from this file, nutrient values from
 * CoFID 2021 where scripts/curated-map.json maps the food to a CoFID code.
 * The estimates above remain only for foods CoFID doesn't cover.
 */
/** Coffee-shop drinks generated by build-curated.py (recipe x milk); foods already listed above win. */
const baseNames = new Set(BASE.map((f) => f.name));
const GENERATED: FoodItem[] = Object.entries(COFID)
  .filter(([name, c]) => c.units && !baseNames.has(name))
  .map(([name, c]) => ({ ...food(name, "ml", 0, 0, 0, 0, 0, c.units!.map(([n, ml]) => u(n, ml))), ...(c.caffeine ? { caffeine: c.caffeine } : {}) }));

/** Foods whose CoFID values don't match what's sold (see the note on lager), so the app's own values are used. */
const APP_VALUES = new Set(["Lager", "Lager, premium"]);

/*
 * Sizes for single-size portions. Most foods come in different sizes, and one fixed size makes it
 * easy to log too little or too much without noticing. A food with one countable measure (a portion,
 * a fillet, a pie, a medium apple) also gets a small (about three quarters) and a large (about a third
 * more). Spoons, slices, drinks and named packs are left alone.
 */
const SIZEABLE = /^(medium |)(portion|bowl|plate|fillet|fillet or portion|steak|chop|burger|pie|pasty|wrap|burrito|piece|cookie|bun|bagel|crumpet|thigh|drumstick|bar|pot|kiev|fish cake|hash brown|taco|crepe|bird|breast|leg|wing|kipper fillet|bao|pretzel|swirl|pastry|teacake|quesadilla|serving|banana|apple|orange|pear|onion|potato|sweet potato|carrot|tomato|parsnip|sausage|burger patty|chicken breast|pork chop|lamb chop)s?$/;
export type UnitRow = { kind: "sizes"; base: string; items: { i: number; size: string }[] } | { kind: "one"; i: number };

/**
 * How to lay out a food's measures: a unit with a small or large version becomes one row of
 * small, regular and large, in size order; everything else stays a single choice.
 */
export function unitLayout(units: FoodUnit[]): UnitRow[] {
  const used = new Set<number>();
  const rows: UnitRow[] = [];
  const SMALL = ["small", "thin-cut"];
  const LARGE = ["large", "thick-cut"];
  units.forEach((x, i) => {
    if (used.has(i)) return;
    const base = x.name.replace(/^(small|large|medium|regular|thin-cut|thick-cut) /, "");
    const find = (sizes: string[]) => {
      for (const size of sizes) {
        const j = units.findIndex((y, k) => !used.has(k) && y.name === `${size} ${base}`);
        if (j >= 0) return { i: j, size };
      }
      return null;
    };
    const plain = units.findIndex((y, j) => !used.has(j) && (y.name === base || y.name === `medium ${base}` || y.name === `regular ${base}`));
    const small = find(SMALL);
    const large = find(LARGE);
    if (plain < 0 || (!small && !large)) {
      used.add(i);
      rows.push({ kind: "one", i });
      return;
    }
    const thin = small?.size === "thin-cut" || large?.size === "thick-cut";
    const items = [...(small ? [small] : []), { i: plain, size: thin ? "standard" : "regular" }, ...(large ? [large] : [])];
    items.forEach((it) => used.add(it.i));
    rows.push({ kind: "sizes", base, items });
  });
  return rows;
}

export function withSizes(units: FoodUnit[], unit: "g" | "ml" | "serving"): FoodUnit[] {
  if (unit !== "g" || units.length === 0) return units;
  if (units.some((x) => /\b(small|large|mini|giant|half|thick|thin|regular|big)\b/.test(x.name))) return units;
  const main = units.find((x) => SIZEABLE.test(x.name));
  if (!main) return units;
  const base = main.name.replace(/^medium /, "");
  const basePlural = main.plural.replace(/^medium /, "");
  const r5 = (g: number) => Math.max(5, Math.round(g / 5) * 5);
  return [...units, { name: `small ${base}`, plural: `small ${basePlural}`, g: r5(main.g * 0.75) }, { name: `large ${base}`, plural: `large ${basePlural}`, g: r5(main.g * 1.35) }];
}

/*
 * Measures checked food by food (src/app/data/measures.json): how each is eaten, served or sold
 * in the UK, with typical weights. They replace the measures the naming rules would give.
 */
const CHECKED = MEASURES as unknown as Record<string, [string, number, string?][]>;
export function checkedUnits(name: string): FoodUnit[] | null {
  const m = CHECKED[name];
  return m ? m.map(([n, g, plural]) => ({ name: n, plural: plural ?? pluralOf(n), g })) : null;
}

/** Small plates and sharing dishes (sharedPlates.ts), searchable on their own and by the plate. */
const r1 = (v: number) => Math.round(v * 10) / 10;
const PLATE_FOODS: FoodItem[] = PLATES.filter((p) => !baseNames.has(p.name)).map((p) => {
  const k = 100 / p.g;
  return { ...food(p.name, "g", Math.round(p.kcal * k), r1(p.protein * k), r1(p.carbs * k), r1(p.fat * k), r1(p.fibre * k), [u("plate", p.g)]), satFat: r1(p.satFat * k), sugars: r1(p.sugars * k), salt: Math.round(p.salt * k * 100) / 100 };
});

/*
 * Steak is logged by raw weight, as on the pack or the menu. The values above are per 100 g cooked
 * (CoFID grilled where it has the cut), so they're scaled by the cooked weight of the meat you eat per
 * gram raw: about 0.75 for a grilled steak, and 0.6 for a T-bone, which is sold with the bone in.
 */
export const STEAK_RE = /^(Rump|Sirloin|Fillet|Ribeye|T-bone|Flat iron|Bavette|Minute) steak, grilled/;
const DEFAULT_OZ: Record<string, number> = { Fillet: 6, "T-bone": 16, Minute: 5 };
function rawSteak(f: FoodItem): FoodItem {
  const cut = STEAK_RE.exec(f.name)![1];
  const y = cut === "T-bone" ? 0.6 : 0.75;
  const r1 = (v: number) => Math.round(v * y * 10) / 10;
  const want = `${DEFAULT_OZ[cut] ?? 8} oz`;
  return {
    ...f, raw: true, defaultUnit: Math.max(0, f.units.findIndex((x) => x.name === want)), typical: f.units.find((x) => x.name === want)?.g ?? 227,
    kcal: Math.round(f.kcal * y), protein: r1(f.protein), fat: r1(f.fat),
    ...(f.satFat !== undefined ? { satFat: r1(f.satFat) } : {}), ...(f.salt !== undefined ? { salt: Math.round(f.salt * y * 100) / 100 } : {}),
  };
}

export const FOOD_DB: FoodItem[] = [...BASE, ...GENERATED, ...PLATE_FOODS].map((f) => {
  const x = EXTRA[f.name];
  const caffeine = CAFFEINE[f.name] ?? f.caffeine;
  let item: FoodItem = caffeine ? { ...f, caffeine } : f;
  if (x) {
    const [satFat, sugars, salt, fiveADay, abv] = x;
    item = { ...item, satFat, sugars, salt, ...(fiveADay ? { fiveADay } : {}), ...(abv ? { abv } : {}) };
  }
  const c = COFID[f.name];
  // The app's own figures where the CoFID entry is known to be off; the CoFID code still hides the duplicate.
  if (c && APP_VALUES.has(f.name)) return { ...item, ...(c.code !== "mix" ? { cofid: c.code } : {}), abv: item.abv ?? c.abv ?? undefined };
  if (c) {
    const keep = (v: number | null, fallback: number) => (v === null ? fallback : v);
    item = {
      ...item,
      ...(c.code !== "mix" ? { cofid: c.code } : {}),
      kcal: c.kcal,
      protein: keep(c.protein, item.protein),
      carbs: keep(c.carbs, item.carbs),
      fat: keep(c.fat, item.fat),
      fibre: keep(c.fibre, item.fibre),
      satFat: c.satFat ?? item.satFat,
      sugars: c.sugars ?? item.sugars,
      salt: c.salt ?? item.salt,
      ...(c.abv ? { abv: c.abv } : {}),
    };
  }
  if (STEAK_RE.test(item.name)) return rawSteak(item);
  const checked = checkedUnits(item.name);
  return { ...item, units: checked ?? withSizes(item.units, item.unit) };
});

/** 5 a day portions, alcohol units and caffeine for an amount in grams or millilitres. */
export function extrasFor(food: { fiveADay?: FiveADayKind; abv?: number; caffeine?: number }, amount: number) {
  const out: { fiveADay?: number; fiveADayKind?: FiveADayKind; alcoholUnits?: number; caffeineMg?: number } = {};
  if (food.caffeine) out.caffeineMg = Math.round((amount * food.caffeine) / 100);
  if (food.fiveADay) {
    out.fiveADayKind = food.fiveADay;
    out.fiveADay = Math.round((amount / (food.fiveADay === "juice" ? 150 : food.fiveADay === "dried" ? 30 : 80)) * 10) / 10;
  }
  if (food.abv) out.alcoholUnits = Math.round(((amount * food.abv) / 1000) * 10) / 10;
  return out;
}

/** "2 large eggs", "½ slice", "1.5 pints". */
export function formatQty(qty: number, unit: FoodUnit): string {
  const n = qty === 0.5 ? "½" : qty === 1.5 ? "1½" : qty === 2.5 ? "2½" : String(Math.round(qty * 100) / 100);
  // '1 × 8 oz' for measures that are already a number.
  if (/^\d/.test(unit.name)) return `${n} × ${unit.name}`;
  return `${n} ${qty > 1 ? unit.plural : unit.name}`;
}
