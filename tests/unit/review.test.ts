import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, suggestTargets, todayKey } from "../../src/app/calc";
import { readableFood, weeklyReview } from "../../src/app/review";
import { emptyStateForTests as empty } from "./fixtures";
import type { AppState, FocusGoal, FoodEntry } from "../../src/app/types";

const END = addDays(todayKey(), -1);
const day = (n: number) => addDays(END, -n);
let id = 0;

function make({ kgPerWeek = -0.6, kcal = 2000, protein = 150, extra = {}, focus = [] as FocusGoal[], sex = "male" as "male" | "female", calories, adjustedAt, weighIns = true, foodDays = 7 }: {
  kgPerWeek?: number; kcal?: number; protein?: number; extra?: Partial<FoodEntry>; focus?: FocusGoal[]; sex?: "male" | "female"; calories?: number; adjustedAt?: string; weighIns?: boolean; foodDays?: number;
} = {}): AppState {
  const targets = suggestTargets({ age: 40, sex, heightCm: 180, startWeightKg: 95, targetWeightKg: 85, activityLevel: "light", goal: "lose-fat" });
  if (calories) targets.calories = calories;
  const s: AppState = { ...empty(), profile: { name: "", age: 40, sex, heightCm: 180, startWeightKg: 95, targetWeightKg: 85, experience: "beginner", activityLevel: "light", goal: "lose-fat", focus, targets, targetsCustomised: false, adjustedAt } };
  for (let n = 0; n < 21; n++) {
    if (weighIns && n % 2 === 0) s.weights.push({ id: `w${n}`, date: day(n), kg: 90 - (kgPerWeek * n) / 7 });
    if (n < foodDays) s.foods.push({ id: `f${++id}`, date: day(n), meal: "lunch", name: "Day's food", portion: "1", kcal, protein, carbs: 200, fat: 60, fibre: 30, estimated: false, ...extra });
    if (n < 7) s.routineLogs[day(n)] = { date: day(n), mode: "standard", completedIds: [], finished: true };
    s.activity[day(n)] = { date: day(n), steps: 9000, distanceKm: 7, activeMinutes: 40, activityKcal: 300 };
    s.water[day(n)] = 2500;
  }
  // Using the app for a while, so it's past the settling-in weeks.
  s.foods.push({ id: `old${++id}`, date: day(40), meal: "lunch", name: "Old food", portion: "1", kcal: 500, protein: 30, carbs: 50, fat: 20, fibre: 5, estimated: false });
  s.workouts.push({ id: "wk", date: day(2), category: "Weight training", name: "Gym", durationMin: 45, intensity: "moderate", exercises: [] });
  return s;
}

test("steady loss is on track with no change suggested", () => {
  const r = weeklyReview(make({ kgPerWeek: -0.6 }), END);
  assert.equal(r.status, "on-track");
  assert.equal(r.adjustment, null);
  assert.ok(r.wins.some((w) => w.includes("steady rate")));
});

test("losing more than 1% a week suggests eating 150 kcal more", () => {
  const s = make({ kgPerWeek: -1.5 });
  const r = weeklyReview(s, END);
  assert.equal(r.status, "too-fast");
  assert.equal(r.adjustment?.change.calories, s.profile!.targets.calories + 150);
});

test("two flat weeks on target suggests 150 kcal less", () => {
  const s = make({ kgPerWeek: 0, kcal: 2000, calories: 2000 });
  const r = weeklyReview(s, END);
  assert.equal(r.status, "stalled");
  assert.equal(r.adjustment?.change.calories, 1850);
});

test("two flat weeks while eating over target asks to hit the target first", () => {
  const r = weeklyReview(make({ kgPerWeek: 0, kcal: 2400, calories: 2000 }), END);
  assert.equal(r.status, "over-target");
  assert.equal(r.adjustment, null);
  assert.ok(r.lessOf.some((p) => p.id === "calories"));
});

test("never suggests a target below the floor", () => {
  const r = weeklyReview(make({ kgPerWeek: 0, kcal: 1200, calories: 1200, sex: "female" }), END);
  assert.equal(r.adjustment, null);
  assert.ok(r.notes.some((n) => n.includes("minimum")));
});

test("waits two weeks after an accepted change", () => {
  const r = weeklyReview(make({ kgPerWeek: 0, calories: 2000, adjustedAt: day(5) }), END);
  assert.equal(r.adjustment, null);
  assert.ok(r.notes.some((n) => n.includes("recently")));
});

test("too few weigh-ins means no judgement on weight", () => {
  const r = weeklyReview(make({ weighIns: false }), END);
  assert.equal(r.status, "not-enough-data");
  assert.equal(r.adjustment, null);
});

test("cholesterol focus puts saturated fat first, with the foods responsible", () => {
  const s = make({ focus: ["cholesterol"], extra: { satFat: 38, sugars: 40, salt: 4 } });
  s.foods.push({ id: "cheese", date: day(1), meal: "snacks", name: "Cheddar cheese", portion: "30 g", kcal: 125, protein: 7, carbs: 0, fat: 10, fibre: 0, satFat: 6.6, estimated: true });
  const r = weeklyReview(s, END);
  assert.equal(r.lessOf[0].id, "sat-fat");
  assert.equal(r.lessOf[0].focus, true);
  assert.ok(r.lessOf[0].detail?.includes("day's food"));
  assert.ok(r.moreOf.some((p) => p.id === "unsaturated"));
});

test("saturated fat isn't judged when most food has no figure", () => {
  const r = weeklyReview(make({ focus: ["cholesterol"] }), END);
  assert.ok(!r.lessOf.some((p) => p.id === "sat-fat"));
});

test("over 14 units of alcohol is flagged", () => {
  const s = make();
  for (let n = 0; n < 4; n++) s.foods.push({ id: `beer${n}`, date: day(n), meal: "snacks", name: "Beer, 4%", portion: "2 pints", kcal: 488, protein: 6, carbs: 41, fat: 0, fibre: 0, alcoholUnits: 4.5, estimated: true });
  const r = weeklyReview(s, END);
  const a = r.lessOf.find((p) => p.id === "alcohol");
  assert.match(a?.text ?? "", /^Drinks: about 1,952 kcal this week/);
  assert.match(a?.detail ?? "", /^18 units over 4 days/);
  // One heavy week isn't a pattern: no health warning yet.
  assert.doesNotMatch(a?.detail ?? "", /health risks/);
});

test("low protein at breakfast is called out", () => {
  const s = make({ protein: 90 });
  for (let n = 0; n < 7; n++) s.foods.push({ id: `b${n}`, date: day(n), meal: "breakfast", name: "Toast", portion: "2 slices", kcal: 200, protein: 8, carbs: 38, fat: 2, fibre: 3, estimated: true });
  const r = weeklyReview(s, END);
  const p = r.moreOf.find((x) => x.id === "protein");
  assert.ok(p?.detail?.includes("Breakfast averaged only 8 g"));
});

test("at most three points in each list", () => {
  const r = weeklyReview(make({ protein: 50, extra: { fibre: 5, satFat: 50, sugars: 150, salt: 12 } }), END);
  assert.ok(r.moreOf.length <= 3 && r.lessOf.length <= 3);
});

test("eating over target isn't flagged while weight comes off steadily", () => {
  const r = weeklyReview(make({ kgPerWeek: -0.6, kcal: 2400, calories: 2000 }), END);
  assert.equal(r.status, "on-track");
  assert.ok(!r.lessOf.some((p) => p.id === "calories"));
});

test("estimated days count in the picture, are reported, and don't unlock target changes", () => {
  // Weight flat, so the review would suggest eating less if it trusted the food data.
  const s = make({ kgPerWeek: 0, foodDays: 3 });
  for (let n = 3; n < 7; n++) s.foods.push({ id: `r${n}`, date: day(n), meal: "dinner", name: "Estimated day: typical", portion: "share", kcal: 2000, protein: 120, carbs: 200, fat: 70, fibre: 20, estimated: true, rough: "typical", roughScope: "day" });
  const r = weeklyReview(s, END);
  assert.deepEqual(r.foodCoverage, { logged: 3, estimated: 4, missing: 0 });
  assert.ok(r.notes.some((n) => n.includes("4 of 7 days were estimated")));
  assert.equal(r.adjustment, null);
});

test("weight steady but waist down: progress, and no calorie cut", () => {
  const s = make({ kgPerWeek: 0, kcal: 2000, calories: 2000 });
  s.measurements.push({ id: "m1", date: day(30), waistCm: 98 }, { id: "m2", date: day(2), waistCm: 96 });
  const r = weeklyReview(s, END);
  assert.match(r.headline, /Weight steady, but your waist is down 2 cm in 4 weeks/);
  assert.equal(r.adjustment, null);
  assert.ok(r.notes.some((n) => /target stays/.test(n)));
});

test("too few weigh-ins: a waist change still gives a headline, in the chosen unit", () => {
  const s = make({ weighIns: false });
  s.profile!.lengthUnit = "in";
  s.measurements.push({ id: "m1", date: day(26), waistCm: 100 }, { id: "m2", date: day(1), waistCm: 97.5 });
  assert.match(weeklyReview(s, END).headline, /^Your waist is down 1 inch in 4 weeks/);
});

test("on track: waist loss is a win; no recent waist asks for one", () => {
  const s = make({ kgPerWeek: -0.6 });
  s.measurements.push({ id: "m1", date: day(29), waistCm: 98 }, { id: "m2", date: day(1), waistCm: 96.5 });
  assert.ok(weeklyReview(s, END).wins[0].startsWith("Waist down 1.5 cm"));
  const none = weeklyReview(make({ kgPerWeek: -0.6 }), END);
  assert.ok(none.notes.some((n) => /Measure your waist every two to four weeks/.test(n)));
  // One measurement a week apart is within measuring error: no claim.
  const close = make({ kgPerWeek: 0, kcal: 2000, calories: 2000 });
  close.measurements.push({ id: "a", date: day(8), waistCm: 98 }, { id: "b", date: day(1), waistCm: 96 });
  assert.doesNotMatch(weeklyReview(close, END).headline, /waist/);
});

test("first three weeks: no weight verdict, wins lead, early gain explained", () => {
  const s = make({ kgPerWeek: 1.2 });
  s.foods = s.foods.filter((f) => f.date >= day(8));
  s.weights = s.weights.filter((w) => w.date >= day(8));
  const r = weeklyReview(s, END);
  assert.equal(r.status, "settling");
  assert.equal(r.adjustment, null);
  assert.match(r.weightNote ?? "", /^Weight is up .* since you started/);
  assert.match(r.headline, /^Active every day this week/);
  assert.ok(r.daysIn < 21);
});

test("one thing to try, the rest as more ideas, with actions to commit to", () => {
  const r = weeklyReview(make({ protein: 50, extra: { fibre: 5, satFat: 50, sugars: 150, salt: 12 } }), END);
  assert.ok(r.tryThis);
  assert.ok(r.tryThis!.action);
  assert.ok(r.moreIdeas.length <= 4);
  assert.ok(!r.moreIdeas.some((x) => x.id === r.tryThis!.id));
});

test("wins: weights lifted and protein against the first week", () => {
  const s = make({ protein: 150 });
  s.foods.push(...[34, 35, 36].map((n) => ({ id: `fw${n}`, date: day(n), meal: "lunch" as const, name: "Early", portion: "1", kcal: 1800, protein: 90, carbs: 200, fat: 60, fibre: 20, estimated: false })));
  s.foods = s.foods.filter((f) => f.id !== s.foods.find((x) => x.name === "Old food")?.id);
  s.workouts.push({ id: "g1", date: day(35), category: "Weight training", name: "Gym", durationMin: 40, intensity: "moderate", exercises: [{ name: "Goblet squat", sets: [{ reps: 10, weightKg: 12 }] }] });
  s.workouts.push({ id: "g2", date: day(1), category: "Weight training", name: "Gym", durationMin: 40, intensity: "moderate", exercises: [{ name: "Goblet squat", sets: [{ reps: 10, weightKg: 16 }] }] });
  const r = weeklyReview(s, END);
  assert.ok(r.wins.some((w) => w === "Goblet squat: up from 12 kg to 16 kg since you started."), r.wins.join(" | "));
  assert.ok(r.wins.some((w) => /^Protein up from 90 g to 1\d\d g a day since your first week/.test(w)), r.wins.join(" | "));
});

test("drinks: a pattern over weeks adds the health line; heavy days are noted", () => {
  const s = make();
  for (let n = 0; n < 28; n += 2) s.foods.push({ id: `bb${n}`, date: day(n), meal: "snacks", name: "Lager", portion: "4 pints", kcal: 720, protein: 6, carbs: 60, fat: 0, fibre: 0, alcoholUnits: 9, estimated: true });
  const a = weeklyReview(s, END).lessOf.find((p) => p.id === "alcohol")!;
  assert.match(a.detail!, /health risks/);
  assert.match(a.detail!, /had 8 units or more/);
  assert.match(a.detail!, /lower-strength beer/);
});

test("a steps gap isn't buried under focus-area food advice", () => {
  const s = make({ focus: ["cholesterol"], extra: { satFat: 38, fibre: 5 } });
  for (let n = 0; n < 21; n++) s.activity[day(n)] = { date: day(n), steps: 6200, distanceKm: 4, activeMinutes: 40, activityKcal: 200 };
  const r = weeklyReview(s, END);
  const order = [r.tryThis!, ...r.moreIdeas].map((x) => x.id);
  assert.ok(order.indexOf("steps") <= 1, order.join(", "));
});

test("age 55: protein ranks higher with per-meal advice; one strength day isn't enough", () => {
  const s = make({ protein: 100 });
  s.profile!.age = 55;
  const r = weeklyReview(s, END);
  const protein = r.moreOf.find((x) => x.id === "protein") ?? r.moreIdeas.find((x) => x.id === "protein") ?? r.tryThis;
  assert.equal(protein?.action, "25 to 30 g of protein at every meal");
  assert.match(protein?.detail ?? "", /From about 50/);
  const young = weeklyReview(make({ protein: 100 }), END);
  const yp = [young.tryThis, ...young.moreIdeas].find((x) => x?.id === "protein");
  assert.ok(yp && protein && protein.priority > yp.priority);
});

test("age 55, protein met but bunched: suggests spreading it", () => {
  const s = make({ protein: 150 });
  s.profile!.age = 55;
  for (let n = 0; n < 7; n++) s.foods.push({ id: `bk${n}`, date: day(n), meal: "breakfast", name: "Toast", portion: "2 slices", kcal: 200, protein: 8, carbs: 38, fat: 2, fibre: 3, estimated: true });
  const all = (r: ReturnType<typeof weeklyReview>) => [...r.moreOf, ...r.lessOf];
  assert.ok(all(weeklyReview(s, END)).some((x) => x.id === "protein-spread"));
  const young = make({ protein: 150 });
  for (let n = 0; n < 7; n++) young.foods.push({ id: `yb${n}`, date: day(n), meal: "breakfast", name: "Toast", portion: "2 slices", kcal: 200, protein: 8, carbs: 38, fat: 2, fibre: 3, estimated: true });
  assert.ok(!all(weeklyReview(young, END)).some((x) => x.id === "protein-spread"));
});

test("age 70 adds balance; a woman of 52 gets bone advice and two strength days", () => {
  const old = make();
  old.profile!.age = 70;
  assert.ok(weeklyReview(old, END).moreOf.concat(weeklyReview(old, END).lessOf).length >= 0);
  const r70 = weeklyReview(old, END);
  assert.ok([r70.tryThis, ...r70.moreIdeas].some((x) => x?.id === "balance"), JSON.stringify([r70.tryThis, ...r70.moreIdeas].map((x) => x?.id)));
  const woman = make({ sex: "female" });
  woman.profile!.age = 52;
  // No daily 15 or gym this week, so no strength days.
  woman.routineLogs = {};
  woman.workouts = [];
  const rw = weeklyReview(woman, END);
  const ids = [rw.tryThis, ...rw.moreIdeas].map((x) => x?.id);
  assert.ok(ids.includes("strength"), ids.join(", "));
  assert.ok(ids.includes("calcium"), ids.join(", "));
  assert.match([rw.tryThis, ...rw.moreIdeas].find((x) => x?.id === "strength")!.detail!, /menopause/);
});

test("one big day is called out with what it cost, ahead of the weekend average", () => {
  const s = make({ kgPerWeek: -0.6, kcal: 1900, calories: 2000 });
  const big = day(2);
  s.foods.push({ id: `big${++id}`, date: big, meal: "dinner", name: "Pizza", portion: "1", kcal: 1300, protein: 50, carbs: 150, fat: 50, fibre: 8, estimated: false });
  s.foods.push({ id: `big${++id}`, date: big, meal: "dinner", name: "Lager", portion: "4", kcal: 800, protein: 0, carbs: 60, fat: 0, fibre: 0, alcoholUnits: 9, estimated: false });
  const r = weeklyReview(s, END);
  const pt = [...r.lessOf, ...(r.moreIdeas ?? []), r.tryThis].find((x) => x?.id === "big-day");
  assert.ok(pt, "big day flagged");
  assert.match(pt!.text, /4,000 kcal, 2,000 over your target/);
  assert.match(pt!.detail!, /used up about .* days? of the week's progress/);
  assert.match(pt!.detail!, /pizza/);
  assert.ok(!r.lessOf.some((x) => x.id === "weekend") || ![0, 6].includes(new Date(`${big}T12:00:00`).getDay()));
});

test("an even week has no big day", () => {
  const r = weeklyReview(make({ kgPerWeek: -0.6, kcal: 1900, calories: 2000 }), END);
  assert.ok(![...r.lessOf, r.tryThis].some((x) => x?.id === "big-day"));
});

test("losing fast while eating well under target: eat up to it, no target change", () => {
  const s = make({ kgPerWeek: -1.5, kcal: 1500, calories: 2100 });
  const r = weeklyReview(s, END);
  assert.equal(r.status, "too-fast");
  assert.equal(r.adjustment, null);
  assert.match(r.headline, /averaging 1,500 kcal against your 2,100 target/);
});

test("one fast week after a steady one is treated as likely water, not a reason to change the target", () => {
  const s = make({ kgPerWeek: 0 });
  s.weights = s.weights.map((w) => (w.date > day(7) ? { ...w, kg: w.kg - 1.4 } : w));
  const r = weeklyReview(s, END);
  assert.equal(r.adjustment, null);
  assert.notEqual(r.status, "too-fast");
  assert.ok(r.notes.some((n) => /often water/.test(n)));
  assert.ok(!r.wins.some((w) => /steady rate/.test(w)), "a fast week isn't called steady");
});

/** Adds extra food to every Friday, Saturday and Sunday in the last `weeks` weeks. */
function bigWeekends(s: AppState, weeks: number, extra = 900) {
  for (let n = 0; n < weeks * 7; n++) {
    if (![5, 6, 0].includes(new Date(`${day(n)}T12:00:00`).getDay())) continue;
    s.foods.push({ id: `wk${++id}`, date: day(n), meal: "dinner", name: "Beer, bitter", portion: "3 pints", kcal: extra * 0.5, protein: 2, carbs: 40, fat: 0, fibre: 0, alcoholUnits: 6, estimated: false });
    s.foods.push({ id: `wk${++id}`, date: day(n), meal: "dinner", name: "Bolognese sauce (with meat), homemade (richer)", portion: "1", kcal: extra * 0.5, protein: 30, carbs: 20, fat: 30, fibre: 3, estimated: false });
  }
}

test("a big weekend across several days is one point, with the days and drinks named readably", () => {
  const s = make({ kgPerWeek: -0.6, kcal: 1900, calories: 2000 });
  bigWeekends(s, 1);
  const r = weeklyReview(s, END);
  const all = [...r.lessOf, r.tryThis].filter(Boolean);
  const pt = all.find((x) => x!.id === "big-weekend");
  assert.ok(pt, all.map((x) => x!.id).join(", "));
  assert.match(pt!.text, /kcal above your weekdays/);
  assert.match(pt!.detail!, /bolognese sauce/);
  assert.ok(!/homemade|richer|\(/.test(pt!.detail!.split("Most of the food came from")[1].split(".")[0]), pt!.detail);
  assert.match(pt!.detail!, /kcal came from drinks/);
  assert.ok(!all.some((x) => x!.id === "big-day" || x!.id === "weekend"), "no repeat of the same point");
});

test("big weekends three weeks running are called a pattern", () => {
  const s = make({ kgPerWeek: -0.6, kcal: 1900, calories: 2000, foodDays: 21 });
  bigWeekends(s, 3);
  const r = weeklyReview(s, END);
  const pt = [...r.lessOf, r.tryThis].find((x) => x?.id === "big-weekend");
  assert.match(pt!.text, /third weekend running/);
});

test("food names read naturally", () => {
  assert.equal(readableFood("Beer, bitter"), "bitter beer");
  assert.equal(readableFood("Wine, red"), "red wine");
  assert.equal(readableFood("Bolognese sauce (with meat), homemade (richer)"), "bolognese sauce");
  assert.equal(readableFood("Chicken breast, roast, skin on"), "chicken breast");
  assert.equal(readableFood("Cake, chocolate fudge"), "cake");
});

test("a kept commitment is a win, and a missed one comes back smaller", () => {
  const s = make({ kgPerWeek: 0, calories: 2000, kcal: 2000 });
  // Steps short, so the steps point appears again.
  for (let n = 0; n < 7; n++) s.activity[day(n)].steps = 5000;
  s.commitments = [
    { id: "c1", text: "Have 20 g of protein at breakfast", sourceId: "protein", start: day(6), ticks: [day(6), day(5), day(4), day(3), day(2)] },
    { id: "c2", text: "A 15-minute walk every day", sourceId: "steps", start: day(6), ticks: [day(6)] },
  ];
  const r = weeklyReview(s, END);
  assert.ok(r.wins.some((w) => w.includes("Kept your commitment, 'Have 20 g of protein at breakfast', on five of seven days")));
  const steps = [r.tryThis, ...r.moreIdeas].find((x) => x?.id === "steps")!;
  assert.match(steps.detail!, /kept it on one of seven days/);
  assert.match(steps.action!, /on three days this week$/);
});

test("days off ill put movement advice and target changes on hold", () => {
  const s = make({ kgPerWeek: 0, calories: 2000, kcal: 2000 });
  for (let n = 0; n < 4; n++) delete s.routineLogs[day(n)];
  for (let n = 0; n < 7; n++) s.activity[day(n)].steps = 3000;
  s.sickDays = [day(0), day(1), day(2)];
  s.restDays = [day(0), day(1), day(2)];
  const r = weeklyReview(s, END);
  assert.equal(r.adjustment, null);
  const ids = [...r.moreOf, ...r.lessOf].map((x) => x.id);
  assert.ok(!ids.includes("active-days") && !ids.includes("steps") && !ids.includes("strength"));
  assert.ok(r.notes.some((n) => n.includes("unwell on three days")));
});

test("planned rest days aren't counted as missed", () => {
  const s = make();
  delete s.routineLogs[day(1)];
  delete s.routineLogs[day(4)];
  delete s.routineLogs[day(5)];
  s.restDays = [day(1), day(4)];
  const r = weeklyReview(s, END);
  const active = [...r.moreOf, ...r.lessOf].find((x) => x.id === "active-days");
  assert.ok(active, "one unexplained day still counts");
  assert.match(active!.text, /four of seven|4 of seven/);
  assert.match(active!.text, /two rest/);
  s.restDays.push(day(5));
  // A third rest day isn't part of the plan.
  assert.ok([...weeklyReview(s, END).moreOf].some((x) => x.id === "active-days"));
});

test("food choices after the 15: kept is a win, mostly missed is a point naming the one that slips", () => {
  const s = make();
  s.intentions = Object.fromEntries([0, 1, 2, 3].map((n) => [day(n), { id: "late-snacks", text: "Nothing to eat after 8pm", done: n === 0 }]));
  const r = weeklyReview(s, END);
  const pt = [r.tryThis, ...r.moreIdeas].find((x) => x?.id === "intentions");
  assert.ok(pt);
  assert.match(pt!.text, /kept one of four/);
  assert.match(pt!.detail!, /'Nothing to eat after 8pm' slipped three times/);
  s.intentions = Object.fromEntries([0, 1, 2, 3].map((n) => [day(n), { id: "protein", text: "Protein at every meal", done: true }]));
  // Fewer other wins, so this one makes the top five.
  for (let n = 0; n < 7; n++) s.activity[day(n)].steps = 4000;
  assert.ok(weeklyReview(s, END).wins.some((w) => w.includes("food choice after your 15 on four of four days")));
});
