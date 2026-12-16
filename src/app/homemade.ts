import type { CustomFood, Nutrients } from "./types";

/*
 * Homemade builds: protein balls, energy balls and flapjack. Tick what went in,
 * count spoons and scoops, choose a piece size. The batch is saved as one of
 * 'My foods', measured per ball or per piece.
 *
 * Nutrients per 100 g are CoFID 2021 where it has the food, label averages
 * otherwise (whey, chia, almond butter, maple syrup).
 */

type Per100 = [kcal: number, protein: number, carbs: number, fat: number, fibre: number, satFat: number, sugars: number, salt: number];

export interface Ingredient {
  key: string;
  label: string;
  unit: string;
  plural: string;
  /** Grams in one unit. */
  g: number;
  /** Stepper increment. */
  step: number;
  n: Per100;
  /** Oil floats, so some stays in the bowl when broth is left. */
  oil?: boolean;
}

const I = (key: string, label: string, unit: string, plural: string, g: number, n: Per100, step = 1, oil = false): Ingredient => ({ key, label, unit, plural, g, step, n, ...(oil ? { oil } : {}) });

export const INGREDIENTS: Record<string, Ingredient> = Object.fromEntries(
  [
    I("oats", "Porridge oats", "mug", "mugs", 100, [381, 10.9, 70.7, 8.1, 7.8, 1.3, 0.3, 0], 0.5),
    I("whey", "Protein powder", "scoop", "scoops", 30, [380, 75, 8, 6, 0, 3, 6, 0.4]),
    I("peanut", "Peanut butter", "tablespoon", "tablespoons", 16, [607, 22.8, 13.1, 51.8, 6.6, 12.8, 6.7, 0.88]),
    I("almondButter", "Almond butter", "tablespoon", "tablespoons", 15, [620, 24, 6, 55, 8, 4.5, 4, 0.01]),
    I("honey", "Honey", "tablespoon", "tablespoons", 20, [288, 0.4, 76.4, 0, 0, 0, 76.4, 0.03]),
    I("maple", "Maple syrup", "tablespoon", "tablespoons", 20, [260, 0, 67, 0, 0, 0, 60, 0.02]),
    I("dates", "Medjool dates", "date", "dates", 22, [235, 2.4, 58.7, 0.6, 7.5, 0.3, 58, 0.03]),
    I("nuts", "Almonds or cashews", "handful", "handfuls", 30, [554, 21.2, 5.3, 49.9, 12.5, 3.8, 4.5, 0], 0.5),
    I("cocoa", "Cocoa powder", "tablespoon", "tablespoons", 6, [312, 18.5, 11.5, 21.7, 12.1, 12.8, 0, 0.05]),
    I("coconut", "Desiccated coconut", "tablespoon", "tablespoons", 6, [604, 5.6, 6.4, 62, 13.7, 53.4, 6.4, 0.07]),
    I("chia", "Chia seeds", "tablespoon", "tablespoons", 12, [486, 17, 8, 31, 34, 3.3, 0, 0.04]),
    I("choc", "Dark chocolate chips", "tablespoon", "tablespoons", 15, [510, 5, 63.5, 28, 2.5, 16.8, 62.6, 0.01]),
    I("raisins", "Raisins", "handful", "handfuls", 30, [256, 3, 62.6, 1, 2.7, 0.1, 62.6, 0.04], 0.5),
    I("milk", "Milk", "tablespoon", "tablespoons", 15, [46, 3.5, 4.7, 1.7, 0, 1.1, 4.7, 0.1]),
    I("butter", "Butter", "quarter block", "quarter blocks", 62.5, [744, 0.6, 0.6, 82.2, 0, 52.1, 0.6, 1.82], 0.5),
    I("syrup", "Golden syrup", "tablespoon", "tablespoons", 20, [298, 0.3, 79, 0, 0, 0, 79, 0.68]),
    I("sugar", "Brown sugar", "tablespoon", "tablespoons", 12, [380, 0.1, 101.3, 0, 0, 0, 101.3, 0.08]),
    // Broth bowls. The broth itself is per ml (g = 1) and measured by the bowl size.
    I("brothCube", "Stock cube or pot", "ml", "ml", 1, [7, 0.3, 0.6, 0.3, 0, 0.1, 0.3, 0.9]),
    I("brothBone", "Bone broth, shop-bought", "ml", "ml", 1, [30, 6.5, 0.5, 0.4, 0, 0.1, 0.2, 0.4]),
    I("brothSkimmed", "Homemade, fat skimmed", "ml", "ml", 1, [15, 2.5, 0.5, 0.4, 0, 0.1, 0.2, 0.3]),
    I("brothFat", "Homemade, fat left in", "ml", "ml", 1, [40, 3, 0.5, 3, 0, 0.9, 0.2, 0.3]),
    I("chicken", "Shredded chicken", "handful", "handfuls", 40, [153, 30.2, 0, 3.6, 0, 1, 0, 0.15], 0.5),
    I("egg", "Boiled egg", "egg", "eggs", 50, [143, 14.1, 0, 9.6, 0, 2.7, 0, 0.38], 0.5),
    I("tofu", "Tofu", "handful", "handfuls", 50, [144, 15, 3, 8.7, 2.3, 1.3, 0.5, 0.02], 0.5),
    I("eggNoodles", "Egg noodles", "nest", "nests", 160, [143, 5, 30.7, 0.9, 2.6, 0.1, 0, 0.3], 0.5),
    I("riceNoodles", "Rice noodles", "nest", "nests", 150, [89, 1.9, 21.3, 0.2, 1.1, 0.1, 0, 0.01], 0.5),
    I("pakChoi", "Pak choi", "half head", "half heads", 50, [14, 1.5, 1.9, 0.1, 2, 0, 1.5, 0.1]),
    I("mushrooms", "Mushrooms", "handful", "handfuls", 60, [7, 1, 0.3, 0.2, 0.7, 0, 0.3, 0.01]),
    I("spinach", "Spinach or greens", "handful", "handfuls", 30, [25, 2.8, 1.6, 0.8, 2.1, 0.1, 1.5, 0.35]),
    I("beansprouts", "Beansprouts", "handful", "handfuls", 40, [31, 2.9, 4, 0.5, 1.5, 0.1, 2.2, 0.01]),
    I("sweetcorn", "Sweetcorn", "heaped tablespoon", "heaped tablespoons", 27, [78, 2.6, 13.9, 1.7, 3.1, 0.3, 7.5, 0]),
    I("springOnion", "Spring onion", "spring onion", "spring onions", 15, [23, 2, 3, 0.5, 1.5, 0.1, 2.8, 0.02]),
    I("soy", "Soy sauce", "tablespoon", "tablespoons", 15, [79, 3, 17.9, 0, 0, 0, 16.4, 13.75], 0.5),
    I("miso", "Miso paste", "tablespoon", "tablespoons", 18, [200, 12, 26, 6, 5, 1, 6, 11], 0.5),
    I("sesameOil", "Sesame oil", "teaspoon", "teaspoons", 5, [898, 0.2, 0, 99.7, 0, 14.6, 0, 0.01], 1, true),
    // Chilli oil or crisp: an average of label values, mostly oil.
    I("chilliOil", "Chilli oil or crisp", "teaspoon", "teaspoons", 5, [830, 1, 5, 90, 1, 12, 1, 1.5], 1, true),
    // Cheese boards. Cheeses and crackers are CoFID 2021 or close to it; chutney is a typical label.
    I("cheddar", "Cheddar or other hard cheese", "matchbox-size piece", "matchbox-size pieces", 30, [416, 25.4, 0.1, 34.9, 0, 21.7, 0.1, 1.81], 0.5),
    I("brie", "Brie or Camembert", "small wedge", "small wedges", 30, [320, 19.3, 0.5, 26.9, 0, 16.8, 0.5, 1.4], 0.5),
    I("blue", "Stilton or other blue", "matchbox-size piece", "matchbox-size pieces", 30, [410, 23.7, 0.1, 35, 0, 23, 0.1, 2], 0.5),
    I("goats", "Goat's cheese", "slice", "slices", 25, [320, 21, 1, 26, 0, 18, 1, 1.3], 0.5),
    I("creamCrackers", "Cream crackers", "cracker", "crackers", 8, [445, 8.9, 69.7, 16.4, 3.9, 7.4, 1.5, 0.96]),
    I("oatcakes", "Oatcakes", "oatcake", "oatcakes", 10, [453, 9.3, 62.8, 20, 9.4, 5.7, 3.2, 1.99]),
    I("waterBiscuits", "Water biscuits", "biscuit", "biscuits", 6, [410, 10, 75, 7.5, 3, 3, 2, 1]),
    I("crispbread", "Rye crispbread", "crispbread", "crispbreads", 10, [284, 8.6, 63.4, 1.4, 20, 0.2, 3.4, 0.66]),
    I("baguette", "Crusty bread", "slice", "slices", 30, [263, 9, 52, 1.6, 2.4, 0.3, 2.5, 1.2]),
    I("grapes", "Grapes", "small bunch", "small bunches", 80, [66, 0.4, 15.4, 0.1, 0.7, 0, 15.4, 0], 0.5),
    I("chutney", "Chutney or pickle", "tablespoon", "tablespoons", 15, [160, 0.5, 38, 0.3, 1.5, 0, 35, 1.4]),
    I("butterKnob", "Butter", "knob", "knobs", 10, [744, 0.6, 0.6, 82.2, 0, 52.1, 0.6, 1.82]),
    I("celery", "Celery", "stick", "sticks", 40, [8, 0.5, 0.9, 0.2, 1.1, 0, 0.9, 0.15]),
    // Wraps. Tortillas are CoFID 2021 (11-925) or typical labels; steak is CoFID grilled rump; the rest
    // CoFID or close to it, except the sauces, which are typical labels.
    I("tortilla", "Tortilla wrap", "wrap", "wraps", 62, [285, 7.8, 48.6, 6.8, 2.8, 2.5, 2.5, 1.18]),
    I("tortillaLarge", "Large tortilla wrap", "wrap", "wraps", 80, [285, 7.8, 48.6, 6.8, 2.8, 2.5, 2.5, 1.18]),
    I("tortillaWholemeal", "Wholemeal wrap", "wrap", "wraps", 62, [270, 9, 43, 6, 6, 2.3, 2.5, 1.05]),
    I("tortillaLight", "Low-calorie wrap", "wrap", "wraps", 40, [250, 9, 40, 4, 8, 1, 2, 1.1]),
    I("steakStrips", "Sliced steak", "palm-size portion (about 100 g cooked)", "palm-size portions (about 100 g cooked)", 100, [203, 29.5, 0, 9.4, 0, 4, 0, 0.13], 0.5),
    I("halloumi", "Halloumi", "slice", "slices", 25, [316, 21.3, 1.6, 24.7, 0, 17, 1.6, 2.7]),
    I("falafel", "Falafel", "falafel", "falafels", 17, [258, 7.6, 22.8, 15.2, 5.5, 1.6, 1.6, 0.73]),
    I("pepperOnion", "Fried peppers and onions", "handful", "handfuls", 50, [70, 1, 7, 4, 1.8, 0.5, 5, 0.01], 0.5),
    I("lettuce", "Lettuce or salad leaves", "handful", "handfuls", 20, [15, 1, 1.7, 0.3, 1.2, 0, 1.5, 0.01], 0.5),
    I("tomato", "Tomato", "slice", "slices", 15, [18, 0.7, 3.1, 0.3, 1, 0.1, 3.1, 0.02]),
    I("gratedCheese", "Grated cheese", "handful", "handfuls", 20, [416, 25.4, 0.1, 34.9, 0, 21.7, 0.1, 1.81], 0.5),
    I("guac", "Avocado or guacamole", "tablespoon", "tablespoons", 20, [170, 1.6, 3, 16, 3.5, 3.5, 1, 0.4]),
    I("sourCream", "Soured cream", "tablespoon", "tablespoons", 15, [205, 2.9, 3.8, 19.9, 0, 12.4, 3.8, 0.1]),
    I("salsa", "Salsa", "tablespoon", "tablespoons", 15, [40, 1.3, 7, 0.3, 1.5, 0, 5, 1]),
    I("mayo", "Mayonnaise", "tablespoon", "tablespoons", 15, [691, 1.1, 1.7, 75.6, 0, 6, 1.3, 1.1]),
    I("lightMayo", "Light mayonnaise", "tablespoon", "tablespoons", 15, [288, 1, 8, 28, 0, 2.5, 5, 1.4]),
    I("peppercorn", "Peppercorn sauce", "tablespoon", "tablespoons", 20, [120, 2, 6, 9.5, 0.3, 6, 2, 1]),
    I("hotSauce", "Hot sauce", "teaspoon", "teaspoons", 5, [100, 2, 20, 1, 1, 0.1, 15, 5]),
    // Overnight oats, one pot. Milks are per ml (g = 1); CoFID 2021 or typical labels for the plant drinks.
    I("oatsPot", "Porridge oats", "portion (40 g)", "portions (40 g)", 40, [381, 10.9, 70.7, 8.1, 7.8, 1.3, 0.3, 0], 0.5),
    I("milkSemi", "Semi-skimmed milk", "ml", "ml", 1, [46, 3.5, 4.7, 1.7, 0, 1.1, 4.7, 0.1], 25),
    I("milkWhole", "Whole milk", "ml", "ml", 1, [63, 3.4, 4.6, 3.6, 0, 2.3, 4.6, 0.1], 25),
    I("milkSkimmed", "Skimmed milk", "ml", "ml", 1, [34, 3.5, 5, 0.1, 0, 0.1, 5, 0.1], 25),
    I("oatDrink", "Oat drink", "ml", "ml", 1, [45, 0.5, 6.5, 1.5, 0.8, 0.2, 3.3, 0.1], 25),
    I("almondDrink", "Almond drink, unsweetened", "ml", "ml", 1, [13, 0.4, 0, 1.1, 0.3, 0.1, 0, 0.13], 25),
    I("greekYog", "Greek yoghurt", "tablespoon", "tablespoons", 30, [133, 5.7, 4.8, 10.2, 0, 7, 4.8, 0.13]),
    I("greekYogFree", "0% Greek-style yoghurt", "tablespoon", "tablespoons", 30, [57, 10.3, 4, 0.2, 0, 0.1, 4, 0.1]),
    I("berries", "Berries", "handful", "handfuls", 80, [40, 0.9, 7.5, 0.3, 2.4, 0, 7, 0], 0.5),
    I("bananaHalf", "Banana", "half banana", "half bananas", 55, [95, 1.2, 20.3, 0.3, 1.4, 0.1, 18.1, 0]),
    I("apple", "Grated apple", "half apple", "half apples", 75, [51, 0.6, 11.6, 0.1, 1.8, 0, 11.6, 0]),
    I("flax", "Ground flaxseed", "tablespoon", "tablespoons", 10, [534, 18.3, 1.6, 42.2, 27.3, 3.7, 1.6, 0.08]),
    I("seeds", "Mixed seeds", "tablespoon", "tablespoons", 10, [580, 24, 9, 49, 6, 6, 1, 0.02]),
    I("honeyTsp", "Honey", "teaspoon", "teaspoons", 7, [288, 0.4, 76.4, 0, 0, 0, 76.4, 0.03]),
    I("mapleTsp", "Maple syrup", "teaspoon", "teaspoons", 7, [260, 0, 67, 0, 0, 0, 60, 0.02]),
    // Salads, one bowl. CoFID 2021 or close to it; dressings are typical labels.
    I("cucumber", "Cucumber", "handful", "handfuls", 40, [10, 0.7, 1.2, 0.1, 0.6, 0, 1.2, 0.01], 0.5),
    I("pepper", "Peppers", "handful", "handfuls", 40, [26, 1, 4.6, 0.3, 1.6, 0.1, 4.2, 0], 0.5),
    I("redOnion", "Red onion", "tablespoon, chopped", "tablespoons, chopped", 15, [37, 1.2, 7.9, 0.2, 1.4, 0, 5, 0]),
    I("beetroot", "Beetroot", "handful", "handfuls", 40, [46, 1.7, 9.5, 0, 1.9, 0, 8, 0.2], 0.5),
    I("olives", "Olives", "handful", "handfuls", 30, [103, 1, 0, 11, 3, 1.7, 0, 2.3], 0.5),
    I("beans", "Mixed beans", "heaped tablespoon", "heaped tablespoons", 40, [95, 6.5, 12.5, 0.6, 6, 0.1, 1, 0.3]),
    I("chickpeas", "Chickpeas", "heaped tablespoon", "heaped tablespoons", 40, [115, 7.2, 13.5, 2.9, 4.1, 0.3, 0.4, 0.25]),
    I("quinoa", "Quinoa, cooked", "heaped tablespoon", "heaped tablespoons", 40, [120, 4.4, 21.3, 1.9, 2.8, 0.2, 0.9, 0.01]),
    I("couscous", "Couscous, cooked", "heaped tablespoon", "heaped tablespoons", 40, [112, 3.8, 23, 0.2, 1.4, 0, 0.1, 0.01]),
    I("tuna", "Tuna, tinned in water", "half tin", "half tins", 55, [108, 25, 0, 0.8, 0, 0.2, 0, 0.6], 0.5),
    I("feta", "Feta", "matchbox-size piece", "matchbox-size pieces", 30, [270, 15.6, 1.5, 22.8, 0, 15, 1.5, 2.7], 0.5),
    I("salmon", "Salmon, cooked", "fillet", "fillets", 120, [215, 24, 0, 13, 0, 2.5, 0, 0.1], 0.5),
    I("prawns", "Prawns", "handful", "handfuls", 60, [99, 22.6, 0, 0.9, 0, 0.2, 0, 0.9], 0.5),
    I("avocadoHalf", "Avocado", "half avocado", "half avocados", 70, [190, 1.9, 1.9, 19.5, 3.4, 4.1, 0.5, 0.02], 0.5),
    I("croutons", "Croutons", "handful", "handfuls", 15, [430, 10, 62, 15, 3, 3, 4, 1.6]),
    I("oliveOil", "Olive oil", "tablespoon", "tablespoons", 14, [899, 0, 0, 99.9, 0, 14, 0, 0], 0.5),
    I("vinaigrette", "Vinaigrette", "tablespoon", "tablespoons", 15, [462, 0.3, 4.5, 49.4, 0, 7, 4, 1.4], 0.5),
    I("caesar", "Caesar dressing", "tablespoon", "tablespoons", 15, [480, 2.5, 3.5, 50, 0, 7.5, 2.5, 2.4], 0.5),
    I("balsamic", "Balsamic glaze", "tablespoon", "tablespoons", 15, [250, 0.5, 55, 0, 0, 0, 50, 0.1], 0.5),
    I("lightDressing", "Light dressing", "tablespoon", "tablespoons", 15, [100, 0.5, 9, 6, 0, 0.8, 7, 1.5], 0.5),
  ].map((i) => [i.key, i]),
);

export interface PieceSize {
  label: string;
  hint: string;
  g: number;
}

export interface Build {
  key: string;
  title: string;
  /** A batch cut into pieces, or one bowl measured by how much broth. */
  kind?: "batch" | "bowl" | "plate";
  /** Choose one: the broth, or the wrap. */
  base?: string[];
  /** The line under the search prompt. */
  blurb?: string;
  /** The question for the base, when it isn't broth. */
  baseLabel?: string;
  /** Fillings named in a search ('steak wrap'): ticking one leaves the others out. */
  named?: Record<string, string>;
  prompt?: string;
  /** Saved as this name in My foods. */
  name: string;
  piece: string;
  pieces: string;
  match: RegExp;
  sizes: PieceSize[];
  /** Index into sizes. */
  size: number;
  /** Ingredients offered, with the usual amount. 0 means offered but not ticked. */
  usual: [key: string, qty: number][];
}

const BALLS: PieceSize[] = [
  { label: "Small", hint: "bite size, about 20 g", g: 20 },
  { label: "Medium", hint: "walnut size, about 30 g", g: 30 },
  { label: "Large", hint: "golf ball, about 40 g", g: 40 },
];

export const BUILDS: Build[] = [
  {
    key: "protein-balls",
    title: "Protein balls",
    name: "Protein balls, homemade",
    piece: "ball",
    pieces: "balls",
    match: /\bprotein (balls?|bites?|bombs?)\b/,
    sizes: BALLS,
    size: 1,
    usual: [["oats", 1], ["whey", 2], ["peanut", 4], ["honey", 3], ["almondButter", 0], ["maple", 0], ["dates", 0], ["cocoa", 0], ["coconut", 0], ["chia", 0], ["choc", 0], ["milk", 0]],
  },
  {
    key: "energy-balls",
    title: "Energy balls",
    name: "Energy balls, homemade",
    piece: "ball",
    pieces: "balls",
    match: /\b(energy|bliss|date|oat) (balls?|bites?)\b/,
    sizes: BALLS,
    size: 1,
    usual: [["dates", 8], ["nuts", 2], ["cocoa", 2], ["oats", 0], ["peanut", 0], ["almondButter", 0], ["coconut", 0], ["chia", 0], ["choc", 0], ["honey", 0], ["maple", 0], ["raisins", 0]],
  },
  {
    key: "flapjack",
    title: "Flapjack",
    name: "Flapjack, homemade",
    piece: "piece",
    pieces: "pieces",
    match: /\b(flapjacks?|oat bars?)\b/,
    sizes: [
      { label: "Small square", hint: "about 35 g", g: 35 },
      { label: "Bar", hint: "about 60 g", g: 60 },
      { label: "Large slice", hint: "about 90 g", g: 90 },
    ],
    size: 1,
    usual: [["oats", 2.5], ["butter", 2], ["sugar", 8], ["syrup", 3], ["raisins", 0], ["choc", 0], ["coconut", 0], ["peanut", 0], ["honey", 0]],
  },
  {
    key: "cheese-board",
    kind: "plate",
    title: "Cheese board",
    prompt: "Had a cheese board?",
    name: "Cheese board",
    piece: "plate",
    pieces: "plates",
    match: /\bcheese ?(board|plate|platter|course)s?\b|\bcheese and (biscuits|crackers)\b|\bcheese (biscuits?|crackers?)\b/,
    sizes: [{ label: "Plate", hint: "", g: 1 }],
    size: 0,
    usual: [["cheddar", 1], ["brie", 1], ["creamCrackers", 3], ["grapes", 1], ["chutney", 1], ["blue", 0], ["goats", 0], ["oatcakes", 0], ["waterBiscuits", 0], ["crispbread", 0], ["baguette", 0], ["butterKnob", 0], ["celery", 0], ["nuts", 0]],
  },
  {
    key: "wrap",
    kind: "plate",
    title: "Wrap",
    prompt: "Made a wrap?",
    blurb: "Choose the wrap, tick the filling and sauces.",
    name: "Wrap",
    piece: "wrap",
    pieces: "wraps",
    match: /\bwraps?\b/,
    base: ["tortilla", "tortillaLarge", "tortillaWholemeal", "tortillaLight"],
    baseLabel: "Which wrap?",
    named: { steak: "steakStrips", chicken: "chicken", halloumi: "halloumi", falafel: "falafel" },
    sizes: [{ label: "Wrap", hint: "", g: 1 }],
    size: 0,
    usual: [["tortilla", 1], ["steakStrips", 1], ["pepperOnion", 1], ["lettuce", 1], ["gratedCheese", 0], ["mayo", 0], ["chicken", 0], ["halloumi", 0], ["falafel", 0], ["tomato", 0], ["guac", 0], ["sourCream", 0], ["salsa", 0], ["lightMayo", 0], ["peppercorn", 0], ["hotSauce", 0]],
  },
  {
    key: "overnight-oats",
    kind: "plate",
    title: "Overnight oats",
    prompt: "Made overnight oats?",
    blurb: "Tick the oats, milk, yoghurt and toppings for one pot.",
    name: "Overnight oats",
    piece: "pot",
    pieces: "pots",
    match: /\b(overnight oats?|bircher|proats)\b/,
    sizes: [{ label: "Pot", hint: "", g: 1 }],
    size: 0,
    usual: [
      ["oatsPot", 1], ["milkSemi", 150], ["greekYog", 2], ["chia", 1], ["berries", 1], ["honeyTsp", 1],
      ["milkWhole", 0], ["milkSkimmed", 0], ["oatDrink", 0], ["almondDrink", 0], ["greekYogFree", 0], ["whey", 0], ["peanut", 0],
      ["bananaHalf", 0], ["apple", 0], ["raisins", 0], ["nuts", 0], ["flax", 0], ["seeds", 0], ["coconut", 0], ["cocoa", 0], ["choc", 0], ["mapleTsp", 0],
    ],
  },
  {
    key: "salad",
    kind: "plate",
    title: "Salad",
    prompt: "Made a salad?",
    blurb: "Tick the leaves, toppings and dressing for one bowl.",
    name: "Salad",
    piece: "bowl",
    pieces: "bowls",
    // Not salad cream, salad leaves on their own or a shop-bought salad named by brand.
    match: /\bsalads?\b(?! (cream|leaves|dressing))/,
    named: { chicken: "chicken", tuna: "tuna", egg: "egg", feta: "feta", halloumi: "halloumi", salmon: "salmon", prawn: "prawns", bean: "beans", chickpea: "chickpeas", quinoa: "quinoa", couscous: "couscous" },
    sizes: [{ label: "Bowl", hint: "", g: 1 }],
    size: 0,
    usual: [
      ["lettuce", 2], ["tomato", 3], ["cucumber", 1], ["chicken", 2], ["vinaigrette", 1],
      ["pepper", 0], ["redOnion", 0], ["sweetcorn", 0], ["beetroot", 0], ["olives", 0],
      ["tuna", 0], ["egg", 0], ["feta", 0], ["halloumi", 0], ["salmon", 0], ["prawns", 0], ["tofu", 0], ["falafel", 0],
      ["beans", 0], ["chickpeas", 0], ["quinoa", 0], ["couscous", 0],
      ["avocadoHalf", 0], ["gratedCheese", 0], ["nuts", 0], ["seeds", 0], ["croutons", 0],
      ["oliveOil", 0], ["caesar", 0], ["balsamic", 0], ["lightDressing", 0], ["mayo", 0],
    ],
  },
  {
    key: "broth",
    kind: "bowl",
    title: "Broth bowl",
    prompt: "Made a broth bowl yourself?",
    name: "Chicken broth bowl, homemade",
    piece: "bowl",
    pieces: "bowls",
    match: /\b(broth|ramen|pho|noodle soup|chicken stock)\b/,
    base: ["brothSkimmed", "brothFat", "brothBone", "brothCube"],
    sizes: [
      { label: "Mug", hint: "about 250 ml", g: 250 },
      { label: "Bowl", hint: "about 350 ml", g: 350 },
      { label: "Large bowl", hint: "about 500 ml", g: 500 },
    ],
    size: 1,
    usual: [["brothSkimmed", 1], ["chicken", 1], ["pakChoi", 1], ["mushrooms", 1], ["springOnion", 1], ["soy", 1], ["eggNoodles", 0], ["riceNoodles", 0], ["egg", 0], ["tofu", 0], ["spinach", 0], ["beansprouts", 0], ["sweetcorn", 0], ["miso", 0], ["sesameOil", 0], ["chilliOil", 0]],
  },
];

/** Broth left in the bowl: half the broth, and three quarters of the oil, are counted. */
export const LEFT_SOME = { broth: 0.5, oil: 0.75 };

/** The parts of a broth bowl: the chosen broth at the bowl size, and the rest as counted. */
export function bowlParts(build: Build, amounts: Amounts, ml: number, leftSome: boolean): Part[] {
  const base = build.base ?? [];
  const chosen = base.find((k) => (amounts[k] ?? 0) > 0) ?? base[0];
  const rest = Object.fromEntries(Object.entries(amounts).filter(([k]) => !base.includes(k)));
  const parts = partsOf(rest).map((p) => (leftSome && INGREDIENTS[p.key!]?.oil ? { ...p, qty: p.qty * LEFT_SOME.oil } : p));
  const [broth] = partsOf({ [chosen]: ml * (leftSome ? LEFT_SOME.broth : 1) });
  return broth ? [broth, ...parts] : parts;
}

/** A build for a search such as 'protein balls' or 'flapjack'. */
export function buildFor(query: string): Build | undefined {
  const q = query.trim().toLowerCase();
  // Part-typed titles count once past the first word ('protein b'), or for one-word titles ('flapj').
  const prefix = (t: string) => q.length >= 5 && t.startsWith(q) && (q.includes(" ") || !t.includes(" "));
  return BUILDS.find((b) => b.match.test(q) || prefix(b.title.toLowerCase()));
}

export type Amounts = Record<string, number>;

/** Any ingredient with grams per unit and per-100 g nutrients, including ones added from search. */
export interface Part {
  key?: string;
  label: string;
  qty: number;
  g: number;
  n: Nutrients;
}

export function partsOf(amounts: Amounts): Part[] {
  return Object.entries(amounts)
    .filter(([k, q]) => q > 0 && INGREDIENTS[k])
    .map(([k, qty]) => {
      const i = INGREDIENTS[k];
      const [kcal, protein, carbs, fat, fibre, satFat, sugars, salt] = i.n;
      return { key: k, label: i.label, qty, g: i.g, n: { kcal, protein, carbs, fat, fibre, satFat, sugars, salt } };
    });
}

/** Batch weight and nutrients per 100 g. */
export function batchOf(parts: Part[]): { grams: number; per100: Nutrients } {
  const grams = parts.reduce((t, p) => t + p.qty * p.g, 0);
  const keys = ["kcal", "protein", "carbs", "fat", "fibre", "satFat", "sugars", "salt"] as const;
  const per100 = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 } as Nutrients;
  for (const k of keys) {
    const sum = parts.reduce((t, p) => t + ((p.n[k] ?? 0) * p.qty * p.g) / 100, 0);
    const v = grams ? (sum / grams) * 100 : 0;
    const dp = k === "kcal" ? 1 : k === "salt" ? 100 : 10;
    per100[k] = Math.round(v * dp) / dp;
  }
  return { grams, per100 };
}

/** How many pieces a batch makes, at least one. */
export function piecesFrom(grams: number, size: number): number {
  return Math.max(1, Math.round(grams / size));
}

export function toCustomFood(build: Build, name: string, per100: Nutrients, size: number, id: string): CustomFood {
  return { id, name, per: 100, unit: "g", units: [{ name: build.piece, plural: build.pieces, g: size }], ...per100 };
}

const KEY = "daily15:build:";

export interface Remembered {
  amounts: Amounts;
  size: number;
  leftSome?: boolean;
}

/**
 * Where to start: last time's ingredients and size, or the usual recipe. A search that names a filling
 * ('chicken wrap') starts with that filling instead of last time's.
 */
export function startingPoint(build: Build, query = ""): Remembered & { name?: string } {
  const start = remembered(build);
  const word = Object.keys(build.named ?? {}).find((w) => new RegExp(`\\b${w}(e?s)?\\b`, "i").test(query));
  if (!word) return start;
  const fillings = Object.values(build.named!);
  const key = build.named![word];
  const amounts = Object.fromEntries(Object.entries(start.amounts).filter(([k]) => !fillings.includes(k)));
  const usual = build.usual.find(([k]) => k === key)?.[1] || INGREDIENTS[key].step * 2;
  return { ...start, amounts: { ...amounts, [key]: usual }, name: `${word[0].toUpperCase()}${word.slice(1)} ${build.title.toLowerCase()}` };
}

function remembered(build: Build): Remembered {
  try {
    const raw = localStorage.getItem(KEY + build.key);
    if (raw) {
      const r = JSON.parse(raw) as Remembered;
      if (r && typeof r.size === "number" && r.amounts) return r;
    }
  } catch {
    /* storage unavailable */
  }
  return { amounts: Object.fromEntries(build.usual.filter(([, q]) => q > 0)), size: build.size };
}

export function remember(build: Build, r: Remembered) {
  try {
    localStorage.setItem(KEY + build.key, JSON.stringify(r));
  } catch {
    /* storage unavailable */
  }
}
