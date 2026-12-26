import { test } from "node:test";
import assert from "node:assert/strict";
import { occasionEntries, occasionFor, occasionOn, occasionTotals, standardCounts } from "../../src/app/occasions";
import { waterDays, explainWeek } from "../../src/app/weightWhy";
import { addDays, suggestTargets } from "../../src/app/calc";
import { emptyStateForTests as empty } from "./fixtures";
import type { AppState } from "../../src/app/types";

test("Christmas Day and Boxing Day are offered on their dates only", () => {
  assert.equal(occasionFor("2026-12-25"), "christmas");
  assert.equal(occasionFor("2026-12-26"), "boxing");
  assert.equal(occasionFor("2026-12-24"), null);
});

test("a standard Christmas Day is in the expected range", () => {
  const t = occasionTotals("christmas", standardCounts("christmas"));
  assert.ok(t.kcal > 4000 && t.kcal < 5000, String(t.kcal));
  assert.ok(t.units > 8 && t.units < 12, String(t.units));
});

test("entries: one per item, drinks not scaled by size, marked with the occasion", () => {
  const e = occasionEntries("christmas", { roasties: 2, wine: 3 }, "2026-12-25", 1.2);
  assert.equal(e.length, 2);
  const pot = e.find((x) => x.name === "Roast potatoes")!;
  assert.equal(pot.kcal, 720);
  assert.equal(pot.meal, "lunch");
  const wine = e.find((x) => x.name === "Wine")!;
  assert.equal(wine.kcal, 480);
  assert.equal(wine.alcoholUnits, 6.9);
  assert.ok(e.every((x) => x.occasion === "christmas" && x.estimated));
});

function christmas(): AppState {
  const profile = { name: "", age: 40, sex: "male" as const, heightCm: 180, startWeightKg: 90, targetWeightKg: 85, experience: "beginner" as const, activityLevel: "light" as const, goal: "lose-fat" as const };
  const s: AppState = { ...empty(), profile: { ...profile, targets: suggestTargets(profile), targetsCustomised: false }, foodDiaryDone: [] };
  for (let n = 30; n >= 1; n--) {
    const d = addDays("2026-12-25", -n);
    s.foods.push({ id: `f${n}`, date: d, meal: "dinner", name: "Meal", portion: "1", kcal: 2000, protein: 120, carbs: 200, fat: 70, fibre: 25, salt: 5, estimated: false });
    s.foodDiaryDone!.push(d);
    if (n % 2 === 0) s.weights.push({ id: `w${n}`, date: d, kg: 90 - (30 - n) * 0.03 });
  }
  s.foods.push(...occasionEntries("christmas", standardCounts("christmas"), "2026-12-25"));
  s.foodDiaryDone!.push("2026-12-25");
  s.weights.push({ id: "w26", date: "2026-12-26", kg: 90.6 }, { id: "w27", date: "2026-12-27", kg: 90.1 });
  return s;
}

test("the mornings after Christmas Day are treated as water", () => {
  const s = christmas();
  assert.equal(occasionOn(s, "2026-12-25"), "christmas");
  const w = waterDays(s);
  assert.match(w.get("2026-12-26") ?? "", /Christmas Day/);
  assert.match(w.get("2026-12-27") ?? "", /Christmas Day/);
});

test("the week's note puts Christmas Day in proportion", () => {
  const why = explainWeek(christmas(), "2026-12-27")!;
  const line = why.lines.find((l) => l.startsWith("Christmas Day came to"));
  assert.ok(line, why.lines.join(" | "));
  assert.match(line!, /at most 0\.\d kg of fat/);
});
