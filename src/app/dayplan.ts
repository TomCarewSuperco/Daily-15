import { addDays, workoutsOn } from "./calc";
import { kindOf } from "./data";
import type { AppState, DayKind } from "./types";

/*
 * Something purposeful every day, with variety: the app suggests today's kind of day from the
 * last week, and the person can always pick another. Strength most days; Pilates or yoga after
 * strength two days running; recovery after a hard day.
 */

export interface DaySuggestion {
  kind: DayKind;
  reason: string;
}

type Past = { strength: boolean; hard: boolean; kinds: Set<DayKind> };

function pastDay(state: AppState, date: string): Past {
  const r = state.routineLogs[date];
  const kinds = new Set<DayKind>();
  let strength = false;
  let hard = false;
  if (r?.finished) {
    const k = kindOf(r.mode);
    if (k) kinds.add(k);
    for (const m of r.extras ?? []) {
      const e = kindOf(m);
      if (e) kinds.add(e);
    }
    if (k === "strength") strength = true;
    if (r.feeling === "hard") hard = true;
  }
  for (const w of workoutsOn(state, date)) {
    if (/pilates/i.test(w.category)) kinds.add("pilates");
    else if (/yoga/i.test(w.category)) kinds.add("yoga");
    else if (/weight training|circuit|home workout/i.test(w.category) && w.intensity !== "light") strength = true;
    if (w.intensity === "intense" && (w.durationMin ?? 0) >= 30) hard = true;
  }
  return { strength, hard, kinds };
}

/** Days since a kind of day was last done, within the last fortnight; Infinity if not at all. */
function daysSince(state: AppState, today: string, kind: DayKind): number {
  for (let n = 1; n <= 14; n++) if (pastDay(state, addDays(today, -n)).kinds.has(kind)) return n;
  return Infinity;
}

export function suggestDay(state: AppState, today: string): DaySuggestion {
  const y = pastDay(state, addDays(today, -1));
  const y2 = pastDay(state, addDays(today, -2));
  if (y.hard) return { kind: "recovery", reason: "Yesterday was hard work. Mobility and slow breathing help you recover for tomorrow." };
  const strengthDays = [1, 2, 3, 4, 5, 6].filter((n) => pastDay(state, addDays(today, -n)).strength).length;
  if (y.strength && (y2.strength || strengthDays >= 3)) {
    // Whichever of Pilates and yoga was done longer ago; Pilates first if neither.
    const pick: DayKind = daysSince(state, today, "yoga") > daysSince(state, today, "pilates") ? "yoga" : "pilates";
    const why = y2.strength ? "Two strength days in a row." : `${strengthDays} strength days this week already.`;
    return pick === "pilates"
      ? { kind: "pilates", reason: `${why} Pilates works your core and back without loading the same muscles again.` }
      : { kind: "yoga", reason: `${why} Yoga stretches out what the strength days tightened, and works your balance.` };
  }
  if (!y.strength && !y2.strength) return { kind: "strength", reason: "No strength for two days. Today's a good day for it." };
  return { kind: "strength", reason: "A strength day. Pilates or yoga will come round after two in a row." };
}
