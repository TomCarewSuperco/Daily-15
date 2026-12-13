import { test } from "node:test";
import assert from "node:assert/strict";
import { unitsFromOff } from "../../src/app/offUnits";

test("a single small pack comes first and a serving bigger than the pack is ignored", () => {
  const u = unitsFromOff({ name: "Kings Biltons", servingG: 100, packG: 35, quantity: "35 g" });
  assert.equal(u[0].name, "pack (35 g)");
  assert.ok(!u.some((x) => x.name === "serving"));
  assert.ok(u.some((x) => x.name === "handful" && x.g === 15));
});

test("larger packs keep the label serving first and offer half and whole packs", () => {
  const u = unitsFromOff({ name: "Chicken curry", servingG: 200, packG: 400, quantity: "400 g" });
  assert.equal(u[0].name, "serving");
  assert.ok(u.some((x) => x.name.startsWith("pack (400 g)")));
});

test("beer from a listing: bottle, pint and half pint in ml, with alcohol units", async () => {
  const { drinkKind } = await import("../../src/app/components/barcode");
  assert.equal(drinkKind("Estrella Damm", ["en:beverages", "en:alcoholic-beverages", "en:beers", "en:lagers"]), "beer");
  assert.equal(drinkKind("Estrella Damm"), "beer");
  assert.equal(drinkKind("Heineken 0.0"), null);
  const u = unitsFromOff({ name: "Estrella Damm", packG: 330, quantity: "330ml", liquid: true, drink: "beer" });
  assert.deepEqual(u.map((x) => x.name), ["bottle or can (330ml)", "pint", "half pint"]);
  assert.ok(!u.some((x) => /half pack/.test(x.name)));
  const wine = unitsFromOff({ name: "Rioja", packG: 750, quantity: "75cl", liquid: true, drink: "wine" });
  assert.equal(wine[0].g, 175);
});

test("a multipack is measured by one item, and a small bottle needs no glass", () => {
  const u = unitsFromOff({ name: "Crodino Non-Alcoholic Spritz", packG: 700, quantity: "4 × 17,5 cl", liquid: true });
  assert.deepEqual(u.map((x) => [x.name, x.g]), [["bottle or can (17.5 cl)", 175]]);
  const crisps = unitsFromOff({ name: "Ready salted crisps", packG: 150, quantity: "6 x 25 g" });
  assert.equal(crisps[0].name, "bag (25 g)");
  const big = unitsFromOff({ name: "Lemonade", packG: 1000, quantity: "1 l", liquid: true });
  assert.equal(big.find((x) => x.name === "glass")?.plural, "glasses");
});

test("the product's form decides its measures, whatever it's made of", () => {
  const bar = unitsFromOff({ name: "Organix carrot cake oats bars", packG: 138, quantity: "6x23g" });
  assert.deepEqual(bar.map((x) => [x.name, x.g]), [["bar (23 g)", 23]]);
  const oats = unitsFromOff({ name: "Crunchy Oats & Honey", servingG: 42, packG: 420, quantity: "420 g" });
  assert.ok(!oats.some((x) => x.name === "teaspoon"), "honey is a flavour here");
  const fish = unitsFromOff({ name: "Mackerel in Olive Oil", packG: 125, quantity: "125 g" });
  assert.ok(!fish.some((x) => /spoon/.test(x.name)));
});

test("boxed chocolates start at one piece, not a 100 g serving", () => {
  const lindor = unitsFromOff({ name: "Lindt Lindor Milk Chocolate", servingG: 100, packG: 100, quantity: "100 g" });
  assert.deepEqual([lindor[0].name, lindor[0].g], ["truffle", 12.5]);
  assert.ok(lindor.some((x) => x.name === "pack (100 g)"));
  assert.equal(unitsFromOff({ name: "Lindor Milk Chocolate Truffles", packG: 200, quantity: "200 g" })[0].g, 12.5);
  assert.equal(unitsFromOff({ name: "Ferrero Rocher", packG: 200, quantity: "200 g" })[0].name, "chocolate");
  assert.equal(unitsFromOff({ name: "Cadbury Roses", packG: 290, quantity: "290 g" })[0].g, 9);
  assert.equal(unitsFromOff({ name: "Lindor Milk Chocolate Bar", packG: 100, quantity: "100 g" })[0].name, "bar");
});

test("houmous in any spelling: spoon, dip, wrap, then shares of the pot; label serving rounded", () => {
  const units = unitsFromOff({ name: "Asda Humous", servingG: 51.67, packG: 200, quantity: "200 g" });
  assert.deepEqual(units.map((x) => x.name), ["tablespoon", "dipping portion", "spread in a wrap or sandwich", "quarter pot (200 g)", "half pot (200 g)", "pot (200 g)"]);
  const odd = unitsFromOff({ name: "Tesco Reduced Fat Houmous", servingG: 41.5, packG: 300, quantity: "300g" });
  assert.equal(odd.find((x) => x.name === "label serving")?.g, 42);
  assert.equal(unitsFromOff({ name: "Sabra Hommus snack pot", packG: 60 }).at(-1)?.name, "snack pot (60 g)");
});

test("branded soup comes by the bowl, mug and pot, never the glass", () => {
  const units = unitsFromOff({ name: "Daylesford Organic Beetroot & Bacon Soup", packG: 600, quantity: "600 ml", liquid: true });
  const names = units.map((x) => x.name);
  assert.deepEqual(names.slice(0, 2), ["bowl", "mug"]);
  assert.ok(names.includes("half pot (600 ml)") && names.includes("pot or tin (600 ml)"));
  assert.ok(!names.some((n) => /glass|bottle/.test(n)));
  assert.deepEqual(unitsFromOff({ name: "Heinz Cream of Tomato Soup", packG: 400, quantity: "400g" }).map((x) => x.name), ["bowl", "mug", "pot or tin (400g)"]);
});
