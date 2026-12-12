import { test } from "node:test";
import assert from "node:assert/strict";
import { MIXERS, parseSpirit, spiritDrink, spiritName, withShots } from "../../src/app/drinks";

const mixer = (label: string) => MIXERS.findIndex((m) => m.label === label);

test("names parse into spirit, measure and mixer", () => {
  assert.deepEqual(parseSpirit("Gin and tonic, double"), { spirit: "Gin", measure: 2, mixer: mixer("Tonic"), hasMixer: true });
  assert.deepEqual(parseSpirit("Vodka and diet cola"), { spirit: "Vodka", measure: 0, mixer: mixer("Diet cola"), hasMixer: true });
  assert.deepEqual(parseSpirit("Whisky"), { spirit: "Whisky", measure: 0, mixer: null, hasMixer: false });
  assert.equal(parseSpirit("Gin and slimline tonic")?.mixer, mixer("Slimline tonic"));
  assert.equal(parseSpirit("Ginger beer"), null);
  assert.equal(parseSpirit("Mojito"), null);
});

test("a double gin and slimline tonic: about 113 kcal and 2 units", () => {
  const c = { spirit: "Gin" as const, measure: 2, mixer: mixer("Slimline tonic"), mixerAmount: 1 };
  const d = spiritDrink(c);
  assert.equal(spiritName(c), "Gin and slimline tonic, double");
  assert.equal(d.ml, 200);
  assert.equal(d.n.kcal, 113);
  assert.equal(Math.round(((d.ml * d.abv) / 1000) * 10) / 10, 2);
  // Full-sugar tonic adds about 33 kcal.
  assert.equal(spiritDrink({ ...c, mixer: mixer("Tonic") }).n.kcal, 144);
  // Neat single: 25 ml, 56 kcal, 1 unit.
  const neat = spiritDrink({ spirit: "Whisky", measure: 0, mixer: null, mixerAmount: 1 });
  assert.equal(neat.ml, 25);
  assert.equal(neat.n.kcal, 56);
  assert.equal(spiritName({ spirit: "Whisky", measure: 0, mixer: null, mixerAmount: 1 }), "Whisky");
});

test("an extra shot adds 25 ml of spirit: 56 kcal and a unit", () => {
  const r = withShots({ kcal: 197, protein: 0, carbs: 13.5, fat: 0, fibre: 0 }, 110, 24, 1);
  assert.equal(r.ml, 135);
  assert.equal(r.n.kcal, 253);
  const units = (ml: number, abv: number) => (ml * abv) / 1000;
  assert.ok(Math.abs(units(r.ml, r.abv) - units(110, 24) - 1) < 0.02);
});

test("Bloody Mary: none is a Virgin Mary with no alcohol, single and triple either side of the usual double", async () => {
  const { shotOptions } = await import("../../src/app/drinks");
  const o = shotOptions("Bloody Mary");
  assert.deepEqual(o.map((x) => x.label), ["None", "Single", "Double", "Triple"]);
  assert.equal(o[0].name, "Virgin Mary");
  // A 210 ml Bloody Mary of about 132 kcal with 50 ml of vodka at about 9% ABV.
  const none = withShots({ kcal: 132, protein: 1, carbs: 5, fat: 0, fibre: 1 }, 210, 9.5, -2);
  assert.equal(none.abv, 0);
  assert.equal(none.ml, 160);
  assert.ok(none.n.kcal > 10 && none.n.kcal < 30, String(none.n.kcal));
  assert.deepEqual(shotOptions("Cosmopolitan").map((x) => x.label), ["As made", "Extra shot", "Two extra shots"]);
  assert.ok(!shotOptions("Margarita").some((x) => x.label === "None"), "triple sec stays, so no alcohol-free option");
});

test("Virgin Mary is in search", async () => {
  const { searchFoods } = await import("../../src/app/cofid");
  const { FOOD_DB } = await import("../../src/app/foods");
  assert.equal(searchFoods(FOOD_DB, "virgin mary")[0].name, "Virgin Mary");
});
