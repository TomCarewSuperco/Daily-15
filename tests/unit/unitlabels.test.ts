import { test } from "node:test";
import assert from "node:assert/strict";
import { unitChipLabels } from "../../src/app/unitLabels";

test("a unit that repeats the food's name reads as regular beside a size, each on its own", () => {
  assert.deepEqual(unitChipLabels("Pain au chocolat", ["pain au chocolat", "mini pain au chocolat"]), ["regular", "mini"]);
  assert.deepEqual(unitChipLabels("Muffin, chocolate", ["muffin", "mini muffin"]), ["regular", "mini"]);
  assert.deepEqual(unitChipLabels("Teacake, toasted", ["teacake"]), ["each"]);
  assert.deepEqual(unitChipLabels("Chicken nuggets", ["nugget", "portion of 6"]), ["each", "portion of 6"]);
});

test("units that don't repeat the name are left alone", () => {
  assert.deepEqual(unitChipLabels("Chocolate cake", ["slice", "café slice"]), ["slice", "café slice"]);

  assert.deepEqual(unitChipLabels("Hummus", ["tablespoon", "dipping portion"]), ["tablespoon", "dipping portion"]);
});

test("sizes of the food show just the size", () => {
  assert.deepEqual(unitChipLabels("Egg, boiled", ["small egg", "medium egg", "large egg"]), ["small", "medium", "large"]);
  assert.deepEqual(unitChipLabels("Banana", ["small banana", "medium banana", "large banana"]), ["small", "medium", "large"]);
  assert.deepEqual(unitChipLabels("Chocolate cake", ["slice", "café slice"]), ["slice", "café slice"]);
});

test("beside only a half, the full one reads as whole", () => {
  assert.deepEqual(unitChipLabels("Parsnip", ["parsnip", "half parsnip"]), ["whole", "half"]);
});

test("a whole, half and quarter chicken read as sizes", () => {
  assert.deepEqual(unitChipLabels("Chicken, whole roast, skin on", ["whole chicken", "half chicken", "quarter chicken"]), ["whole", "half", "quarter"]);
});
