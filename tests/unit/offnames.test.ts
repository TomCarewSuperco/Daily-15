import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, untag } from "../../src/app/components/barcode";

const n = { "energy-kcal_100g": 150 };

test("Open Food Facts tags lose their language prefix", () => {
  assert.equal(untag("xx:salmon-casarecce"), "Salmon casarecce");
  assert.equal(untag("xx:Frive"), "Frive");
  assert.equal(untag("Frive"), "Frive");
});

test("product names never show 'xx:' and the brand isn't repeated", () => {
  assert.equal(parse({ product_name: "Satay Chicken By Frive", brands: ["xx:frive"], nutriments: n })?.name, "Satay Chicken By Frive");
  assert.equal(parse({ product_name: "Smoky Tomato Basa", brands: ["xx:Frive"], nutriments: n })?.name, "Frive Smoky Tomato Basa");
  assert.equal(parse({ product_name: "Chickpea Jalfrezi", brands: "xx:frive, Frive", nutriments: n })?.name, "Frive Chickpea Jalfrezi");
  assert.equal(parse({ product_name: "Smoky Tomato Basa", brands: "Frive", nutriments: n })?.name, "Frive Smoky Tomato Basa");
});
