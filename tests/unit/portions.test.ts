import { test } from "node:test";
import assert from "node:assert/strict";
import { unitsFor } from "../../src/app/cofid";
import { FOOD_DB } from "../../src/app/foods";

const first = (name: string, group: string, five: any = null, unit: "g" | "ml" = "g") => unitsFor(name, unit, five, group)[0];

test("made-up porridge is a 200 g bowl, dry oats are grams", () => {
  assert.equal(first("Porridge, made with whole milk", "AI").g, 200);
  assert.equal(first("Porridge oats, unfortified, cooked, made up with semi-skimmed milk", "AI").g, 200);
  assert.equal(first("Porridge oats, unfortified", "AI").g, 40);
});

test("foods not eaten as listed have no everyday unit", () => {
  for (const [n, g] of [["Lentils, red, split, dried, raw", "DB"], ["Soup, chicken noodle, dried", "WAE"], ["Rice, white, pudding, raw", "AC"], ["Melon, weighed whole", "FA"], ["Beef, mince, raw", "MAA"]])
    assert.deepEqual(unitsFor(n, "g", null, g), [], n);
});

test("portion rules avoid known traps", () => {
  assert.equal(first("Taramasalata", "JR").g, 30);
  assert.equal(first("Curry powder", "HC").g, 3);
  assert.deepEqual(unitsFor("Cheese sauce, made with semi-skimmed milk, homemade", "g", null, "SN").map((x) => x.g), [20, 60]);
  assert.equal(first("Black pudding, dry-fried", "MI").g, 40);
  assert.equal(first("Raisins, dried", "FA", "dried").g, 30);
  assert.equal(first("Pakora/bhajia, onion, fried in vegetable oil, homemade", "DR").g, 50);
  assert.equal(first("Vermouth, dry", "QG", null, "ml").g, 50);
  assert.equal(first("Chicken tikka masala, homemade", "MR").g, 350);
});

test("bakery: croissants and Danish pastries have a piece unit", () => {
  assert.equal(first("Croissants", "AN").g, 60);
  assert.equal(first("Pastries, Danish, retail", "AN").g, 90);
});

test("salads are side portions, coleslaw by the spoon", () => {
  assert.equal(first("Salad, potato, with French dressing", "DR").g, 100);
  assert.equal(first("Coleslaw, with reduced calorie dressing, retail", "DR").g, 30);
});

test("countable foods: new potatoes, eggs, bacon, crisps, nuts", () => {
  assert.deepEqual(unitsFor("Potatoes, new and salad, boiled in salted water, flesh and skin", "g", null, "DAR")[0], { name: "new potato", plural: "new potatoes", g: 40 });
  assert.equal(first("Potatoes, old, baked, flesh only", "DAR").name, "jacket potato");
  assert.equal(first("Potatoes, old, roasted in lard", "DAR").name, "roast potato");
  assert.equal(first("Eggs, chicken, whole, poached", "CA").name, "egg");
  assert.deepEqual(unitsFor("Eggs, chicken, whole, dried", "g", null, "CA"), []);
  assert.equal(first("Bacon rashers, back, dry-cured, grilled", "MAA").g, 25);
  assert.equal(first("Potato crisps, low fat", "SN").name, "bag");
  assert.equal(first("Peanuts, dry roasted", "GA").g, 30);
  assert.equal(first("Pasta, white, dried, raw", "AD").g, 75);
  assert.equal(first("Drinking chocolate powder, made up with whole milk", "PAA").name, "mug");
  assert.equal(first("Breakfast cereal, oat, instant, plain, fortified, cooked, made up with semi-skimmed milk", "AI").g, 200);
});

test("branded products get spoon measures from their name", async () => {
  const { householdUnitsFor } = await import("../../src/app/cofid");
  assert.equal(householdUnitsFor("Brooklea Greek 10% fat authentic yogurt")[0].name, "heaped tablespoon");
  assert.equal(householdUnitsFor("Sun-Pat Crunchy Peanut Butter")[0].name, "teaspoon");
  assert.equal(householdUnitsFor("Lurpak Spreadable")[0].name, "thin spread");
  assert.equal(householdUnitsFor("Heinz Tomato Ketchup")[0].g, 15);
  assert.equal(householdUnitsFor("Ben & Jerry's ice cream").length, 0);
  assert.deepEqual(householdUnitsFor("Mars bar"), []);
});

test("cooked meat, fish and puddings get everyday units", () => {
  assert.equal(first("Beef, fore-rib/rib-roast, roasted, lean", "MAC").name, "slice");
  assert.equal(first("Chicken, breast, grilled, meat and skin", "MCC").g, 150);
  assert.equal(first("Lamb, loin chops, grilled, lean", "MBG").name, "chop");
  assert.equal(first("Chorizo", "MI").g, 5);
  assert.equal(first("Cheesecake, homemade", "BRC").name, "slice");
  assert.equal(first("Trifle, homemade", "BRC").name, "bowl");
  assert.notEqual(first("Corned beef hash, homemade", "MRA").name, "slice");
});

test("whole vegetables are measured as served, not by the spoon", () => {
  assert.equal(first("Pak choi, steamed", "DG", "fv").name, "head");
  assert.equal(first("Asparagus, steamed", "DG", "fv").name, "spear");
  assert.equal(first("Brussels sprouts, boiled in unsalted water", "DG", "fv").name, "sprout");
  assert.equal(first("Curly kale, boiled in unsalted water", "DG", "fv").name, "serving spoon");
  assert.equal(first("Peas, boiled in unsalted water", "DG", "fv").name, "heaped tablespoon");
});

test("fish come by the fillet, wing, steak or tin, and sizes sit in order", async () => {
  const { unitsFor } = await import("../../src/app/cofid");
  const { unitLayout, withSizes } = await import("../../src/app/foods");
  const skate = withSizes(unitsFor("Skate, grilled", "g", null, "JA"), "g");
  assert.equal(skate[0].name, "wing");
  assert.equal(unitsFor("Cod, flesh only, baked", "g", null, "JA")[0].name, "fillet");
  assert.equal(unitsFor("Halibut, flesh only, grilled", "g", null, "JA")[0].name, "steak");
  assert.equal(unitsFor("Tuna, canned in brine, drained", "g", null, "JC")[0].name, "tin, drained");
  assert.equal(unitsFor("Mussels, purchased cooked", "g", null, "JK")[0].name, "main bowl");
  assert.ok(!unitsFor("Plaice, flesh only, baked", "g", null, "JA").some((x) => /or portion/.test(x.name)));
  const rows = unitLayout(skate);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].kind === "sizes" && rows[0].items.map((x) => x.size), ["small", "regular", "large"]);
  assert.equal(rows[0].kind === "sizes" && skate[rows[0].items[1].i].name, "wing", "regular stays the default");
});

test("meat: fat eaten by default, with trimmed versions on the portion screen; steaks by raw weight", async () => {
  const { FOOD_DB, unitLayout } = await import("../../src/app/foods");
  const { fatOptions, foldFat, searchFoods, fatLevel } = await import("../../src/app/cofid");
  const chop = FOOD_DB.find((f) => f.name === "Pork chop, grilled")!;
  assert.equal(chop.kcal, 237, "lean and fat");
  assert.deepEqual(fatOptions("Pork chop, grilled", FOOD_DB)!.map((o) => [o.level, Math.round(o.food.kcal)]), [["eaten", 237], ["trimmed", 194]]);
  const rows = unitLayout(chop.units);
  assert.deepEqual(rows[0].kind === "sizes" && rows[0].items.map((x) => `${x.size} ${chop.units[x.i].g}`), ["thin-cut 80", "standard 120", "thick-cut 185"]);
  const steak = FOOD_DB.find((f) => f.name === "Sirloin steak, grilled")!;
  // Steak by raw weight as on the pack or menu, starting on 8 oz; values per 100 g raw (CoFID grilled x 0.75).
  assert.deepEqual(steak.units.map((x) => x.name), ["6 oz", "8 oz", "10 oz", "12 oz", "16 oz"]);
  assert.equal(steak.units[steak.defaultUnit!].g, 227);
  assert.ok(steak.raw && steak.kcal === Math.round(213 * 0.75));
  // Search shows each cut once; asking for lean shows the trimmed one.
  const found = foldFat(searchFoods(FOOD_DB, "pork chop"), "pork chop", FOOD_DB).map((f) => f.name);
  assert.ok(found.includes("Pork chop, grilled") && !found.includes("Pork chop, grilled, fat trimmed"), found.join(", "));
  // CoFID naming: lean, lean and fat, lean and fat trimmed.
  assert.deepEqual(fatLevel("Pork, leg joint, roasted, lean and fat, trimmed"), { key: "Pork, leg joint, roasted", level: "partly" });
  assert.deepEqual(fatLevel("Lamb, rack of, lean, roasted"), { key: "Lamb, rack of, roasted", level: "trimmed" });
  assert.equal(fatLevel("Beef, mince, raw, extra lean").level, "eaten", "extra lean mince is its own food");
});

test("polenta offers the ways it's eaten", async () => {
  const { variantsFor } = await import("../../src/app/variants");
  const v = variantsFor("Polenta, hydrated, raw");
  assert.ok(v, "CoFID polenta joins the group");
  assert.equal(v!.options[v!.current].food.name, "Polenta, soft, made with water");
  assert.ok(v!.options.length >= 6);
  assert.equal(v!.options.find((o) => o.label === "Soft, with water")!.food.kcal, 68);
});

test("stewed and canned fruit by the bowl, never a ladle of stew", () => {
  const pears = unitsFor("Pears, average, stewed with sugar", "g", null, "F");
  assert.deepEqual(pears.map((x) => x.name).slice(0, 2), ["pear", "bowl"]);
  assert.ok(!unitsFor("Rhubarb, stems only, stewed with sugar", "g", null, "FA").some((x) => /ladle|takeaway/.test(x.name)));
  assert.ok(unitsFor("Peaches, canned in juice, whole contents", "g", null, "FA").some((x) => x.name === "half can"));
});

test("checked measures replace the naming rules", async () => {
  const { loadCofid } = await import("../../src/app/cofid");
  const all = await loadCofid();
  const get = (n: string) => all.find((f) => f.name === n)!;
  assert.equal(get("Mince pies, retail").units[0].g, 60);
  assert.equal(get("Milk bread, homemade").unit, "g");
  assert.ok(!get("Treacle tart, homemade").units.some((u) => /spoon/.test(u.name)));
});

test("chicken parts start at one whole piece", () => {
  for (const [name, first] of [["Chicken breast, roast, skin on", "breast"], ["Chicken breast, roast, skin removed", "breast"], ["Chicken thigh, roast, skin on", "thigh"], ["Chicken leg, roast, skin on", "leg (thigh and drumstick)"]]) {
    assert.equal(FOOD_DB.find((f) => f.name === name)?.units[0].name, first, name);
  }
});
