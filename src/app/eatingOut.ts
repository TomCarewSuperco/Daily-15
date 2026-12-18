/*
 * Restaurant and takeaway meals, built from CoFID 2021 foods at typical
 * portion weights. The weights are typical UK restaurant amounts from general
 * knowledge, not measured, so every result is an estimate. Check against the
 * Food Standards Agency's Food Portion Sizes reference before release.
 */

export type Component = [code: string, grams: number];

export interface EatingOutSide {
  id: string;
  label: string;
  parts: Component[];
  /** Sides in the same group are alternatives: ticking one unticks the others. */
  group?: string;
}

/** One of several: which curry, which rice. `name` is how it reads in the logged entry. */
export interface EatingOutOption {
  id: string;
  label: string;
  parts: Component[];
  name?: string;
  /** A meal on its own (chow mein): choosing it sets the other questions to 'None'. */
  complete?: boolean;
}

export interface EatingOutPick {
  id: string;
  question: string;
  options: EatingOutOption[];
  usual: number;
}

export interface EatingOutMeal {
  id: string;
  name: string;
  cuisine: string;
  parts: Component[];
  sides: EatingOutSide[];
  /** Choose-one questions (curry, rice, bread); the entry's name is built from the answers. */
  picks?: EatingOutPick[];
  /** Searches that open this meal straight away from 'Had this at a restaurant or takeaway?'. */
  match?: RegExp;
  /** Shown under the name in the list. */
  blurb?: string;
}

export const SIZES = [
  { id: "smaller", label: "Smaller", factor: 0.8 },
  { id: "typical", label: "Typical", factor: 1 },
  { id: "generous", label: "Generous", factor: 1.25 },
] as const;

const naan: EatingOutSide = { id: "naan", label: "Naan bread", parts: [["11-973", 160]], group: "naan" };
const halfNaan: EatingOutSide = { id: "half-naan", label: "Half a naan", parts: [["11-973", 80]], group: "naan" };
const samosas: EatingOutSide = { id: "samosas", label: "2 vegetable samosas", parts: [["15-305", 100]] };
const prawnCrackers: EatingOutSide = { id: "crackers", label: "Prawn crackers", parts: [["11-1023", 30]] };
const springRolls: EatingOutSide = { id: "spring-rolls", label: "2 spring rolls", parts: [["19-327", 120]] };
const garlicBread: EatingOutSide = { id: "garlic-bread", label: "Garlic bread", parts: [["11-937", 100]] };
const chips: EatingOutSide = { id: "chips", label: "Chips", parts: [["13-485", 200]] };
const fries: EatingOutSide = { id: "fries", label: "Fries", parts: [["13-486", 120]] };
const coleslaw: EatingOutSide = { id: "coleslaw", label: "Coleslaw", parts: [["15-635", 80]] };
const salad: EatingOutSide = { id: "salad", label: "Side salad", parts: [["13-520", 60], ["13-517", 50]] };
const iceCream: EatingOutSide = { id: "ice-cream", label: "Scoop of ice cream", parts: [["12-508", 60]] };
const custard: EatingOutSide = { id: "custard", label: "Custard", parts: [["12-573", 100]] };
const pilau: Component = ["11-968", 250];

/*
 * Curry house: the curry, rice and bread are choices, starters and sides are ticks. A takeaway
 * main is about 400 g. Codes starting 'db:' are the app's own foods (estimates where CoFID has
 * no entry), looked up by name.
 */
const CURRY = (id: string, label: string, code: string, name = label): EatingOutOption => ({ id, label, parts: [[code, 400]], name });
const CURRY_HOUSE: EatingOutMeal = {
  id: "curry-house",
  name: "Curry, restaurant or takeaway",
  cuisine: "Indian",
  blurb: "Choose the curry, rice, bread and sides",
  match: /^(?!.*\b(thai|chinese|katsu|massaman|japanese|jerk|goat|curry (paste|powder|sauce|leaves))\b)(?=.*\b(curry|curries|korma|tikka|masala|jalfrezi|madras|bhuna|balti|vindaloo|rogan josh|butter chicken|dhal|dahl|dal|chana|indian|naan|bhaji|poppadoms?|papadums?)\b)/,
  parts: [],
  picks: [
    {
      id: "curry", question: "Which curry?", usual: 0,
      options: [
        CURRY("tikka", "Tikka masala", "19-296", "Chicken tikka masala"),
        CURRY("korma", "Korma", "19-565", "Chicken korma"),
        CURRY("jalfrezi", "Jalfrezi", "db:Chicken jalfrezi", "Chicken jalfrezi"),
        CURRY("madras", "Madras", "db:Chicken madras", "Chicken madras"),
        CURRY("butter", "Butter chicken", "db:Butter chicken"),
        CURRY("bhuna", "Bhuna", "db:Chicken bhuna", "Chicken bhuna"),
        CURRY("balti", "Balti", "19-449", "Chicken balti"),
        CURRY("vindaloo", "Vindaloo", "19-567", "Chicken vindaloo"),
        CURRY("rogan", "Lamb rogan josh", "19-595"),
        CURRY("lamb-vindaloo", "Lamb vindaloo", "19-599"),
        CURRY("beef", "Beef curry", "19-549"),
        CURRY("prawn-madras", "Prawn madras", "16-366"),
        CURRY("prawn-bhuna", "Prawn bhuna", "16-365"),
        CURRY("dhal", "Tarka dhal", "15-764"),
        CURRY("chana", "Chana masala", "15-108"),
        CURRY("veg", "Vegetable curry", "15-789"),
      ],
    },
    {
      id: "rice", question: "Rice", usual: 0,
      options: [
        { id: "pilau", label: "Pilau", parts: [pilau], name: "pilau rice" },
        { id: "boiled", label: "Plain boiled", parts: [["11-858", 250]], name: "boiled rice" },
        { id: "egg", label: "Egg fried", parts: [["11-444", 250]], name: "egg fried rice" },
        { id: "half", label: "Half a portion", parts: [["11-968", 125]], name: "half pilau rice" },
        { id: "none", label: "None", parts: [] },
      ],
    },
    {
      id: "bread", question: "Bread", usual: 0,
      options: [
        { id: "none", label: "None", parts: [] },
        { id: "naan", label: "Naan", parts: [["11-973", 160]], name: "naan" },
        { id: "half-naan", label: "Half a naan", parts: [["11-973", 80]], name: "half a naan" },
        { id: "peshwari", label: "Peshwari naan", parts: [["11-910", 160]], name: "peshwari naan" },
        { id: "chapati", label: "2 chapatis", parts: [["11-987", 90]], name: "2 chapatis" },
      ],
    },
  ],
  sides: [
    { id: "poppadoms", label: "2 poppadoms and chutney", parts: [["11-998", 26], ["17-343", 30]] },
    { id: "bhaji", label: "2 onion bhajis", parts: [["15-828", 100]] },
    samosas,
    { id: "pakora", label: "Vegetable pakora", parts: [["15-620", 100]] },
    { id: "saag", label: "Saag aloo, side", parts: [["15-695", 150]] },
    { id: "bombay", label: "Bombay potatoes, side", parts: [["15-739", 150]] },
    { id: "dhal-side", label: "Tarka dhal, side", parts: [["15-764", 150]] },
    { id: "raita", label: "Raita", parts: [["17-832", 60]] },
    { id: "chips", label: "Chips", parts: [["13-485", 150]] },
  ],
};

/*
 * Chinese takeaway: the main and the rice or noodles are choices, starters and sides are ticks.
 * A takeaway main is a foil tray of about 350 g; rice about 300 g.
 */
const MAIN = (id: string, label: string, code: string, grams = 350, complete = false): EatingOutOption => ({ id, label, parts: [[code, grams]], name: label, ...(complete ? { complete } : {}) });
const CHINESE: EatingOutMeal = {
  id: "chinese",
  name: "Chinese, restaurant or takeaway",
  cuisine: "Chinese",
  blurb: "Choose the main, rice or noodles, and sides",
  match: /\b(chinese|chow mein|sweet (and|&) sour|black bean sauce|(chicken|beef|pork) (in )?black bean|(chicken|beef|prawns?) (with |and )?cashew|cashew (chicken|nut chicken)|kung pao|szechuan|sichuan|lemon chicken|chilli beef|salt (and|&) pepper (chicken|chips|squid|ribs)|char siu|oyster sauce|(egg|special) fried rice|singapore noodles|prawn crackers?|spring rolls?|prawn toast|crispy duck|crispy seaweed|spare ribs)\b/,
  parts: [],
  picks: [
    {
      id: "main", question: "Which main?", usual: 0,
      options: [
        MAIN("sweet-sour-chicken", "Sweet and sour chicken", "19-324"),
        MAIN("sweet-sour-pork", "Sweet and sour pork", "19-304"),
        MAIN("black-bean-chicken", "Chicken in black bean sauce", "19-570"),
        MAIN("black-bean-beef", "Beef in black bean sauce", "19-460"),
        MAIN("cashew", "Chicken with cashew nuts", "19-569"),
        MAIN("kung-pao", "Kung pao chicken", "db:Kung pao chicken, takeaway"),
        MAIN("lemon", "Lemon chicken", "19-602"),
        MAIN("chilli-beef", "Crispy chilli beef", "db:Crispy chilli beef, takeaway", 300),
        MAIN("salt-pepper", "Salt and pepper chicken", "db:Salt and pepper chicken, takeaway", 300),
        MAIN("char-siu", "Char siu pork", "db:Char siu pork", 250),
        MAIN("oyster", "Beef in oyster sauce", "db:Beef in oyster sauce, takeaway"),
        MAIN("szechuan", "Szechuan prawns", "16-335"),
        MAIN("veg", "Mixed vegetables", "15-364"),
        MAIN("chow-mein", "Chicken chow mein", "19-321", 450, true),
        MAIN("singapore", "Singapore noodles", "db:Singapore noodles, takeaway", 400, true),
      ],
    },
    {
      id: "rice", question: "Rice or noodles", usual: 0,
      options: [
        { id: "egg", label: "Egg fried rice", parts: [["11-444", 300]], name: "egg fried rice" },
        { id: "boiled", label: "Boiled rice", parts: [["11-858", 300]], name: "boiled rice" },
        { id: "special", label: "Special fried rice", parts: [["db:Special fried rice, takeaway", 300]], name: "special fried rice" },
        { id: "noodles", label: "Noodles", parts: [["11-1096", 250]], name: "noodles" },
        { id: "chips", label: "Chips", parts: [["13-485", 200]], name: "chips" },
        { id: "half", label: "Half egg fried rice", parts: [["11-444", 150]], name: "half egg fried rice" },
        { id: "none", label: "None", parts: [] },
      ],
    },
  ],
  sides: [
    { id: "crackers", label: "Prawn crackers", parts: [["11-1023", 30]] },
    { id: "spring-rolls", label: "2 spring rolls", parts: [["19-327", 120]] },
    { id: "prawn-toast", label: "Sesame prawn toast, 4 pieces", parts: [["16-367", 80]] },
    { id: "seaweed", label: "Crispy seaweed", parts: [["db:Crispy seaweed, takeaway", 40]] },
    { id: "satay", label: "Chicken satay, 3 skewers", parts: [["19-323", 120]] },
    { id: "ribs", label: "Spare ribs", parts: [["19-264", 200]] },
    { id: "duck", label: "Quarter crispy duck with pancakes", parts: [["18-490", 150], ["11-922", 60]] },
    { id: "salt-pepper-chips", label: "Salt and pepper chips", parts: [["db:Salt and pepper chips", 200]] },
    { id: "curry-sauce", label: "Curry sauce", parts: [["db:Chinese curry sauce, takeaway", 150]] },
    { id: "sweet-sour-sauce", label: "Sweet and sour sauce", parts: [["17-336", 60]] },
  ],
};

export const MEALS_OUT: EatingOutMeal[] = [
  // Indian
  CURRY_HOUSE,
  { id: "biryani", name: "Lamb biryani", cuisine: "Indian", parts: [["19-591", 450]], sides: [naan, halfNaan, samosas] },
  // Chinese and Thai
  CHINESE,
  { id: "thai-green", name: "Thai green chicken curry with rice", cuisine: "Thai", match: /\bthai\b|\bgreen curry\b/, parts: [["19-465", 350], ["11-875", 250]], sides: [prawnCrackers, springRolls] },
  // British and pub
  { id: "fish-chips", name: "Cod and chips", cuisine: "British", parts: [["16-428", 220], ["13-485", 300]], sides: [{ id: "mushy-peas", label: "Mushy peas", parts: [["13-563", 100]] }, { id: "ketchup", label: "Ketchup", parts: [["17-709", 20]] }] },
  { id: "scampi", name: "Scampi and chips", cuisine: "British", parts: [["16-443", 150], ["13-485", 250]], sides: [{ id: "peas", label: "Peas", parts: [["13-536", 80]] }, salad] },
  { id: "roast-beef", name: "Roast beef dinner", cuisine: "British", parts: [["18-062", 120], ["13-534", 200], ["11-960", 40], ["13-497", 80], ["13-536", 80], ["17-725", 100]], sides: [{ id: "stuffing", label: "Stuffing", parts: [["11-1000", 50]] }, { id: "cauli-cheese", label: "Cauliflower cheese", parts: [["15-637", 120]] }] },
  { id: "roast-chicken", name: "Roast chicken dinner", cuisine: "British", parts: [["18-330", 150], ["13-534", 200], ["11-960", 40], ["13-497", 80], ["13-536", 80], ["17-725", 100]], sides: [{ id: "stuffing", label: "Stuffing", parts: [["11-1000", 50]] }, { id: "cauli-cheese", label: "Cauliflower cheese", parts: [["15-637", 120]] }] },
  { id: "steak-chips", name: "Sirloin steak and chips", cuisine: "British", parts: [["18-070", 225], ["13-485", 200], ["13-518", 80], ["13-546", 60]], sides: [{ id: "peppercorn", label: "Peppercorn or creamy sauce (about)", parts: [["12-332", 50]] }, salad, { id: "extra-chips", label: "Extra chips", parts: [["13-485", 100]] }] },
  { id: "shepherds-pie", name: "Shepherd's or cottage pie", cuisine: "British", parts: [["19-494", 400], ["13-536", 80]], sides: [{ id: "veg", label: "Extra veg", parts: [["13-497", 80]] }] },
  { id: "full-english", name: "Full English breakfast", cuisine: "British", parts: [["19-509", 100], ["19-500", 50], ["12-944", 60], ["13-532", 135], ["11-1001", 60], ["13-546", 60], ["13-518", 80]], sides: [{ id: "black-pudding", label: "Black pudding", parts: [["19-114", 40]] }, { id: "extra-egg", label: "Extra egg", parts: [["12-944", 60]] }, { id: "extra-toast", label: "Extra toast", parts: [["11-1001", 30]] }] },
  // Fast food and takeaway
  { id: "burger-fries", name: "Burger and fries", cuisine: "Fast food", parts: [["19-544", 250], ["13-486", 120]], sides: [coleslaw, { id: "extra-fries", label: "Large fries instead", parts: [["13-486", 60]] }] },
  { id: "doner", name: "Doner kebab in pitta with salad", cuisine: "Takeaway", parts: [["19-526", 400]], sides: [chips] },
  { id: "pizza-margherita", name: "Cheese and tomato pizza, whole", cuisine: "Italian", parts: [["11-936", 450]], sides: [garlicBread, salad] },
  { id: "pizza-chicken", name: "Chicken pizza, whole", cuisine: "Italian", parts: [["11-1012", 450]], sides: [garlicBread, salad] },
  // Italian
  { id: "lasagne", name: "Lasagne", cuisine: "Italian", parts: [["19-481", 400]], sides: [garlicBread, salad, fries] },
  { id: "bolognese", name: "Spaghetti bolognese", cuisine: "Italian", parts: [["19-628", 450]], sides: [garlicBread, salad] },
  { id: "carbonara", name: "Spaghetti carbonara", cuisine: "Italian", parts: [["11-722", 250], ["17-625", 150]], sides: [garlicBread, salad] },
  { id: "risotto", name: "Chicken risotto", cuisine: "Italian", parts: [["19-566", 400]], sides: [garlicBread, salad] },
  // Mexican and other
  { id: "fajitas", name: "Chicken fajitas", cuisine: "Mexican", parts: [["19-464", 200], ["11-925", 120], ["17-797", 50], ["12-346", 30]], sides: [{ id: "tortilla-chips", label: "Tortilla chips", parts: [["17-644", 50]] }] },
  { id: "chilli", name: "Chilli con carne with rice", cuisine: "Mexican", parts: [["19-478", 350], ["11-858", 200]], sides: [{ id: "tortilla-chips", label: "Tortilla chips", parts: [["17-644", 50]] }, { id: "cheese", label: "Grated cheese", parts: [["12-346", 30]] }] },
  { id: "sushi", name: "Sushi, 8 to 10 pieces", cuisine: "Japanese", parts: [["16-361", 180], ["15-617", 100]], sides: [] },
  // Desserts
  { id: "cheesecake", name: "Cheesecake, slice", cuisine: "Dessert", parts: [["12-562", 120]], sides: [iceCream] },
  { id: "brownie", name: "Chocolate brownie", cuisine: "Dessert", parts: [["11-1127", 80]], sides: [iceCream] },
  { id: "crumble", name: "Fruit crumble", cuisine: "Dessert", parts: [["11-1056", 150]], sides: [custard, iceCream] },
];

export const CUISINES = [...new Set(MEALS_OUT.map((m) => m.cuisine))];

/** The meal a search names ('curry', 'korma'), to open straight from the restaurant prompt. */
export const mealOutFor = (query: string) => {
  const q = query.trim().toLowerCase();
  return q.length >= 3 ? MEALS_OUT.find((m) => m.match?.test(q)) : undefined;
};

/** The logged name: 'Chicken korma, pilau rice and naan'. */
export function mealOutName(meal: EatingOutMeal, chosen: Record<string, string>): string {
  if (!meal.picks) return meal.name;
  const names = meal.picks.map((p) => p.options.find((o) => o.id === chosen[p.id])?.name).filter((n): n is string => !!n);
  if (!names.length) return meal.name;
  const [main, ...rest] = names;
  const tail = rest.length > 1 ? `${rest.slice(0, -1).join(", ")} and ${rest[rest.length - 1]}` : rest[0];
  return tail ? `${main}, ${tail}` : main;
}
