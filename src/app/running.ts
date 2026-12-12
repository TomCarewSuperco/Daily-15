import type { Intensity, Workout } from "./types";

/*
 * Runs and walks: where (outdoors or treadmill), the kind of run, and an energy estimate from pace,
 * incline and body weight. Energy uses the ACSM metabolic equations, which hold for steady walking
 * (about 3 to 6 km/h) and running (over about 8 km/h); between those, and for run-and-walk sessions,
 * they're blended. Estimates, shown as such. Wording for review by a personal trainer.
 */

export type RunStyle = "steady" | "run-walk" | "intervals" | "race";

export const RUN_STYLES: { value: RunStyle; label: string; intensity: Intensity }[] = [
  // The NHS counts running as vigorous and brisk walking as moderate. Run and walk mixes the two.
  { value: "steady", label: "Steady run", intensity: "intense" },
  { value: "run-walk", label: "Run and walk", intensity: "moderate" },
  { value: "intervals", label: "Intervals", intensity: "intense" },
  { value: "race", label: "Race or parkrun", intensity: "intense" },
];

/** The talk test, the simplest guide to how hard a session was. */
export const TALK_TEST: Record<Intensity, string> = {
  light: "Light: you could sing. Gentle walking or an easy stretch. Good for you, but it doesn't count towards the 150 weekly minutes.",
  moderate: "Moderate: you can talk but not sing. Brisk walking, or a run-walk where the running is comfortable. Counts minute for minute.",
  intense: "Intense: only a few words before you need a breath. Running, or hard intervals. Each minute counts double towards the 150.",
};

export const isRunOrWalk = (category: string) => category === "Running" || category === "Walking";

const vo2Walk = (mPerMin: number, grade: number) => 0.1 * mPerMin + 1.8 * mPerMin * grade + 3.5;
const vo2Run = (mPerMin: number, grade: number) => 0.2 * mPerMin + 0.9 * mPerMin * grade + 3.5;
/** METs when there's no distance: by kind of session. */
const METS: Record<RunStyle | "walk", number> = { steady: 9.8, "run-walk": 6.5, intervals: 10, race: 11, walk: 3.8 };

/**
 * Calories for a run or walk, gross (including what the body burns at rest), as a watch would show.
 * Incline is the treadmill's; climb is metres of ascent outdoors, spread over the distance.
 */
export function estimateRunKcal(w: Pick<Workout, "category" | "durationMin" | "distanceKm" | "inclinePct" | "climbM" | "runStyle">, weightKg: number): number | null {
  if (!isRunOrWalk(w.category) || !w.durationMin || w.durationMin <= 0 || !weightKg) return null;
  const walking = w.category === "Walking";
  const style: RunStyle = w.runStyle ?? "steady";
  let vo2: number;
  if (w.distanceKm && w.distanceKm > 0) {
    const m = w.distanceKm * 1000;
    const speed = m / w.durationMin;
    const grade = Math.max(0, Math.min(0.25, w.inclinePct != null ? w.inclinePct / 100 : w.climbM ? w.climbM / m : 0));
    if (walking) vo2 = speed > 134 ? vo2Run(speed, grade) : vo2Walk(speed, grade);
    else if (style === "run-walk") vo2 = (vo2Walk(speed, grade) + vo2Run(speed, grade)) / 2;
    else if (speed >= 134) vo2 = vo2Run(speed, grade);
    else {
      // Slow jogging, between walking and running speeds: blend by how close to running pace it is.
      const k = Math.max(0, (speed - 100) / 34);
      vo2 = (1 - k) * vo2Walk(speed, grade) + k * vo2Run(speed, grade);
    }
  } else {
    const met = METS[walking ? "walk" : style] + (w.inclinePct ? w.inclinePct * 0.4 : 0);
    vo2 = met * 3.5;
  }
  // About 5 kcal per litre of oxygen.
  return Math.round(((vo2 * weightKg * w.durationMin) / 1000) * 5 / 10) * 10;
}
