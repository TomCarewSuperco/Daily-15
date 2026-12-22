import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateWorkoutKcal } from "../../src/app/running";
import { formatSwimPace, lastPool, swimMet, swimMetres, swimSummary } from "../../src/app/swim";
import type { Workout } from "../../src/app/types";

test("lengths of a pool make the distance; open water is typed in metres", () => {
  assert.equal(swimMetres({ where: "pool", poolM: 25, lengths: 40 }), 1000);
  assert.equal(swimMetres({ where: "pool", poolM: 25 }), null);
  assert.equal(swimMetres({ where: "open" }, 1500), 1500);
});

test("pace per 100 m", () => {
  assert.equal(formatSwimPace(30, 1500), "2:00 /100 m");
  assert.equal(formatSwimPace(25, 1000), "2:30 /100 m");
});

test("calories by stroke: butterfly most, recreational backstroke least", () => {
  const kcal = (stroke: "crawl" | "breaststroke" | "backstroke" | "butterfly", intensity: "light" | "moderate" | "intense") =>
    estimateWorkoutKcal({ category: "Swimming", durationMin: 60, intensity, swim: { where: "pool", stroke } }, 80)!;
  assert.equal(kcal("butterfly", "moderate"), 1100);
  assert.equal(kcal("backstroke", "light"), 380);
  assert.ok(kcal("breaststroke", "intense") > kcal("breaststroke", "light") * 1.8);
});

test("front crawl with a distance goes by speed", () => {
  assert.equal(swimMet("crawl", "light", 1.5, 30), 8);
  assert.equal(swimMet("crawl", "light", 2.1, 30), 10.5);
  assert.equal(swimMet("crawl", "intense", 0.9, 30), 5.8);
  // Breaststroke doesn't: speed means less there.
  assert.equal(swimMet("breaststroke", "light", 2, 30), 5.3);
});

test("the history line and the pool remembered for next time", () => {
  const w: Workout = { id: "s", date: "2026-12-20", category: "Swimming", name: "Swim", durationMin: 30, intensity: "moderate", distanceKm: 1.5, swim: { where: "pool", stroke: "crawl", poolM: 25, lengths: 60 }, exercises: [] };
  assert.equal(swimSummary(w), "1,500 m front crawl · 60 × 25 m · 2:00 /100 m");
  assert.equal(lastPool([]), 25);
  assert.equal(lastPool([w, { ...w, id: "t", date: "2026-12-21", swim: { where: "pool", poolM: 50, lengths: 20 } }]), 50);
});

import { setsLine, setsMetres, setsRestMin, swimMet } from "../../src/app/swim";

test("swim sets: distance, words and rest", () => {
  const sets = [{ reps: 10, metres: 100, kind: "swim" as const, restSec: 20 }, { reps: 4, metres: 50, kind: "kick" as const }];
  assert.equal(setsMetres(sets), 1200);
  assert.equal(setsLine(sets), "10 × 100 m (20 s rest), 4 × 50 m kick");
  assert.equal(setsRestMin(sets), 3);
});

test("intervals use stroke and effort, not average speed", () => {
  // 1,200 m in 40 minutes is slow on average because of the rests.
  assert.equal(swimMet("crawl", "intense", 1.2, 40), 5.8);
  assert.equal(swimMet("crawl", "intense", 1.2, 40, true), 10.5);
});
