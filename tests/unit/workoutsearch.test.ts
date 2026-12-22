import { test } from "node:test";
import assert from "node:assert/strict";
import { searchWorkouts } from "../../src/app/workoutSearch";

const names = (q: string) => searchWorkouts(q, []);

test("finds ready-made sessions by name, equipment and exercise", () => {
  assert.equal(names("legs").ready[0].name, "Legs");
  assert.ok(names("kettlebell").ready.some((w) => w.name === "Kettlebell basics"));
  assert.ok(names("kb").ready.some((w) => w.name === "Kettlebell basics"));
  assert.ok(names("deadlift").ready.some((w) => w.name === "Gym full body B"));
  assert.ok(names("dumbbell upper").ready.every((w) => /dumbbell/i.test(w.name)));
});

test("finds activities from everyday words", () => {
  assert.deepEqual(names("stairs").activities, ["Stair climber"]);
  assert.deepEqual(names("run").activities, ["Running"]);
  assert.ok(names("bike").activities.includes("Cycling"));
  assert.ok(names("yoga").activities.includes("Yoga"));
});

test("finds single exercises and muscles", () => {
  assert.equal(names("goblet").exercises[0].name, "Goblet squat");
  assert.ok(names("glutes").exercises.length > 0);
});

test("saved workouts come first and every word must match", () => {
  const t = [{ id: "a", name: "Monday push", category: "Weight training", intensity: "moderate" as const, exercises: [{ name: "Bench press", sets: [] }] }];
  assert.equal(searchWorkouts("push", t).mine.length, 1);
  assert.equal(searchWorkouts("push zebra", t).mine.length, 0);
  assert.deepEqual(names("   "), { mine: [], ready: [], activities: [], exercises: [] });
});
