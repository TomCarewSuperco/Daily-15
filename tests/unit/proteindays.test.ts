import { test } from "node:test";
import assert from "node:assert/strict";
import { EXAMPLE_DAYS, MAINS, dayTotal } from "../../src/app/proteinDays";
import { startWeight } from "../../src/app/calc";

test("example protein days hit about 140 g without under-eating", () => {
  for (const d of EXAMPLE_DAYS) {
    const t = dayTotal(d);
    assert.ok(t.protein >= 135 && t.protein <= 160, `${d.title}: ${t.protein} g`);
    assert.ok(t.kcal >= 1700 && t.kcal <= 2100, `${d.title}: ${t.kcal} kcal`);
  }
});

test("main-meal table includes chicken breast and is sorted by protein", () => {
  assert.match(MAINS[0].label, /Chicken breast/);
  for (let i = 1; i < MAINS.length; i++) assert.ok(MAINS[i - 1].protein >= MAINS[i].protein);
});

test("start weight follows the earliest weigh-in, so deleting it moves the start", () => {
  const profile = { startWeightKg: 86 } as never;
  const weights = [
    { id: "b", date: "2026-11-20", kg: 91.2 },
    { id: "a", date: "2026-11-18", kg: 91.8 },
  ];
  assert.equal(startWeight({ profile, weights } as never), 91.8);
  assert.equal(startWeight({ profile, weights: weights.filter((w) => w.id !== "a") } as never), 91.2);
  assert.equal(startWeight({ profile, weights: [] } as never), 86);
});
