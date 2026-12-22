import { test } from "node:test";
import assert from "node:assert/strict";
import type { Workout as HealthWorkout } from "@capgo/capacitor-health";
import { fromHealthWorkout, mergeHealthWorkouts, parseMetres } from "../../src/app/native/healthMap";

const hw = (extra: Partial<HealthWorkout>): HealthWorkout => ({
  workoutType: "cycling",
  duration: 3600,
  startDate: "2026-12-20T09:00:00Z",
  endDate: "2026-12-20T10:00:00Z",
  sourceName: "Strava",
  platformId: "abc",
  ...extra,
});

test("outdoor ride: road kind, distance, calories and speed-based effort", () => {
  const w = fromHealthWorkout(hw({ totalDistance: 28000, totalEnergyBurned: 650 }), "Apple Health");
  assert.equal(w.category, "Cycling");
  assert.equal(w.id, "health-abc");
  assert.equal(w.distanceKm, 28);
  assert.equal(w.kcalBurned, 650);
  assert.deepEqual(w.ride, { kind: "road" });
  assert.equal(w.intensity, "intense");
  assert.equal(w.name, "Ride (Strava)");
});

test("slow outdoor ride is light", () => {
  assert.equal(fromHealthWorkout(hw({ totalDistance: 12000 }), "Apple Health").intensity, "light");
});

test("indoor rides from the metadata flag or the stationary type", () => {
  const a = fromHealthWorkout(hw({ metadata: { HKIndoorWorkout: "1", HKElevationAscended: "300" }, totalEnergyBurned: 600 }), "Apple Health");
  assert.deepEqual(a.ride, { kind: "indoor" });
  assert.equal(a.name, "Indoor ride (Strava)");
  assert.equal(a.intensity, "intense");
  assert.equal(fromHealthWorkout(hw({ workoutType: "bikingStationary" }), "Health Connect").ride?.kind, "indoor");
});

test("climb read when the metadata carries it", () => {
  assert.equal(fromHealthWorkout(hw({ metadata: { HKElevationAscended: "41200 cm" } }), "Apple Health").ride?.climbM, 412);
  assert.equal(parseMetres("1352 ft"), 412);
  assert.equal(parseMetres("412 m"), 412);
  assert.equal(parseMetres("lots"), undefined);
});

test("non-rides keep no ride detail", () => {
  const w = fromHealthWorkout(hw({ workoutType: "running" }), "Apple Health");
  assert.equal(w.category, "Running");
  assert.equal(w.ride, undefined);
});

test("merge adds new rides once and upgrades old imports without overwriting edits", () => {
  const fresh = fromHealthWorkout(hw({ totalDistance: 28000 }), "Apple Health");
  const old = { ...fresh, ride: undefined, name: "Cycling (Strava)", intensity: "moderate" as const };
  const edited = { ...fresh, id: "health-x", ride: { kind: "mtb" as const, climbM: 500 } };
  const freshX = { ...fresh, id: "health-x" };
  const r = mergeHealthWorkouts([old, edited], [fresh, freshX]);
  assert.equal(r.added, 0);
  assert.equal(r.updated, 1);
  assert.deepEqual(r.workouts[0].ride, { kind: "road" });
  assert.equal(r.workouts[0].name, "Ride (Strava)");
  assert.deepEqual(r.workouts[1].ride, { kind: "mtb", climbM: 500 });
  assert.equal(mergeHealthWorkouts([], [fresh]).added, 1);
});
