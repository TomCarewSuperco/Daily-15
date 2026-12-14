import { DEFAULT_ROUTINE, LIGHT_FINISH, PILATES_ROUTINE, RECOVERY_ROUTINE, stepsFor, SUBSTITUTES, YOGA_ROUTINE, BREATHWORK } from "./data";
import { fromKey, todayKey } from "./calc";
import type { Feeling, RoutineExercise, RoutineLog, RoutineMode, RoutineSettings } from "./types";

/*
 * Builds the day's Quarter: a warm-up, the main exercises for one or more
 * rounds, then a stretch. Difficulty scales the main exercises up or down,
 * and variety rotates similar movements day to day.
 */

export const DEFAULT_SETTINGS: RoutineSettings = { level: 0, rounds: 2, variety: true };
export const MIN_LEVEL = -3;
export const MAX_LEVEL = 6;
export const MAX_ROUNDS = 3;

export function settingsOf(s: { routineSettings?: RoutineSettings }): RoutineSettings {
  return { ...DEFAULT_SETTINGS, ...s.routineSettings };
}

/**
 * Settings for one day's routine. A day already finished keeps what it was done with:
 * adding a round or raising the level after finishing applies from the next day.
 */
export function settingsForDay(s: { routineSettings?: RoutineSettings; routineLogs: Record<string, RoutineLog> }, date: string, mode: RoutineMode): RoutineSettings {
  const now = settingsOf(s);
  const log = s.routineLogs[date];
  if (!log?.finished || log.mode !== mode) return now;
  if (log.settings) return { ...now, ...log.settings };
  // Finished before the settings were recorded: keep as many rounds as were done.
  const roundsDone = Math.max(1, ...log.completedIds.map((id) => Number(/~r(\d+)$/.exec(id)?.[1] ?? 1)));
  return { ...now, rounds: Math.min(now.rounds, roundsDone) };
}

const WARM_UP = "march";
const COOL_DOWN = "stretch";

const sub = (name: string): Omit<RoutineExercise, "id"> => {
  const s = SUBSTITUTES.find((x) => x.name === name);
  if (!s) throw new Error(`Unknown exercise ${name}`);
  return s;
};

/** Similar movements for each default slot. The first is the default. */
const VARIANTS: Record<string, Omit<RoutineExercise, "id">[]> = {
  squat: [DEFAULT_ROUTINE.find((e) => e.id === "squat")!, sub("Reverse lunges"), sub("Step-ups"), sub("Wall sit"), sub("Jump squats"), sub("Cossack squats"), sub("Bulgarian split squats"), sub("Jumping lunges")],
  pushup: [DEFAULT_ROUTINE.find((e) => e.id === "pushup")!, sub("Plank up-downs"), sub("Diamond push-ups"), sub("Decline push-ups"), sub("Pike push-ups"), sub("Archer push-ups")],
  bridge: [DEFAULT_ROUTINE.find((e) => e.id === "bridge")!, sub("Single-leg glute bridges"), sub("Glute bridge march"), sub("Donkey kicks"), sub("Single-leg Romanian deadlifts"), sub("Single-leg hip thrusts")],
  plank: [DEFAULT_ROUTINE.find((e) => e.id === "plank")!, sub("Dead bug"), sub("Lying leg raises"), sub("Reverse crunches"), sub("Bird dog"), sub("Hollow hold"), sub("Side plank"), sub("Bicycle crunches"), sub("Plank shoulder taps"), sub("V-ups")],
  // The warm-up is already marching with high knees, so the cardio slot rotates different moves.
  knees: [sub("Jumping jacks"), sub("Skater steps"), sub("Shadow boxing"), sub("Mountain climbers"), sub("Squat thrusts"), sub("Burpees"), sub("Tuck jumps")],
};

/*
 * What each exercise works and how hard it is, from 1 (gentle) to 5 (hard). Rotation picks
 * exercises near the person's level for that slot; swaps list the same kind of move first.
 */
type Pattern = "push" | "legs" | "glutes" | "core" | "cardio";
const MOVES: Record<string, [Pattern, number]> = {
  "Wall push-ups": ["push", 1], "Knee push-ups": ["push", 2], "Push-ups": ["push", 3], "Plank up-downs": ["push", 4], "Diamond push-ups": ["push", 4], "Decline push-ups": ["push", 4], "Pike push-ups": ["push", 4], "Archer push-ups": ["push", 5],
  "Chair sit-to-stand": ["legs", 1], "Air squats": ["legs", 2], "Step-ups": ["legs", 2], "Reverse lunges": ["legs", 2], "Wall sit": ["legs", 3], "Jump squats": ["legs", 4], "Cossack squats": ["legs", 4], "Bulgarian split squats": ["legs", 4], "Jumping lunges": ["legs", 5],
  "Donkey kicks": ["glutes", 1], "Glute bridges": ["glutes", 1], "Glute bridge march": ["glutes", 2], "Single-leg glute bridges": ["glutes", 3], "Single-leg Romanian deadlifts": ["glutes", 3], "Single-leg hip thrusts": ["glutes", 4],
  "Bird dog": ["core", 1], "Dead bug": ["core", 1], "Plank": ["core", 2], "Side plank": ["core", 2], "Reverse crunches": ["core", 2], "Bicycle crunches": ["core", 2], "Lying leg raises": ["core", 3], "Hollow hold": ["core", 3], "Plank shoulder taps": ["core", 3], "V-ups": ["core", 4],
  "Standing knee raises": ["cardio", 1], "Jumping jacks": ["cardio", 2], "Shadow boxing": ["cardio", 2], "Skater steps": ["cardio", 3], "Mountain climbers": ["cardio", 3], "Squat thrusts": ["cardio", 3], "Burpees": ["cardio", 4], "Tuck jumps": ["cardio", 5],
};
const SLOT_PATTERN: Record<string, Pattern> = { squat: "legs", pushup: "push", bridge: "glutes", plank: "core", knees: "cardio" };
export const difficultyOf = (name: string) => MOVES[name]?.[1] ?? 2;
const patternOf = (name: string, slot?: string) => MOVES[name]?.[0] ?? (slot ? SLOT_PATTERN[slot] : undefined);

/** Each slot's starting difficulty, at level 0: push-ups are a 3, the glute and core slots a 2. */
const SLOT_BASE: Record<string, number> = { squat: 2, pushup: 3, bridge: 2, plank: 2, knees: 3 };

/** The difficulty that suits someone in a slot: the slot's starting point, one more for every two levels (and slot bias). */
export function targetDifficulty(settings: RoutineSettings | undefined, slot: string): number {
  const level = settings ? levelFor(settings, slot) : 0;
  return Math.max(1, Math.min(5, (SLOT_BASE[slot] ?? 2) + Math.round(level / 2)));
}

/** A harder exercise of the same kind, for 'too easy': the gentlest step up, favouring ones swapped in before. */
export function harderThan(e: Pick<RoutineExercise, "name" | "id" | "kind">, settings?: RoutineSettings): Omit<RoutineExercise, "id"> | null {
  const slot = e.id.split("~")[0];
  const pattern = patternOf(e.name, slot);
  const d = difficultyOf(e.name);
  const pool = [...(VARIANTS[slot] ?? []), ...SUBSTITUTES].filter((x, i, all) => all.findIndex((y) => y.name === x.name) === i);
  const up = pool.filter((x) => patternOf(x.name) === pattern && difficultyOf(x.name) > d && !isHidden(settings, x.name));
  // Same difficulty step: counted reps stay counted reps (diamond push-ups over a timed plank move).
  up.sort((a, b) => difficultyOf(a.name) - difficultyOf(b.name) || Number(a.kind !== e.kind) - Number(b.kind !== e.kind) || scoreOf(settings, slot, b.name) - scoreOf(settings, slot, a.name));
  return up[0] ?? null;
}

/** 'Too easy': this slot steps up a level, so harder exercises and more reps come up there from now on. */
export function markTooEasy(settings: RoutineSettings, slotId: string, from: string, to: string | null): RoutineSettings {
  const slot = slotId.split("~")[0];
  const bias = { ...(settings.bias ?? {}) };
  if (levelFor(settings, slot) < MAX_LEVEL) bias[slot] = (bias[slot] ?? 0) + 1;
  const next = { ...settings, bias };
  return to ? recordSwap(next, slot, from, to) : next;
}

const SCORE_LIMIT = 3;

/** An exercise's swap score in a slot: positive if swapped in more than out. */
const scoreOf = (settings: RoutineSettings | undefined, slot: string, name: string) => settings?.swapScore?.[slot]?.[name] ?? 0;

/** How often an exercise comes up in rotation: more for one you swap in, less for one you swap out. */
const weightOf = (score: number) => Math.min(3, Math.max(0.25, 1 + 0.75 * score));

/**
 * Remembers a swap: the exercise swapped in comes up more often in that slot, and the one
 * swapped out less often. An exercise swapped in that isn't in the slot's rotation joins it.
 */
export function recordSwap(settings: RoutineSettings, slotId: string, from: string, to: string): RoutineSettings {
  const slot = slotId.split("~")[0];
  const scores = { ...(settings.swapScore?.[slot] ?? {}) };
  const clamp = (n: number) => Math.max(-SCORE_LIMIT, Math.min(SCORE_LIMIT, n));
  scores[to] = clamp((scores[to] ?? 0) + 1);
  if (from !== to) scores[from] = clamp((scores[from] ?? 0) - 1);
  return { ...settings, swapScore: { ...settings.swapScore, [slot]: scores } };
}

/** Hide an exercise for good, or bring it back. */
export function toggleHidden(settings: RoutineSettings, name: string): RoutineSettings {
  const hidden = new Set(settings.hidden ?? []);
  if (hidden.has(name)) hidden.delete(name);
  else hidden.add(name);
  return { ...settings, hidden: [...hidden] };
}

const isHidden = (settings: RoutineSettings | undefined, name: string) => !!settings?.hidden?.includes(name);

/** The exercises a slot rotates through, with how often each comes up. */
function rotationPool(slot: string, settings?: RoutineSettings): { ex: Omit<RoutineExercise, "id">; weight: number }[] {
  const own = VARIANTS[slot] ?? [];
  const extra = SUBSTITUTES.filter((x) => scoreOf(settings, slot, x.name) > 0 && !own.some((o) => o.name === x.name));
  // Exercises at the difficulty that suits the person or one step easier; one step harder too once
  // they've moved up a level. Plus any they've swapped in. With none, the nearest in difficulty.
  const target = targetDifficulty(settings, slot);
  const above = settings && levelFor(settings, slot) > 0 ? 1 : 0;
  const fits = (x: Omit<RoutineExercise, "id">) => difficultyOf(x.name) >= target - 1 && difficultyOf(x.name) <= target + above;
  const visible = [...own, ...extra].filter((x) => !isHidden(settings, x.name));
  let pool = visible.filter((x) => fits(x) || scoreOf(settings, slot, x.name) > 0);
  if (!pool.length && visible.length) {
    const gap = (x: Omit<RoutineExercise, "id">) => Math.abs(difficultyOf(x.name) - target);
    const best = Math.min(...visible.map(gap));
    pool = visible.filter((x) => gap(x) === best);
  }
  return pool.map((ex) => ({ ex, weight: weightOf(scoreOf(settings, slot, ex.name)) }));
}

/**
 * Other exercises for the same slot, for swapping during a session: the slot's other
 * versions first, then any of the general swaps. Never the warm-up or cool-down.
 */
export function swapOptions(e: RoutineExercise, settings?: RoutineSettings): Omit<RoutineExercise, "id">[] {
  const slot = e.id.split("~")[0];
  if (slot === WARM_UP || slot === COOL_DOWN || slot === "breathe" || /^(pil|yoga|mob)-/.test(slot)) return [];
  const own = (VARIANTS[slot] ?? []).filter((x) => x.name !== e.name);
  const rest = SUBSTITUTES.filter((x) => x.name !== e.name && !own.some((o) => o.name === x.name));
  // The same kind of move first (push-ups for push-ups), harder before easier, gentlest step up first.
  // Within that, ones you've swapped in before come first. Hidden ones are left out.
  const pattern = patternOf(e.name, slot);
  const d = difficultyOf(e.name);
  const rank = (x: Omit<RoutineExercise, "id">) => {
    const xd = difficultyOf(x.name);
    return xd >= d ? xd - d : 10 + (d - xd);
  };
  const ranked = [...own, ...rest].map((x, i) => ({ x, i: i + (x.kind === e.kind ? 0 : 1000), same: patternOf(x.name) === pattern ? 0 : 1, rank: rank(x), score: scoreOf(settings, slot, x.name) }));
  // Ones you've swapped out go last of all.
  ranked.sort((a, b) => Number(a.score < 0) - Number(b.score < 0) || a.same - b.same || Math.sign(b.score) - Math.sign(a.score) || a.rank - b.rank || b.score - a.score || a.i - b.i);
  return ranked.map((r) => r.x).filter((x) => !isHidden(settings, x.name));
}

/** Hidden exercises that would otherwise be swap options here, so they can be brought back. */
export function hiddenOptions(e: RoutineExercise, settings: RoutineSettings): string[] {
  return swapOptions(e).map((x) => x.name).filter((n) => isHidden(settings, n));
}

function dayNumber(date: string): number {
  return Math.floor(fromKey(date).getTime() / 86_400_000);
}

/** A steady number from 0 to 1 for a day and slot, so the same day always picks the same exercise. */
function dayFraction(day: number, id: string): number {
  let h = day * 2654435761;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 2246822519);
  h ^= h >>> 15;
  return ((h >>> 0) % 10_000) / 10_000;
}

/** Today's version of a slot, unless the user has swapped it themselves. */
function vary(e: RoutineExercise, date: string, settings?: RoutineSettings): RoutineExercise {
  const keep = settings?.keep;
  const original = DEFAULT_ROUTINE.find((d) => d.id === e.id);
  if (!original || e.name !== original.name || e.amount !== original.amount) return e;
  const pool = rotationPool(e.id, settings);
  // An exercise the person asked to keep stays every day.
  if (keep?.[e.id]) {
    const kept = [...(VARIANTS[e.id] ?? []), ...SUBSTITUTES, original].find((o) => o.name === keep[e.id]);
    if (kept) return { ...kept, id: e.id };
  }
  if (!VARIANTS[e.id]) {
    // A slot that doesn't rotate: if its exercise is hidden, use the favourite swap, else the first one.
    if (!isHidden(settings, e.name)) return e;
    const alt = swapOptions(e, settings)[0];
    return alt ? { ...alt, id: e.id } : e;
  }
  if (!pool.length) return e;
  const day = dayNumber(date);
  // With no swap history, a plain cycle so every exercise gets its turn.
  if (pool.every((p) => p.weight === 1)) return { ...pool[(day + e.id.length) % pool.length].ex, id: e.id };
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let r = dayFraction(day, e.id) * total;
  for (const p of pool) {
    r -= p.weight;
    if (r < 0) return { ...p.ex, id: e.id };
  }
  return { ...pool[pool.length - 1].ex, id: e.id };
}

/** Difficulty steps applied to one exercise: the overall level plus its own bias, within the limits. */
export function levelFor(settings: RoutineSettings, id: string): number {
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, settings.level + (settings.bias?.[id] ?? 0)));
}

export const scaleFactor = (level: number) => (level ? Math.max(0.55, 1 + 0.15 * level) : 1);

/** The amount the user actually does today, after difficulty. */
export function shownAmount(e: RoutineExercise, settings: RoutineSettings): number {
  return scale(e, levelFor(settings, e.id)).amount;
}

/** The stored base amount that comes out as `shown` at the exercise's current difficulty. */
export function baseForShown(shown: number, e: RoutineExercise, settings: RoutineSettings): number {
  return Math.round((shown / scaleFactor(levelFor(settings, e.id))) * 100) / 100;
}

function scale(e: RoutineExercise, level: number): RoutineExercise {
  if (!level) return e;
  const factor = scaleFactor(level);
  const amount = e.kind === "reps" ? Math.max(3, Math.round(e.amount * factor)) : Math.max(10, Math.round((e.amount * factor) / 5) * 5);
  return { ...e, amount };
}

/** The warm-up builds with the level: marching to start, then star jumps, then skaters. Light mode keeps the march. */
function warmUpFor(e: RoutineExercise, mode: RoutineMode, level: number): RoutineExercise {
  const original = DEFAULT_ROUTINE.find((d) => d.id === WARM_UP)!;
  if (mode !== "standard" || e.name !== original.name || level < 1) return e;
  const name = level >= 3 ? "Warm-up: march, star jumps and skaters" : "Warm-up: march to star jumps";
  return { ...e, name, instructions: "Three minutes to warm up, a minute on each move, building gently. Your 15 is easier, and safer, with your heart rate already up." };
}

/** Whether a slot rotates day to day, so it can be kept. */
export const rotates = (id: string) => !!VARIANTS[id.split("~")[0]];

export function buildRoutine(base: RoutineExercise[], mode: RoutineMode, settings: RoutineSettings, date = todayKey()): RoutineExercise[] {
  if (mode === "recovery") return RECOVERY_ROUTINE.map((e, i) => ({ ...e, id: `mob-${i}` }));
  if (mode === "breathe") return [];
  if (mode !== "standard" && mode !== "light") {
    // Pilates and yoga: one round, the same sequence each day. The short version halves the time and reps.
    const short = mode.endsWith("-short");
    const seq = mode.startsWith("pilates") ? PILATES_ROUTINE : YOGA_ROUTINE;
    const prefix = mode.startsWith("pilates") ? "pil" : "yoga";
    return seq.map((e, i) => ({ ...e, id: `${prefix}-${i}`, amount: short ? Math.max(e.kind === "time" ? 15 : 3, e.kind === "time" ? Math.round(e.amount / 2 / 5) * 5 : Math.round(e.amount / 2)) : e.amount }));
  }
  const warm = base.filter((e) => e.id === WARM_UP).map((e) => warmUpFor(e, mode, settings.level));
  const cool = base.filter((e) => e.id === COOL_DOWN);
  let main = base.filter((e) => e.id !== WARM_UP && e.id !== COOL_DOWN);
  // Light days rotate through gentler versions: two levels down.
  if (settings.variety) main = main.map((e) => vary(e, date, mode === "light" ? { ...settings, level: Math.min(settings.level, 0) - 2 } : settings));
  else main = main.map((e) => (isHidden(settings, e.name) && swapOptions(e, settings)[0] ? { ...swapOptions(e, settings)[0], id: e.id } : e));
  // Don't repeat a warm-up move in the main set: star jumps or skaters in the warm-up mean shadow boxing in the cardio slot.
  const warmMoves = new Set((stepsFor(warm[0]?.name ?? "") ?? []).map((st) => st.name));
  main = main.map((e) => (e.id === "knees" && warmMoves.has(e.name) && !settings.keep?.knees ? { ...sub("Shadow boxing"), id: e.id } : e));
  main = main.map((e) => scale(e, levelFor(settings, e.id)));
  let rounds = settings.rounds;
  if (mode === "light") {
    main = main.map((e) => ({ ...e, amount: Math.max(e.kind === "time" ? 10 : 3, Math.round(e.amount / 2)) }));
    rounds = 1;
  }
  const expanded: RoutineExercise[] = [];
  for (let r = 1; r <= rounds; r++) for (const e of main) expanded.push({ ...e, id: r === 1 ? e.id : `${e.id}~r${r}`, round: rounds > 1 ? r : undefined });
  const finish = mode === "light" ? [{ ...LIGHT_FINISH, id: "breathe" }] : [];
  return [...warm, ...expanded, ...cool, ...finish];
}

/** A breathwork session on its own: one pattern for its usual length. */
export function breathworkSession(name: string): RoutineExercise[] {
  const b = BREATHWORK.find((x) => x.name === name) ?? BREATHWORK[0];
  return [{ name: b.name, kind: b.kind, amount: b.amount, instructions: b.instructions, id: "breathe" }];
}

/** Rough duration: timed exercises as set, about 3 seconds a rep, 15 seconds between exercises. */
export function estimateMinutes(list: RoutineExercise[]): number {
  const secs = list.reduce((s, e) => s + (e.kind === "time" ? e.amount : e.amount * 3) + 15, 0);
  return Math.max(1, Math.round(secs / 60));
}

/** The main exercises once each, for showing what the next session looks like. */
export function mainOnce(list: RoutineExercise[]): RoutineExercise[] {
  return list.filter((e) => e.id !== WARM_UP && e.id !== COOL_DOWN && e.id !== "breathe" && (e.round ?? 1) === 1);
}

export interface Proposal {
  settings: RoutineSettings;
  headline: string;
  detail: string;
  /** Short name for this choice when there are alternatives, e.g. 'More reps'. */
  label?: string;
  /** Projected session length in minutes, when today's time is known. */
  minutes?: number;
  /** Other ways to get there; the first entry is this proposal. */
  options?: Proposal[];
}

/** The daily routine aims for about this many minutes. */
export const TARGET_MINUTES = 15;

const fmtMin = (sec: number) => `${Math.floor(sec / 60)} min${sec % 60 ? ` ${sec % 60} s` : ""}`;

/**
 * Ways to do a bit more tomorrow. With today's time, the option that lands
 * closest to 15 minutes comes first; without it, extra reps until level 3, then a round.
 */
function stepUpOptions(current: RoutineSettings, seconds?: number): Proposal[] {
  const opts: Proposal[] = [];
  if (current.level < MAX_LEVEL)
    opts.push({ settings: { ...current, level: current.level + 1 }, label: "More reps", headline: "Step it up a little", detail: "About 15% more reps and time on the main exercises.", minutes: seconds ? Math.round((seconds * 1.12) / 60) : undefined });
  if (current.rounds < MAX_ROUNDS)
    opts.push({ settings: { ...current, rounds: current.rounds + 1 }, label: "Another round", headline: "Add a round", detail: "One more time through the main exercises.", minutes: seconds ? Math.round((seconds * (1 + 0.85 / current.rounds)) / 60) : undefined });
  if (seconds) {
    // Well short of 15 minutes, another round is the natural step if it lands within about 3 minutes over;
    // otherwise whichever lands closest to 15.
    const round = opts.find((o) => o.label === "Another round");
    const wellShort = seconds <= (TARGET_MINUTES - 2) * 60;
    if (round && wellShort && round.minutes! <= TARGET_MINUTES + 3) opts.sort((a) => (a === round ? -1 : 1));
    else opts.sort((a, b) => Math.abs(a.minutes! - TARGET_MINUTES) - Math.abs(b.minutes! - TARGET_MINUTES));
  }
  else if (current.level >= 3) opts.reverse();
  return opts;
}

/**
 * What to change after a session. Never changes anything by itself: the app
 * shows the proposal and the user accepts or keeps things as they are.
 */
export function proposeAfter(feeling: Feeling, current: RoutineSettings, recentLogs: RoutineLog[], seconds?: number): Proposal | null {
  const short = seconds !== undefined && seconds > 0 && seconds < (TARGET_MINUTES - 1) * 60;
  const timeNote = seconds ? `You took ${fmtMin(seconds)}, against the ${TARGET_MINUTES} minutes a day you're aiming for. ` : "";
  const withOptions = (opts: Proposal[], headline: string, detail: string): Proposal | null =>
    opts.length ? { ...opts[0], headline, detail: `${detail} ${opts.length > 1 ? "Choose more reps or another round." : opts[0].detail}`.trim(), options: opts } : null;

  if (feeling === "easy") {
    const opts = stepUpOptions(current, seconds);
    if (!opts.length) return null;
    if (!seconds) return { ...opts[0], options: opts.length > 1 ? opts : undefined, detail: current.level >= 3 && opts[0].label === "Another round" ? "You're well past the starting level, so an extra round will challenge you more than extra reps." : opts[0].detail };
    return withOptions(opts, "Step it up a little", timeNote);
  }
  if (feeling === "hard") {
    if (current.level > MIN_LEVEL) return { settings: { ...current, level: current.level - 1 }, headline: "Ease off a little", detail: "About 15% fewer reps and less time on the main exercises. Build back up when it feels comfortable." };
    if (current.rounds > 1) return { settings: { ...current, rounds: current.rounds - 1 }, headline: "Drop a round", detail: "One fewer time through the main exercises." };
    return null;
  }
  // About right, but well under 15 minutes: there's room for a little more.
  if (short) return withOptions(stepUpOptions(current, seconds), "Room for a little more", timeNote);
  // Three 'about right' sessions in a row: suggest a small step up so progress continues.
  const lastThree = recentLogs.filter((l) => l.finished && l.mode === "standard").slice(-3);
  if (lastThree.length === 3 && lastThree.every((l) => l.feeling === "right") && current.level < MAX_LEVEL) {
    return { settings: { ...current, level: current.level + 1 }, headline: "Ready for a little more?", detail: "Three sessions felt about right. A small step up keeps you progressing." };
  }
  return null;
}

export interface SummaryRow {
  name: string;
  kind: "reps" | "time";
  /** Each set or round, in order. */
  sets: number[];
  total: number;
  kg?: number;
}

/** A session's exercises, rounds added together: 'Push-ups, 12 + 12 = 24 reps'. In the order first done. */
export function sessionSummary(log: Pick<RoutineLog, "done" | "weights"> | undefined): { rows: SummaryRow[]; reps: number } {
  const rows: SummaryRow[] = [];
  for (const d of Object.values(log?.done ?? {})) {
    let row = rows.find((r) => r.name === d.name && r.kind === d.kind);
    if (!row) rows.push((row = { name: d.name, kind: d.kind, sets: [], total: 0, ...(log?.weights?.[d.name] ? { kg: log.weights[d.name] } : {}) }));
    row.sets.push(d.amount);
    row.total += d.amount;
  }
  return { rows, reps: rows.filter((r) => r.kind === "reps").reduce((t, r) => t + r.total, 0) };
}

/** The line under the smile, for the time of day it's done. */
export function finishLine(hour: number): string {
  if (hour >= 4 && hour < 12) return "The rest of the day is yours.";
  if (hour < 17 && hour >= 12) return "The rest of the afternoon is yours.";
  if (hour < 21 && hour >= 17) return "Done for today. The evening's yours.";
  return "Done before bed. Sleep well.";
}
