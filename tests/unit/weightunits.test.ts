import { test } from "node:test";
import assert from "node:assert/strict";
import { formatWeight, formatWeightAmount, formatWeightChange, formatWeightRate, fromKg, stonesAndPounds, toKg } from "../../src/app/units";

test("body weight shows in kilograms, stones and pounds, or pounds", () => {
  assert.equal(formatWeight(91.2, "kg"), "91.2 kg");
  assert.equal(formatWeight(91.2, "lb"), "201.1 lb");
  assert.equal(formatWeight(91.2, "st"), "14 st 5.1 lb");
  assert.equal(formatWeight(88.9, "st"), "14 st");
  assert.equal(formatWeight(88.95, "st"), "14 st 0.1 lb");
  assert.deepEqual(stonesAndPounds(63.5), [10, 0]);
});

test("changes read in pounds under a stone, with a sign", () => {
  assert.equal(formatWeightChange(-1.2, "kg"), "−1.2 kg");
  assert.equal(formatWeightChange(-1.2, "st"), "−2.6 lb");
  assert.equal(formatWeightChange(0.8, "lb"), "+1.8 lb");
  assert.equal(formatWeightAmount(7.5, "st"), "1 st 2.5 lb");
  assert.equal(formatWeightRate(0.5, "st"), "1.1 lb a week");
  assert.equal(formatWeightChange(0, "kg"), "0.0 kg");
});

test("pounds typed in come back the same", () => {
  for (const lb of [135, 201.5, 180.2]) assert.equal(fromKg(toKg(lb, "lb"), "lb"), lb);
  assert.equal(toKg(91.24, "kg"), 91.2);
});
