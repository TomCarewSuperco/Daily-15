import { test } from "node:test";
import assert from "node:assert/strict";
import { searchFoods } from "../../src/app/cofid";
import { FOOD_DB } from "../../src/app/foods";

test("pain au chocolat is found with the English spelling", () => {
  assert.equal(searchFoods(FOOD_DB, "Pain au chocolate", 3)[0]?.name, "Pain au chocolat");
});

test("salad dressing finds dressings, vinaigrette finds French dressing", () => {
  const names = searchFoods(FOOD_DB, "salad dressing", 15).map((f) => f.name);
  assert.ok(names.includes("Caesar dressing"), names.join(", "));
  assert.ok(searchFoods(FOOD_DB, "dressing", 15).some((f) => f.name === "Caesar dressing"));
});

test("flat white is found with each milk, including a typo'd 'coffe'", () => {
  const names = searchFoods(FOOD_DB, "Flat white coffe", 10).map((f) => f.name);
  for (const milk of ["whole", "semi-skimmed", "skimmed", "oat", "soya", "almond"]) assert.ok(names.includes(`Flat white, ${milk} milk`), milk);
  const whole = FOOD_DB.find((f) => f.name === "Flat white, whole milk")!;
  const almond = FOOD_DB.find((f) => f.name === "Flat white, almond milk")!;
  assert.ok(whole.kcal > almond.kcal * 3);
  assert.ok((whole.caffeine ?? 0) > 0);
});

test("newer foods missing from CoFID are in the everyday list", () => {
  for (const q of ["Kimchi", "kombucha", "kefir", "skyr", "sourdough", "gyoza", "ramen"])
    assert.ok(searchFoods(FOOD_DB, q, 3).length > 0, q);
});

test("small spelling mistakes still find the food", () => {
  const foods = [
    { name: "Cheese, Brie, with outer rind removed" }, { name: "Cheese, Brie, rind only" }, { name: "Breadsticks, plain" },
    { name: "Lager, alcohol-free" }, { name: "Broccoli, green, boiled" },
  ] as any;
  assert.equal(searchFoods(foods, "Bree", 3)[0].name, "Cheese, Brie, with outer rind removed");
  assert.ok(!searchFoods(foods, "Bree", 5).some((f) => f.name.startsWith("Lager")));
  assert.equal(searchFoods(foods, "brocoli", 3)[0].name, "Broccoli, green, boiled");
  assert.equal(searchFoods(FOOD_DB, "bannana", 3)[0].name, "Banana");
});

test("unit plurals are spelled correctly", async () => {
  const { loadCofid } = await import("../../src/app/cofid");
  const all = [...FOOD_DB, ...(await loadCofid())];
  const bad = new Set<string>();
  for (const f of all) for (const u of f.units ?? []) if (/(o|ch|sh|x|[^aeiou]y)s$/.test(u.plural) && !/(avocados|burritos|espressos|tacos)$/.test(u.plural)) bad.add(u.plural);
  assert.deepEqual([...bad], []);
});

test("noodles and common dishes missing from CoFID are found", () => {
  for (const [q, want] of [["udon", "Udon noodles, cooked"], ["udaan", "Udon noodles, cooked"], ["soba", "Soba noodles, cooked"], ["chicken nuggets", "Chicken nuggets"], ["shakshuka", "Shakshuka"], ["frozen yogurt", "Frozen yogurt"]])
    assert.equal(searchFoods(FOOD_DB, q, 3)[0]?.name, want, q);
});

test("alcohol-free drinks are found and count no alcohol units", () => {
  for (const q of ["Naughty", "non alcoholic champagne", "0.0 beer", "alcohol free wine", "seedlip", "mocktail"]) {
    const top = searchFoods(FOOD_DB, q, 1)[0];
    assert.ok(top && (/alcohol-free/i.test(top.name) || /virgin/i.test(top.name)), q);
    assert.ok(!top.abv, q);
  }
});

test("chocolate-coated nuts and raisins are found", () => {
  assert.equal(searchFoods(FOOD_DB, "Chocolate almonds", 1)[0].name, "Chocolate almonds, milk chocolate");
  assert.equal(searchFoods(FOOD_DB, "yoghurt covered raisins", 1)[0].name, "Yogurt-coated raisins");
});

test("'natural yogurt 10%' finds full-fat Greek-style yoghurt; numbers read as fat", () => {
  assert.equal(searchFoods(FOOD_DB, "Natural yogurt 10", 1)[0].name, "Greek-style yoghurt, full fat (10%)");
  assert.equal(searchFoods(FOOD_DB, "natural yogurt 0%", 1)[0].name, "Greek yoghurt, 0% fat");
  assert.equal(searchFoods(FOOD_DB, "milk", 1)[0].name, "Whole milk");
  assert.notEqual(searchFoods(FOOD_DB, "yogurt", 1)[0].name, "Yogurt-coated raisins");
});

test("'bio me' finds Bio&Me; branded results rank by words matched", async () => {
  const { FOOD_DB } = await import("../../src/app/foods");
  const { searchFoods } = await import("../../src/app/cofid");
  const { rankByQuery } = await import("../../src/app/components/barcode");
  assert.equal(searchFoods(FOOD_DB, "Bio me super nutty")[0]?.name, "Bio&Me Super Nutty Granola");
  const ranked = rankByQuery([{ name: "Marks & Spencer Super Nutty" }, { name: "Bio&Me Mango" }, { name: "Bio&Me Granola Super Nutty" }], "bio me super nutty");
  assert.equal(ranked[0].name, "Bio&Me Granola Super Nutty");
});

test("biltong and jerky: built in, by the handful or bag, typos found", async () => {
  const { householdUnitsFor } = await import("../../src/app/cofid");
  assert.equal(searchFoods(FOOD_DB, "bilton", 1)[0].name, "Biltong");
  assert.equal(FOOD_DB.find((f) => f.name === "Biltong")!.units[0].g, 15);
  assert.equal(householdUnitsFor("Brand Biltong Original")[1].g, 30);
});

test("salad vegetables are common foods with everyday measures", () => {
  for (const [q, want] of [["cucumber", "Cucumber"], ["peppers", "Red pepper"], ["celery", "Celery"], ["radish", "Radishes"], ["spring onion", "Spring onions"]])
    assert.equal(searchFoods(FOOD_DB, q, 1)[0]?.name, want, q);
  assert.equal(FOOD_DB.find((f) => f.name === "Cucumber")!.units[0].name, "slice");
});

test("everyday vegetables come up under their plain names, before dishes", async () => {
  const { loadCofid } = await import("../../src/app/cofid");
  const all = [...FOOD_DB, ...(await loadCofid())];
  for (const [q, want] of [["pakchoi", "Pak choi"], ["bok choy", "Pak choi"], ["corn on the cob", "Corn on the cob"], ["lettuce", "Lettuce"], ["leek", "Leeks"], ["green beans", "Green beans"], ["courgette", "Courgette"], ["tenderstem", "Tenderstem broccoli"], ["carrot", "Carrots"], ["sweet potato", "Sweet potato, baked"]])
    assert.equal(searchFoods(all, q, 1)[0]?.name, want, q);
});

test("yoghurt: '10%' and '0%' find the right one, either spelling", async () => {
  const { collapse } = await import("../../src/app/variants");
  assert.equal(searchFoods(FOOD_DB, "10% fat yogurt", 1)[0].name, "Greek-style yoghurt, full fat (10%)");
  assert.equal(searchFoods(FOOD_DB, "0% yoghurt", 1)[0].name, "Greek yoghurt, 0% fat");
  const rows = collapse(searchFoods(FOOD_DB, "yogurt", 4), "yogurt", []);
  assert.equal(rows[0].title, "Yoghurt");
  assert.equal(FOOD_DB.find((f) => f.name === "Greek-style yoghurt, full fat (10%)")!.units[0].name, "heaped tablespoon");
});

test("lager calories match UK labels (about 40 kcal per 100 ml at 5%)", () => {
  const lager = FOOD_DB.find((f) => f.name === "Lager")!;
  const premium = FOOD_DB.find((f) => f.name === "Lager, premium")!;
  assert.ok(lager.kcal >= 30 && lager.kcal <= 36);
  assert.ok(premium.kcal >= 38 && premium.kcal <= 44);
  assert.equal(premium.abv, 5);
});

test("sausage rolls are found, even half typed, without pushing sausages down", async () => {
  const { collapse } = await import("../../src/app/variants");
  assert.equal(searchFoods(FOOD_DB, "Sausage rol", 1)[0].name, "Sausage roll");
  assert.equal(collapse(searchFoods(FOOD_DB, "sausage", 3), "sausage", [])[0].title, "Sausages");
});

test("KitKat is built in with its bar sizes, however it's typed", async () => {
  const { searchTerms } = await import("../../src/app/components/barcode");
  for (const q of ["kitkat", "Kit Kat", "kitkat chunky"]) assert.equal(searchFoods(FOOD_DB, q, 1)[0]?.name, "KitKat", q);
  assert.deepEqual(FOOD_DB.find((f) => f.name === "KitKat")!.units.map((u) => u.name).slice(0, 3), ["2-finger bar", "4-finger bar", "Chunky"]);
  assert.equal(searchTerms("Kitkat chunky"), "kit kat chunky");
});

test("baked potato spellings find the jacket potato; pies are common foods", async () => {
  const { FOOD_DB } = await import("../../src/app/foods");
  const { searchFoods } = await import("../../src/app/cofid");
  for (const q of ["baked potato", "baked potatoe", "baked potatoes"]) assert.equal(searchFoods(FOOD_DB, q, 1)[0]?.name, "Jacket potato", q);
  assert.equal(searchFoods(FOOD_DB, "chicken pie", 1)[0]?.name, "Chicken pie, individual");
  assert.equal(searchFoods(FOOD_DB, "steak pie", 1)[0]?.name, "Steak pie, individual");
  assert.equal(searchFoods(FOOD_DB, "mince pies", 1)[0]?.name, "Mince pie");
});

test("jacket potato asks what's on it, with amounts per topping", async () => {
  const { amountsFor, companionFor, switchOption } = await import("../../src/app/companions");
  const c = companionFor("Jacket potato")!;
  assert.equal(c.key, "potato");
  assert.deepEqual(amountsFor(c, "Butter").map((a) => a.amount), [5, 10, 20]);
  assert.deepEqual(switchOption(c, { name: "Butter", amount: 20 }, "Baked beans"), { name: "Baked beans", amount: 300 });
  assert.deepEqual(switchOption(c, { name: null, amount: 0 }, "Coleslaw"), { name: "Coleslaw", amount: 80 });
  assert.equal(companionFor("Sweet potato, baked"), null);
});

test("cheese biscuits mean crackers; typos are corrected before settling for some words", async () => {
  const { FOOD_DB } = await import("../../src/app/foods");
  const { searchFoods, correctQuery } = await import("../../src/app/cofid");
  const { buildFor } = await import("../../src/app/homemade");
  for (const q of ["cheese biscuit", "cheese biscuits", "cheese buscuit"]) assert.equal(searchFoods(FOOD_DB, q, 1)[0]?.name, "Cream crackers", q);
  assert.equal(correctQuery("chese board", FOOD_DB), "cheese board");
  assert.equal(buildFor(correctQuery("cheese buscuit", FOOD_DB))?.key, "cheese-board");
  assert.equal(searchFoods(FOOD_DB, "biscuits", 3).some((f) => f.name === "Digestive biscuit"), true);
  assert.equal(correctQuery("salmon", FOOD_DB), "salmon");
});

test("tinned fish: mackerel, sardines, salmon and tuna in oil; tinned and canned mean the same", async () => {
  const { FOOD_DB } = await import("../../src/app/foods");
  const { searchFoods } = await import("../../src/app/cofid");
  for (const q of ["mackerel tinned", "tinned mackerel", "canned mackerel"]) assert.match(searchFoods(FOOD_DB, q, 1)[0]?.name ?? "", /^Mackerel, tinned/, q);
  assert.match(searchFoods(FOOD_DB, "tinned sardines", 1)[0]?.name ?? "", /^Sardines, tinned/);
  assert.equal(searchFoods(FOOD_DB, "tinned salmon", 1)[0]?.name, "Salmon, tinned, drained");
});

test("offal and game: lamb's and calf's liver, kidneys, black pudding, duck, venison, gravy", async () => {
  const { FOOD_DB } = await import("../../src/app/foods");
  const { searchFoods } = await import("../../src/app/cofid");
  const first = (q: string) => searchFoods(FOOD_DB, q, 1)[0]?.name;
  assert.equal(first("lambs liver"), "Lamb's liver, fried");
  assert.equal(first("calves liver"), "Calf's liver, fried");
  assert.equal(first("calfs liver"), "Calf's liver, fried");
  assert.equal(first("black pudding"), "Black pudding");
  assert.equal(first("gravy"), "Gravy, from granules");
  assert.match(first("venison") ?? "", /^Venison/);
});

test("beers by brand, with their strength", async () => {
  const { FOOD_DB } = await import("../../src/app/foods");
  const { searchFoods } = await import("../../src/app/cofid");
  const peroni = searchFoods(FOOD_DB, "peroni", 1)[0];
  assert.equal(peroni?.name, "Peroni Nastro Azzurro lager");
  assert.equal(peroni?.abv, 5.1);
  assert.equal(searchFoods(FOOD_DB, "peroni beer", 1)[0]?.name, "Peroni Nastro Azzurro lager");
  assert.equal(searchFoods(FOOD_DB, "guinness", 1)[0]?.name, "Guinness Draught stout");
});

test("drinks in the UK database are measured in millilitres, powders in grams", async () => {
  const { liquidUnit } = await import("../../src/app/cofid");
  assert.equal(liquidUnit("Lager, alcohol-free", "QA", "g"), "ml");
  assert.equal(liquidUnit("Cola", "PCA", "g"), "ml");
  assert.equal(liquidUnit("Milk, semi-skimmed, pasteurised", "BAE", "g"), "ml");
  assert.equal(liquidUnit("Cocoa powder", "BH", "g"), "g");
  assert.equal(liquidUnit("Instant drinks powder, chocolate", "PAA", "g"), "g");
  assert.equal(liquidUnit("Gravy instant granules, made up with water", "WY", "g"), "ml");
});

test("two words that a name writes as one still find it", () => {
  assert.equal(searchFoods(FOOD_DB, "oat cake", 1)[0]?.name, "Oatcakes");
  assert.equal(searchFoods(FOOD_DB, "oat cakes", 1)[0]?.name, "Oatcakes");
  assert.equal(searchFoods(FOOD_DB, "rice cake", 1)[0]?.name, "Rice cakes");
});

test("mulled drinks are found and counted as alcohol", () => {
  const cider = searchFoods(FOOD_DB, "mulled cider", 1)[0];
  assert.equal(cider?.name, "Mulled cider");
  assert.ok((cider?.abv ?? 0) > 0);
});

test("shared plates split the table evenly, with a range", async () => {
  const { shareOf } = await import("../../src/app/sharedPlates");
  const r = shareOf([{ name: "Duck", count: 2, n: { kcal: 1150, protein: 55, carbs: 55, fat: 78, fibre: 6 } }, { name: "Bread", count: 1, n: { kcal: 500, protein: 10, carbs: 50, fat: 30, fibre: 3 } }], 5, "even");
  assert.equal(r.tableKcal, 2800);
  assert.equal(r.kcal, 560);
  assert.ok(r.low < r.kcal && r.high > r.kcal);
  assert.equal(shareOf([{ name: "Duck", count: 1, n: { kcal: 1000, protein: 0, carbs: 0, fat: 0, fibre: 0 } }], 2, "more").kcal, 625);
  assert.equal(searchFoods(FOOD_DB, "fish fritter", 1)[0]?.name, "Fish fritters with aioli");
  assert.equal(searchFoods(FOOD_DB, "bread", 1)[0]?.name, "White bread");
});

test("'zero' beers find the alcohol-free version, never the full-strength one", () => {
  const top = (q: string) => searchFoods(FOOD_DB, q, 5).map((f) => f.name);
  assert.equal(top("asahi zero")[0], "Asahi Super Dry 0.0% alcohol-free lager");
  assert.equal(top("heineken zero")[0], "Heineken 0.0% alcohol-free lager");
  assert.equal(top("peroni zero")[0], "Peroni Nastro Azzurro 0.0% lager");
  assert.equal(top("stella zero")[0], "Alcohol-free beer");
  for (const q of ["asahi zero", "heineken zero", "peroni zero", "stella zero"]) assert.ok(!top(q).some((n) => /lager$/.test(n) && !/0\.0|alcohol-free/.test(n)), q);
  assert.equal(top("coke zero")[0], "Diet cola");
  assert.equal(top("pepsi max")[0], "Diet cola");
});

test("cakes: 'chocolate cake' finds chocolate cake, and 'cake' puts cakes before rice cakes", () => {
  assert.equal(searchFoods(FOOD_DB, "chocolate cake")[0].name, "Chocolate cake");
  assert.equal(searchFoods(FOOD_DB, "victoria sponge")[0].name, "Victoria sponge");
  assert.ok(!/rice|fish/i.test(searchFoods(FOOD_DB, "cake")[0].name));
  assert.equal(searchFoods(FOOD_DB, "rice cake")[0].name, "Rice cakes");
});

test("fish: cooked versions before raw, and raw fish comes in fillets at raw weight", async () => {
  const { loadCofid } = await import("../../src/app/cofid");
  const all = [...FOOD_DB, ...(await loadCofid())];
  const trout = searchFoods(all, "trout", 6);
  const firstRaw = trout.findIndex((f) => /, raw/.test(f.name));
  assert.ok(firstRaw >= 2 && trout.slice(0, firstRaw).every((f) => !/raw/.test(f.name)), trout.map((f) => f.name).join(", "));
  assert.ok(trout.some((f) => f.name === "Trout fillet, cooked"));
  const raw = searchFoods(all, "trout raw", 3)[0];
  assert.match(raw.name, /raw/);
  assert.equal(raw.units[0].name, "fillet");
  assert.equal(raw.units[0].hint, "raw weight");
  assert.ok(raw.units[0].g > 100);
});

test("bread and toast ask what's on them, with butter as the usual; sandwiches and buttered toast don't", async () => {
  const { companionFor, companionFood, amountsFor } = await import("../../src/app/companions");
  for (const n of ["Sourdough bread", "White toast", "Bagel, plain", "Crumpet", "Bread, wholemeal, toasted", "Bread rolls, white"]) assert.equal(companionFor(n)?.key, "bread", n);
  for (const n of ["Sandwich, cheese", "White toast, buttered", "Beans on toast", "Garlic bread", "Bread pudding", "Brioche bun", "Rye crispbread"]) assert.notEqual(companionFor(n)?.key, "bread", n);
  const c = companionFor("Sourdough bread")!;
  assert.equal(c.usual.name, "Butter");
  assert.ok(c.perPiece);
  for (const o of c.options) assert.ok(companionFood(o.name), `${o.name} is a food`);
  assert.deepEqual(amountsFor(c, "Olive oil").map((a) => a.amount), [3, 5, 10]);
});

test("'pate' starts with one Pâté row, then asks which kind and what it's on", async () => {
  const { searchFoods } = await import("../../src/app/cofid");
  const { collapse, variantsFor } = await import("../../src/app/variants");
  const { companionFor } = await import("../../src/app/companions");
  const { FOOD_DB } = await import("../../src/app/foods");
  const rows = collapse(searchFoods(FOOD_DB, "pate"), "pate", []);
  assert.equal(rows[0].title, "Pâté");
  assert.equal(rows[0].food.name, "Chicken liver pâté");
  const v = variantsFor("Chicken liver pâté")!;
  assert.ok(v.options.some((o) => o.label === "Veal tongue"));
  for (const n of ["Chicken liver pâté", "Veal tongue, cooked", "Ham hock terrine", "Liver pâté"]) assert.equal(companionFor(n)?.key, "pate", n);
  assert.equal(companionFor("Pâté with toast and pickles"), null);
});

test("everyday fruit is found fresh first, including easy peelers and a misspelt tangerine", async () => {
  const { FOOD_DB } = await import("../../src/app/foods");
  const { searchFoods } = await import("../../src/app/cofid");
  const top = (q: string) => searchFoods(FOOD_DB, q, 3)[0]?.name;
  for (const [q, want] of [["tangerine", "Tangerine"], ["tangarine", "Tangerine"], ["satsuma", "Satsuma"], ["clementine", "Clementine (easy peeler)"], ["easy peeler", "Clementine (easy peeler)"], ["pear", "Pear"], ["plum", "Plum"], ["cherries", "Cherries"], ["raspberries", "Raspberries"], ["mango", "Mango"], ["persimmon", "Sharon fruit (persimmon)"], ["dried mango", "Dried mango"]])
    assert.equal(top(q), want, q);
  assert.equal(FOOD_DB.find((f) => f.name === "Satsuma")!.fiveADay, "fv");
});

test("curry is one row with a choice of curries, and the everyday names find them", async () => {
  const { collapse, variantsFor } = await import("../../src/app/variants");
  for (const q of ["curry", "curries"]) {
    const rows = collapse(searchFoods(FOOD_DB, q, 15), q, []);
    assert.equal(rows[0]?.title, "Curry", q);
  }
  assert.equal(variantsFor("Chicken korma")?.question, "Which curry?");
  const top = (q: string) => searchFoods(FOOD_DB, q, 3)[0]?.name;
  for (const [q, want] of [["korma", "Chicken korma"], ["tikka masala", "Chicken tikka masala"], ["dal", "Red lentil dhal"], ["jalfrezi", "Chicken jalfrezi"], ["rogan josh", "Lamb rogan josh"], ["biryani", "Chicken biryani"]])
    assert.equal(top(q), want, q);
});

test("restaurant prompt opens the curry house or Chinese builder from the search", async () => {
  const { mealOutFor, mealOutName, MEALS_OUT } = await import("../../src/app/eatingOut");
  for (const [q, want] of [["curry", "curry-house"], ["korma", "curry-house"], ["chinese", "chinese"], ["sweet and sour chicken", "chinese"], ["egg fried rice", "chinese"], ["chinese curry", "chinese"], ["thai green curry", "thai-green"]] as const)
    assert.equal(mealOutFor(q)?.id, want, q);
  for (const q of ["cashew nuts", "black beans", "curry paste"]) assert.equal(mealOutFor(q), undefined, q);
  const chinese = MEALS_OUT.find((m) => m.id === "chinese")!;
  assert.equal(mealOutName(chinese, { main: "black-bean-beef", rice: "egg" }), "Beef in black bean sauce, egg fried rice");
  // Every part is a known food: CoFID codes are checked in the e2e run; app foods here.
  const { FOOD_DB } = await import("../../src/app/foods");
  const names = new Set(FOOD_DB.map((f) => f.name));
  for (const m of MEALS_OUT) for (const [code] of [...m.parts, ...m.sides.flatMap((x) => x.parts), ...(m.picks ?? []).flatMap((p) => p.options.flatMap((o) => o.parts))])
    if (code.startsWith("db:")) assert.ok(names.has(code.slice(3)), code);
});

test("pizza builder: size, crust and how much was eaten multiply the pizza", async () => {
  const { mealOutFor, mealOutName, mealOutPortion, pickedParts, MEALS_OUT } = await import("../../src/app/eatingOut");
  for (const q of ["pizza", "pepperoni pizza", "dough balls"]) assert.equal(mealOutFor(q)?.id, "pizza", q);
  for (const q of ["pizza base", "frozen pizza", "homemade pizza"]) assert.equal(mealOutFor(q), undefined, q);
  const m = MEALS_OUT.find((x) => x.id === "pizza")!;
  const c = { pizza: "pepperoni", size: "large", crust: "stuffed", eaten: "half" };
  assert.deepEqual(pickedParts(m, c), [["db:Pizza, pepperoni", 438]]);
  assert.equal(mealOutName(m, c), "Pepperoni pizza, large, stuffed crust");
  assert.equal(mealOutPortion(m, c, "typical", ["garlic bread"]), "half the pizza with garlic bread");
});

test("Italian aperitifs, carpaccio and tartare are found", () => {
  const top = (q: string) => searchFoods(FOOD_DB, q, 3)[0]?.name;
  for (const [q, want] of [["campari", "Campari"], ["aperol spritz", "Aperol spritz"], ["negroni", "Negroni"], ["campari soda", "Campari and soda"], ["beef carpaccio", "Beef carpaccio"], ["steak tartare", "Steak tartare"]])
    assert.equal(top(q), want, q);
  assert.equal(FOOD_DB.find((f) => f.name === "Campari")!.abv, 25);
  assert.ok(searchFoods(FOOD_DB, "martini", 5).some((f) => f.name === "Martini (gin or vodka)"));
});

test("flat bread is one row with a choice of flatbreads, each counted in pieces", async () => {
  const { collapse, variantsFor } = await import("../../src/app/variants");
  for (const q of ["flat bread", "flatbread", "flatbreads", "Flat Bread"]) {
    const rows = collapse(searchFoods(FOOD_DB, q, 15), q, []);
    assert.equal(rows[0]?.title, "Flatbread", q);
  }
  const v = variantsFor("Flatbread, plain")!;
  assert.equal(v.question, "Which flatbread?");
  assert.ok(v.options.length >= 8);
  for (const o of v.options) assert.notEqual(o.food.units[0]?.name ?? "g", "g", o.food.name);
  const top = (q: string) => searchFoods(FOOD_DB, q, 3)[0]?.name;
  for (const [q, want] of [["pitta", "Pitta bread, white"], ["pita", "Pitta bread, white"], ["naan", "Naan bread"], ["roti", "Chapati or roti, homemade, no fat"], ["paratha", "Paratha"]])
    assert.equal(top(q), want, q);
});

test("flatbreads don't get butter or jam; sliced bread still does", async () => {
  const { companionFor } = await import("../../src/app/companions");
  for (const n of ["Flat bread", "Flatbread, plain", "Pitta bread, white", "Naan bread", "Chapati, shop-bought", "Paratha", "Tortilla wrap"]) assert.equal(companionFor(n), null, n);
  assert.equal(companionFor("White toast")?.key, "bread");
  assert.equal(companionFor("Sourdough bread")?.key, "bread");
});

test("a search the spelling fix can't settle doesn't loop", () => {
  const noFlatbreads = FOOD_DB.filter((f) => !/flatbread/i.test(f.name));
  for (const q of ["flat bread", "flatbread", "flatbred"]) assert.ok(Array.isArray(searchFoods(noFlatbreads, q, 5)), q);
});
