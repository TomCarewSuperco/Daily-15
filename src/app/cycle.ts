import type { Intensity, RideDetail, RideKind, Workout } from "./types";

/*
 * Rides: the kind of ride, distance and climbing, average power from a power meter or smart
 * trainer, and calories from the best of those available.
 *
 * - With average power: the work done in kilojoules, divided by 4.184 and by a gross efficiency of
 *   22% (most riders are 20 to 25%). That is about 1.09 kcal for each kJ the meter shows, close to
 *   the riders' rule of thumb of one for one.
 * - Outdoors with a distance: METs by average speed from the Compendium of Physical Activities
 *   (4.0 under 16 km/h, 6.8 to 19 km/h, 8.0 to 22.5, 10.0 to 25.7, 12.0 to 30.6, 15.8 above), which
 *   are for flat roads. Climbing is added as the work of lifting rider and bike (12 kg) up the
 *   height climbed, at the same efficiency. Descents are taken as freewheeling.
 * - Otherwise METs by how hard it felt. Mountain biking 8.5 general and 14.0 uphill vigorous, spin
 *   class 9.0 and indoor cycling 8.8 are Compendium (2024) figures; the light and e-bike figures are
 *   the app's estimates, as the Compendium has no e-bike entry.
 */

export const RIDE_KINDS: { value: RideKind; label: string; indoor: boolean }[] = [
  { value: "road", label: "Road", indoor: false },
  { value: "commute", label: "Commute", indoor: false },
  { value: "mtb", label: "Mountain bike", indoor: false },
  { value: "ebike", label: "E-bike", indoor: false },
  { value: "indoor", label: "Indoor bike", indoor: true },
  { value: "spin", label: "Spin class", indoor: true },
];

const BIKE_KG = 12;
const EFFICIENCY = 0.22;
const KJ_PER_KCAL = 4.184;

const KIND_METS: Record<RideKind, [light: number, moderate: number, intense: number]> = {
  road: [4, 6.8, 10],
  commute: [4, 6.8, 8],
  mtb: [6.8, 8.5, 14],
  ebike: [3.5, 4.5, 6],
  indoor: [4.8, 6.8, 8.8],
  spin: [7, 9, 10.5],
};
const LEVEL: Record<Intensity, 0 | 1 | 2> = { light: 0, moderate: 1, intense: 2 };

export const isIndoorRide = (kind?: RideKind) => !!kind && RIDE_KINDS.find((k) => k.value === kind)!.indoor;

/** Flat-road METs by average speed. */
export function speedMet(kmh: number): number {
  return kmh < 16 ? 4 : kmh < 19.3 ? 6.8 : kmh < 22.5 ? 8 : kmh < 25.7 ? 10 : kmh < 30.6 ? 12 : 15.8;
}

/** Calories to lift rider and bike up the height climbed. */
export function climbKcal(weightKg: number, climbM: number): number {
  return ((weightKg + BIKE_KG) * 9.81 * climbM) / 1000 / EFFICIENCY / KJ_PER_KCAL;
}

/** Calories from a power meter: average watts over the ride. */
export function powerKcal(watts: number, minutes: number): number {
  return (watts * minutes * 60) / 1000 / EFFICIENCY / KJ_PER_KCAL;
}

/** Calories for a ride, from power, else speed and climbing, else how hard it felt. */
export function rideKcal(w: Pick<Workout, "durationMin" | "distanceKm" | "intensity" | "ride">, weightKg: number): number | null {
  const min = w.durationMin;
  if (!min || min <= 0) return null;
  const kind = w.ride?.kind ?? "road";
  if (w.ride?.watts && w.ride.watts > 0) return Math.round(powerKcal(w.ride.watts, min) / 10) * 10;
  if (!weightKg) return null;
  const hours = min / 60;
  if ((kind === "road" || kind === "commute") && w.distanceKm && w.distanceKm > 0) {
    const flat = speedMet(w.distanceKm / hours) * weightKg * hours;
    return Math.round((flat + climbKcal(weightKg, w.ride?.climbM ?? 0)) / 10) * 10;
  }
  return Math.round((KIND_METS[kind][LEVEL[w.intensity]] * weightKg * hours) / 10) * 10;
}

/** How hilly: metres climbed a kilometre. */
export function hilliness(km: number, climbM: number): string {
  const perKm = climbM / km;
  return perKm < 5 ? "flat" : perKm < 10 ? "rolling" : perKm < 15 ? "hilly" : "mountainous";
}

export const RIDE_EFFORT: Record<Intensity, string> = {
  light: "Light: an easy spin, chatting freely. Pootling about or a gentle commute. Doesn't count towards the 150 weekly minutes.",
  moderate: "Moderate: steady, talking in short sentences. A typical commute or club pace. Counts minute for minute.",
  intense: "Intense: hard climbs, intervals or a fast group ride, a few words at a time. Each minute counts double towards the 150.",
};

/** The history line for a ride: '42 km road · 25.2 km/h · 450 m climbed · 180 W'. */
export function rideSummary(w: Pick<Workout, "ride" | "distanceKm" | "durationMin">): string {
  const parts: string[] = [];
  const kind = w.ride?.kind ? RIDE_KINDS.find((k) => k.value === w.ride!.kind)!.label.toLowerCase() : "";
  if (w.distanceKm) parts.push(`${w.distanceKm} km${kind ? ` ${kind}` : ""}`);
  else if (kind) parts.push(kind);
  if (w.distanceKm && w.durationMin) parts.push(`${(w.distanceKm / (w.durationMin / 60)).toFixed(1)} km/h`);
  if (w.ride?.climbM) parts.push(`${w.ride.climbM.toLocaleString("en-GB")} m climbed`);
  if (w.ride?.watts) parts.push(`${w.ride.watts} W`);
  return parts.join(" · ");
}
