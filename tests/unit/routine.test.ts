import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../../src/app/calc";
import { DEFAULT_ROUTINE } from "../../src/app/data";
import { buildRoutine, DEFAULT_SETTINGS, estimateMinutes, mainOnce, proposeAfter } from "../../src/app/routine";
import type { RoutineLog } from "../../src/app/types";

const DAY = "2026-11-18";
const fixed = { ...DEFAULT_SETTINGS, variety: false };

test("default is a warm-up, two rounds of the main exercises and a stretch, about 15 minutes", () => {
  const r = buildRoutine(DEFAULT_ROUTINE, "standard", fixed, DAY);
  assert.equal(r[0].id, "march");
  assert.equal(r[r.length - 1].id, "stretch");
  assert.equal(r.length, 2 + 5 * 2);
  assert.equal(new Set(r.map((e) => e.id)).size, r.length, "ids are unique across rounds");
  const mins = estimateMinutes(r);
  assert.ok(mins >= 13 && mins <= 17, `about 15 minutes, got ${mins}`);
});

test("one round is shorter", () => {
  assert.ok(estimateMinutes(buildRoutine(DEFAULT_ROUTINE, "standard", { ...fixed, rounds: 1 }, DAY)) < 11);
});

test("difficulty scales the main exercises, not the warm-up or stretch", () => {
  const up = buildRoutine(DEFAULT_ROUTINE, "standard", { ...fixed, level: 2 }, DAY);
  assert.equal(up.find((e) => e.id === "squat")!.amount, 20); // 15 x 1.3 rounded
  assert.equal(up.find((e) => e.id === "plank")!.amount, 25); // 20 x 1.3, nearest 5 s
  assert.equal(up.find((e) => e.id === "march")!.amount, 180);
  const down = buildRoutine(DEFAULT_ROUTINE, "standard", { ...fixed, level: -2 }, DAY);
  assert.equal(down.find((e) => e.id === "pushup")!.amount, 7);
});

test("light mode is one round at half the amounts", () => {
  const r = buildRoutine(DEFAULT_ROUTINE, "light", DEFAULT_SETTINGS, DAY);
  assert.equal(r.length, 8);
  assert.equal(r.at(-1)!.name, "Slow breathing", "finishes with two minutes of breathing");
  assert.equal(r.find((e) => e.id === "pushup")!.amount, 5);
});

test("variety rotates similar exercises across days", () => {
  const names = new Set<string>();
  for (let n = 0; n < 6; n++) names.add(buildRoutine(DEFAULT_ROUTINE, "standard", DEFAULT_SETTINGS, addDays(DAY, n)).find((e) => e.id === "squat")!.name);
  assert.ok(names.size >= 2, `squat slot varied: ${[...names].join(", ")}`);
  const pushups = new Set<string>();
  for (let n = 0; n < 6; n++) pushups.add(buildRoutine(DEFAULT_ROUTINE, "standard", DEFAULT_SETTINGS, addDays(DAY, n)).find((e) => e.id === "pushup")!.name);
  assert.deepEqual([...pushups], ["Push-ups"]);
});

test("an exercise the user swapped isn't rotated", () => {
  const base = DEFAULT_ROUTINE.map((e) => (e.id === "squat" ? { ...e, name: "Chair sit-to-stand", amount: 12 } : e));
  for (let n = 0; n < 6; n++) assert.equal(buildRoutine(base, "standard", DEFAULT_SETTINGS, addDays(DAY, n)).find((e) => e.id === "squat")!.name, "Chair sit-to-stand");
});

test("too easy steps up; at level 3 it adds a round instead", () => {
  assert.equal(proposeAfter("easy", fixed, [])?.settings.level, 1);
  const p = proposeAfter("easy", { ...fixed, level: 3, rounds: 2 }, []);
  assert.equal(p?.settings.rounds, 3);
  assert.equal(p?.settings.level, 3);
});

test("too hard steps down, then drops a round at the easiest level", () => {
  assert.equal(proposeAfter("hard", fixed, [])?.settings.level, -1);
  assert.equal(proposeAfter("hard", { ...fixed, level: -3, rounds: 2 }, [])?.settings.rounds, 1);
  assert.equal(proposeAfter("hard", { ...fixed, level: -3, rounds: 1 }, []), null);
});

test("three 'about right' sessions in a row suggest a small step up", () => {
  const log = (d: string, feeling: "right" | "easy"): RoutineLog => ({ date: d, mode: "standard", completedIds: [], finished: true, feeling });
  assert.equal(proposeAfter("right", fixed, [log("a", "right"), log("b", "right")]), null);
  assert.equal(proposeAfter("right", fixed, [log("a", "right"), log("b", "right"), log("c", "right")])?.settings.level, 1);
});

test("the preview lists each main exercise once", () => {
  assert.equal(mainOnce(buildRoutine(DEFAULT_ROUTINE, "standard", fixed, DAY)).length, 5);
});

test("with today's time, the step-up option closest to 15 minutes comes first", () => {
  // 13 min 10 s at two rounds: more reps lands near 15, another round overshoots.
  const p = proposeAfter("easy", fixed, [], 790)!;
  assert.equal(p.options?.length, 2);
  assert.equal(p.options![0].label, "More reps");
  assert.ok(p.options![1].minutes! > 15);
  assert.match(p.detail, /13 min 10 s/);
  // A 9-minute session: another round gets closer to 15.
  assert.equal(proposeAfter("easy", fixed, [], 540)!.options![0].label, "Another round");
});

test("'about right' but well under 15 minutes suggests a little more", () => {
  assert.equal(proposeAfter("right", fixed, [], 600)?.headline, "Room for a little more");
  assert.equal(proposeAfter("right", fixed, [], 860), null);
});

test("one exercise can be set harder than the rest", () => {
  const r = buildRoutine(DEFAULT_ROUTINE, "standard", { ...fixed, bias: { pushup: 2 } }, DAY);
  const base = buildRoutine(DEFAULT_ROUTINE, "standard", fixed, DAY);
  assert.ok(r.find((e) => e.id === "pushup")!.amount > base.find((e) => e.id === "pushup")!.amount);
  assert.equal(r.find((e) => e.id === "squat")!.amount, base.find((e) => e.id === "squat")!.amount);
});

test("adjusting an exercise edits the amount you actually do, at its current difficulty", async () => {
  const { shownAmount, baseForShown } = await import("../../src/app/routine");
  const settings = { ...fixed, level: 2, bias: { pushup: 1 } };
  const push = DEFAULT_ROUTINE.find((e) => e.id === "pushup")!;
  const shown = shownAmount(push, settings);
  assert.equal(shown, buildRoutine(DEFAULT_ROUTINE, "standard", settings, DAY).find((e) => e.id === "pushup")!.amount);
  // Set it to 16: the routine then shows 16 at this difficulty.
  const base = DEFAULT_ROUTINE.map((e) => (e.id === "pushup" ? { ...e, amount: baseForShown(16, e, settings) } : e));
  assert.equal(buildRoutine(base, "standard", settings, DAY).find((e) => e.id === "pushup")!.amount, 16);
  const plankBase = DEFAULT_ROUTINE.map((e) => (e.id === "plank" ? { ...e, amount: baseForShown(45, e, settings) } : e));
  assert.equal(buildRoutine(plankBase, "standard", settings, DAY).find((e) => e.id === "plank")!.amount, 45);
});

test("finishing in about 12 minutes puts another round first, also for 'about right'", () => {
  const easy = proposeAfter("easy", fixed, [], 728)!;
  assert.equal(easy.options![0].label, "Another round");
  assert.equal(easy.options![0].minutes, 17);
  const right = proposeAfter("right", fixed, [], 728)!;
  assert.equal(right.headline, "Room for a little more");
  assert.equal(right.options![0].label, "Another round");
});

test("glute and core slots rotate through more exercises; push-ups stay", () => {
  const names = (id: string) => new Set(Array.from({ length: 14 }, (_, n) => buildRoutine(DEFAULT_ROUTINE, "standard", DEFAULT_SETTINGS, addDays(DAY, n)).find((e) => e.id === id)!.name));
  assert.ok(names("bridge").size >= 3, [...names("bridge")].join(", "));
  assert.ok(names("plank").size >= 5, [...names("plank")].join(", "));
  assert.deepEqual([...names("pushup")], ["Push-ups"]);
});

test("the cardio slot never repeats the marching warm-up", async () => {
  const { buildRoutine, settingsOf } = await import("../../src/app/routine");
  const { DEFAULT_ROUTINE } = await import("../../src/app/data");
  const { emptyStateForTests } = await import("./fixtures");
  const settings = settingsOf(emptyStateForTests());
  for (let d = 1; d <= 9; d++) {
    const list = buildRoutine(DEFAULT_ROUTINE, "standard", settings, `2026-11-${String(d).padStart(2, "0")}`);
    assert.ok(!list.some((e) => e.name === "Standing knee raises"), `day ${d}`);
  }
});

test("cool-down stretches cover every area and change from day to day", async () => {
  const { stepsFor } = await import("../../src/app/data");
  const { hasDemo } = await import("../../src/app/exercises");
  const a = stepsFor("Gentle stretching", "2026-11-23")!.map((x) => x.name);
  const b = stepsFor("Gentle stretching", "2026-11-24")!.map((x) => x.name);
  assert.equal(a.length, 4);
  assert.notDeepEqual(a, b);
  for (let d = 1; d <= 8; d++) for (const st of stepsFor("Gentle stretching", `2026-11-0${d}`)!) assert.ok(hasDemo(st.name), st.name);
});

test("a round added after finishing applies from tomorrow, not to today's finished routine", async () => {
  const { settingsForDay } = await import("../../src/app/routine");
  const s = { routineSettings: { ...DEFAULT_SETTINGS, rounds: 3 }, routineLogs: {
    "2026-11-24": { date: "2026-11-24", mode: "standard" as const, completedIds: ["squat", "squat~r2"], finished: true, settings: { level: 0, rounds: 2 } },
    "2026-11-23": { date: "2026-11-23", mode: "standard" as const, completedIds: ["squat", "squat~r2"], finished: true },
  } };
  assert.equal(settingsForDay(s, "2026-11-24", "standard").rounds, 2);
  assert.equal(settingsForDay(s, "2026-11-25", "standard").rounds, 3);
  // Finished before settings were recorded: keeps the rounds actually done.
  assert.equal(settingsForDay(s, "2026-11-23", "standard").rounds, 2);
});

test("warm-up builds with the level; light mode keeps the march; a kept exercise stays every day", async () => {
  const { buildRoutine, DEFAULT_SETTINGS } = await import("../../src/app/routine");
  const { DEFAULT_ROUTINE, stepsFor } = await import("../../src/app/data");
  const warm = (level: number, mode: "standard" | "light" = "standard") => buildRoutine(DEFAULT_ROUTINE, mode, { ...DEFAULT_SETTINGS, level }, "2026-12-01")[0];
  assert.equal(warm(0).name, "March or brisk walk");
  assert.equal(warm(1).name, "Warm-up: march to star jumps");
  assert.equal(warm(3).name, "Warm-up: march, star jumps and skaters");
  assert.equal(warm(2, "light").name, "March or brisk walk");
  assert.deepEqual(stepsFor(warm(1).name)!.map((s) => s.name), ["March or brisk walk", "Arm circles", "Jumping jacks"]);
  // Kept: the same exercise in its slot whatever the day.
  const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
  const plank = (d: string) => buildRoutine(DEFAULT_ROUTINE, "standard", { ...DEFAULT_SETTINGS, keep: { plank: "Lying leg raises" } }, d).find((e) => e.id === "plank")!.name;
  assert.deepEqual(days.map(plank), days.map(() => "Lying leg raises"));
  const knees = days.map((d) => buildRoutine(DEFAULT_ROUTINE, "standard", DEFAULT_SETTINGS, d).find((e) => e.id === "knees")!.name);
  assert.ok(new Set(knees).size > 1);
});

test("a stepped warm-up isn't repeated in the cardio slot", async () => {
  const { buildRoutine, DEFAULT_SETTINGS } = await import("../../src/app/routine");
  const { DEFAULT_ROUTINE, stepsFor } = await import("../../src/app/data");
  for (let d = 1; d <= 6; d++) {
    const r = buildRoutine(DEFAULT_ROUTINE, "standard", { ...DEFAULT_SETTINGS, level: 3 }, `2026-12-0${d}`);
    const warmMoves = stepsFor(r[0].name)!.map((s) => s.name);
    assert.ok(!r.filter((e) => e.id.startsWith("knees")).some((e) => warmMoves.includes(e.name)));
  }
});

test("mountain climbers and burpees are in the cardio rotation; burpees from level 1", () => {
  const names = (level: number) => new Set(Array.from({ length: 20 }, (_, n) => buildRoutine(DEFAULT_ROUTINE, "standard", { ...DEFAULT_SETTINGS, level }, addDays(DAY, n)).find((e) => e.id === "knees")!.name));
  assert.ok(names(0).has("Mountain climbers"));
  assert.ok(!names(0).has("Burpees"));
  assert.ok(names(1).has("Burpees"));
});

test("hidden exercises never come up or get offered", async () => {
  const { swapOptions, toggleHidden } = await import("../../src/app/routine");
  const settings = toggleHidden(toggleHidden(DEFAULT_SETTINGS, "Wall push-ups"), "Dead bug");
  for (let n = 0; n < 30; n++) assert.notEqual(buildRoutine(DEFAULT_ROUTINE, "standard", settings, addDays(DAY, n)).find((e) => e.id === "plank")!.name, "Dead bug");
  const bridge = buildRoutine(DEFAULT_ROUTINE, "standard", settings, DAY).find((e) => e.id === "bridge")!;
  assert.ok(!swapOptions(bridge, settings).some((o) => o.name === "Wall push-ups"));
  // Hiding the push-ups themselves swaps the slot for something else.
  const noPush = toggleHidden(DEFAULT_SETTINGS, "Push-ups");
  assert.notEqual(buildRoutine(DEFAULT_ROUTINE, "standard", noPush, DAY).find((e) => e.id === "pushup")!.name, "Push-ups");
  assert.ok(!toggleHidden(settings, "Dead bug").hidden!.includes("Dead bug"), "tapping again brings it back");
});

test("swaps are remembered: swapped in comes up more, swapped out less, and leads the swap list", async () => {
  const { recordSwap, swapOptions } = await import("../../src/app/routine");
  let settings = DEFAULT_SETTINGS;
  for (let i = 0; i < 3; i++) settings = recordSwap(settings, "plank", "Dead bug", "Lying leg raises");
  const count = (s: typeof settings, name: string) => Array.from({ length: 120 }, (_, n) => buildRoutine(DEFAULT_ROUTINE, "standard", s, addDays(DAY, n)).find((e) => e.id === "plank")!.name).filter((x) => x === name).length;
  assert.ok(count(settings, "Lying leg raises") > count(DEFAULT_SETTINGS, "Lying leg raises") * 1.8, `${count(settings, "Lying leg raises")} vs ${count(DEFAULT_SETTINGS, "Lying leg raises")}`);
  assert.ok(count(settings, "Dead bug") < count(DEFAULT_SETTINGS, "Dead bug"));
  const plank = buildRoutine(DEFAULT_ROUTINE, "standard", { ...DEFAULT_SETTINGS, variety: false }, DAY).find((e) => e.id === "plank")!;
  assert.equal(swapOptions(plank, settings)[0].name, "Lying leg raises");
  assert.equal(swapOptions(plank, settings).at(-1)!.name, "Dead bug");
  // Swapping in something from outside the slot adds it to that slot's rotation.
  let s2 = DEFAULT_SETTINGS;
  s2 = recordSwap(s2, "bridge~r2", "Glute bridges", "Lying leg raises");
  const bridgeNames = new Set(Array.from({ length: 40 }, (_, n) => buildRoutine(DEFAULT_ROUTINE, "standard", s2, addDays(DAY, n)).find((e) => e.id === "bridge")!.name));
  assert.ok(bridgeNames.has("Lying leg raises"), [...bridgeNames].join(", "));
});

test("the session summary adds rounds together; the finish line fits the time of day", async () => {
  const { sessionSummary, finishLine } = await import("../../src/app/routine");
  const s = sessionSummary({
    done: {
      squat: { name: "Air squats", kind: "reps", amount: 7 },
      plank: { name: "Plank", kind: "time", amount: 30 },
      "squat~r2": { name: "Air squats", kind: "reps", amount: 15 },
      "plank~r2": { name: "Plank", kind: "time", amount: 30 },
    },
    weights: { "Air squats": 8 },
  });
  assert.deepEqual(s.rows[0], { name: "Air squats", kind: "reps", sets: [7, 15], total: 22, kg: 8 });
  assert.equal(s.rows[1].total, 60);
  assert.equal(s.reps, 22);
  assert.match(finishLine(8), /rest of the day/);
  assert.match(finishLine(19), /evening/);
  assert.match(finishLine(23), /bed/);
});

test("too easy brings in harder versions of the same move", async () => {
  const { harderThan, markTooEasy, swapOptions, difficultyOf } = await import("../../src/app/routine");
  const push = buildRoutine(DEFAULT_ROUTINE, "standard", DEFAULT_SETTINGS, DAY).find((e) => e.id === "pushup")!;
  assert.equal(push.name, "Push-ups");
  // The swap list leads with push-up variations, harder ones first, and doesn't open on glute bridges.
  const opts = swapOptions(push, DEFAULT_SETTINGS).map((o) => o.name);
  assert.ok(difficultyOf(opts[0]) > difficultyOf("Push-ups"), opts.join(", "));
  assert.ok(opts.indexOf("Knee push-ups") > opts.indexOf("Archer push-ups"));
  assert.deepEqual(new Set(opts.slice(0, 7)), new Set(["Plank up-downs", "Diamond push-ups", "Decline push-ups", "Pike push-ups", "Archer push-ups", "Knee push-ups", "Wall push-ups"]));
  const up = harderThan(push, DEFAULT_SETTINGS)!;
  assert.ok(difficultyOf(up.name) > difficultyOf("Push-ups"));
  assert.equal(up.kind, "reps", up.name);
  // After 'too easy', the slot rotates through harder push-ups.
  let s = DEFAULT_SETTINGS;
  s = markTooEasy(s, "pushup", "Push-ups", up.name);
  const names = new Set(Array.from({ length: 30 }, (_, n) => buildRoutine(DEFAULT_ROUTINE, "standard", s, addDays(DAY, n)).find((e) => e.id === "pushup")!.name));
  assert.ok([...names].some((n) => difficultyOf(n) >= 4), [...names].join(", "));
  assert.ok(![...names].includes("Knee push-ups") && ![...names].includes("Wall push-ups"));
  // A higher level brings in jump squats and Bulgarian split squats; a beginner doesn't get them.
  const legs = (level: number) => new Set(Array.from({ length: 40 }, (_, n) => buildRoutine(DEFAULT_ROUTINE, "standard", { ...DEFAULT_SETTINGS, level }, addDays(DAY, n)).find((e) => e.id === "squat")!.name));
  assert.ok(!legs(0).has("Jump squats"));
  assert.ok([...legs(3)].some((n) => difficultyOf(n) >= 4), [...legs(3)].join(", "));
});
