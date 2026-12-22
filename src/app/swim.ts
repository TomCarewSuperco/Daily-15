import type { SwimSet, Intensity, SwimDetail, SwimStroke, Workout } from "./types";

/*
 * Swims: stroke, pool or open water, lengths of a pool, pace per 100 m, and calories by stroke.
 *
 * METs from the 2024 Adult Compendium of Physical Activities (Herrmann et al., J Sport Health Sci
 * 2024, PMID 38242596), water activities, as listed on pacompendium.com: front crawl 5.8 slow or
 * recreational, 8.0 at about 50 yards (46 m) a minute, 10.5 at about 75 yards (69 m) a minute and
 * 14.5 above 90 yards (82 m); breaststroke 5.3 recreational, 10.3 training; backstroke 4.8
 * recreational, 9.5 training; butterfly 13.8. The moderate figures for breaststroke and backstroke
 * are the midpoint of the two, the app's estimate. Adults 19 to 59; older adults burn somewhat less.
 */

export const STROKES: { value: SwimStroke; label: string }[] = [
  { value: "crawl", label: "Front crawl" },
  { value: "breaststroke", label: "Breaststroke" },
  { value: "backstroke", label: "Backstroke" },
  { value: "butterfly", label: "Butterfly" },
  { value: "mixed", label: "Mixed" },
];

export const POOL_LENGTHS = [20, 25, 33, 50];

const STROKE_METS: Record<SwimStroke, [light: number, moderate: number, intense: number]> = {
  crawl: [5.8, 8, 10.5],
  breaststroke: [5.3, 7.8, 10.3],
  backstroke: [4.8, 7.2, 9.5],
  butterfly: [13.8, 13.8, 13.8],
  mixed: [5.8, 8, 10.5],
};
const LEVEL: Record<Intensity, 0 | 1 | 2> = { light: 0, moderate: 1, intense: 2 };

/** Front crawl by speed, when the distance is known. Metres a minute. */
function crawlMet(mPerMin: number): number {
  return mPerMin < 35 ? 5.8 : mPerMin < 58 ? 8 : mPerMin < 82 ? 10.5 : 14.5;
}

/** METs for a swim: front crawl by speed when there's a distance, otherwise by stroke and how hard it felt. */
export function swimMet(stroke: SwimStroke | undefined, intensity: Intensity, km?: number, min?: number, intervals = false): number {
  const s = stroke ?? "mixed";
  // Speed only says how hard a continuous swim was: in intervals the time includes the rests.
  if (s === "crawl" && !intervals && km && min && km > 0 && min > 0) return crawlMet((km * 1000) / min);
  return STROKE_METS[s][LEVEL[intensity]];
}

/** Metres swum: lengths times the pool, or the open-water distance. */
export function swimMetres(d: Pick<SwimDetail, "where" | "poolM" | "lengths">, openMetres?: number): number | null {
  if (d.where === "pool") return d.poolM && d.lengths ? d.poolM * d.lengths : null;
  return openMetres && openMetres > 0 ? openMetres : null;
}

/** Pace per 100 m, as '2:05 /100 m'. */
export function formatSwimPace(minutes: number, metres: number): string {
  const per100 = (minutes * 60 * 100) / metres;
  const m = Math.floor(per100 / 60);
  const s = Math.round(per100 - m * 60);
  return s === 60 ? `${m + 1}:00 /100 m` : `${m}:${String(s).padStart(2, "0")} /100 m`;
}

export const SWIM_EFFORT: Record<Intensity, string> = {
  light: "Light: easy, steady lengths, resting at the wall whenever you like. Doesn't count towards the 150 weekly minutes.",
  moderate: "Moderate: steady swimming, a little out of breath, short rests. Counts minute for minute.",
  intense: "Intense: hard sets or a fast continuous swim, breathing heavily with little rest. Each minute counts double towards the 150.",
};

/** The history line for a swim: '1,500 m front crawl · 60 × 25 m · 2:00 /100 m'. */
export function swimSummary(w: Pick<Workout, "swim" | "distanceKm" | "durationMin">): string {
  const parts: string[] = [];
  const metres = w.distanceKm ? Math.round(w.distanceKm * 1000) : null;
  const stroke = w.swim?.stroke ? STROKES.find((s) => s.value === w.swim!.stroke)!.label.toLowerCase() : "";
  if (metres) parts.push(`${metres.toLocaleString("en-GB")} m${stroke ? ` ${stroke}` : ""}`);
  else if (stroke) parts.push(stroke);
  if (w.swim?.where === "pool" && w.swim.lengths && w.swim.poolM) parts.push(`${w.swim.lengths} × ${w.swim.poolM} m`);
  if (w.swim?.where === "open") parts.push("open water");
  if (w.swim?.sets?.length) parts.push(setsLine(w.swim.sets));
  if (metres && w.durationMin) parts.push(formatSwimPace(w.durationMin, metres));
  return parts.join(" · ");
}

/** The pool length last used, for the next swim. */
export function lastPool(workouts: Workout[]): number {
  const last = [...workouts].filter((w) => w.swim?.where === "pool" && w.swim.poolM).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return last?.swim?.poolM ?? 25;
}

export const SET_KINDS: { value: SwimSet["kind"]; label: string }[] = [
  { value: "swim", label: "Swim" },
  { value: "drill", label: "Drill" },
  { value: "kick", label: "Kick" },
  { value: "pull", label: "Pull" },
];

/** Common blocks, to add in one tap. */
export const SET_PRESETS: SwimSet[] = [
  { reps: 4, metres: 50, kind: "swim", restSec: 20 },
  { reps: 10, metres: 100, kind: "swim", restSec: 20 },
  { reps: 4, metres: 25, kind: "drill", restSec: 20 },
  { reps: 4, metres: 50, kind: "kick", restSec: 20 },
  { reps: 4, metres: 100, kind: "pull", restSec: 20 },
];

export const setsMetres = (sets: SwimSet[] = []) => sets.reduce((t, s) => t + (s.reps > 0 && s.metres > 0 ? s.reps * s.metres : 0), 0);

/** '10 × 100 m, 4 × 50 m kick, 20 s rest'. */
export function setsLine(sets: SwimSet[]): string {
  const blocks = sets.filter((s) => s.reps > 0 && s.metres > 0).map((s) => `${s.reps} × ${s.metres} m${s.kind === "swim" ? "" : ` ${s.kind}`}${s.restSec ? ` (${s.restSec} s rest)` : ""}`);
  return blocks.join(", ");
}

/** Time spent resting between reps, minutes. */
export const setsRestMin = (sets: SwimSet[] = []) => sets.reduce((t, s) => t + (s.restSec ? (s.restSec * Math.max(0, s.reps - 1)) / 60 : 0), 0);
