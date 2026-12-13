/** Body measurements are stored in centimetres and shown in the unit the person picked. */
export type LengthUnit = "cm" | "in";

export const CM_PER_INCH = 2.54;

/** A stored length in the chosen unit: centimetres to 0.1, inches to 0.25. */
export function fromCm(cm: number, unit: LengthUnit): number {
  return unit === "cm" ? Math.round(cm * 10) / 10 : Math.round((cm / CM_PER_INCH) * 4) / 4;
}

/** An entered length back to centimetres, to 0.1. */
export function toCm(value: number, unit: LengthUnit): number {
  return unit === "cm" ? Math.round(value * 10) / 10 : Math.round(value * CM_PER_INCH * 10) / 10;
}

/** 'in' on cards; 'inch' or 'inches' in sentences, where '1 in in 4 weeks' would misread. */
export function formatLength(cm: number, unit: LengthUnit, prose = false): string {
  const v = fromCm(cm, unit);
  if (unit === "cm") return `${v} cm`;
  return prose ? `${v} ${v === 1 ? "inch" : "inches"}` : `${v} in`;
}

/** A change, with its sign: '−2.5 cm', '+1 in'. */
export function formatLengthChange(cm: number, unit: LengthUnit): string {
  const v = fromCm(Math.abs(cm), unit);
  return `${cm > 0 ? "+" : cm < 0 ? "−" : ""}${v} ${unit}`;
}

/*
 * Body weight is stored in kilograms and shown in the unit the person picked:
 * kilograms, stones and pounds, or pounds. Lifting loads stay in kilograms,
 * the unit of UK gym plates and dumbbells.
 */
export type WeightUnit = "kg" | "st" | "lb";

export const LB_PER_KG = 2.20462;

/** Stored kilograms: to 0.1 when typed in kilograms, to 0.01 otherwise so pounds survive the round trip. */
export function toKg(value: number, unit: WeightUnit): number {
  return unit === "kg" ? Math.round(value * 10) / 10 : Math.round((value / LB_PER_KG) * 100) / 100;
}

/** Kilograms as a number in kg or pounds (stones use pounds), to 0.1. */
export function fromKg(kg: number, unit: WeightUnit): number {
  return Math.round((unit === "kg" ? kg : kg * LB_PER_KG) * 10) / 10;
}

/** Stones and pounds to 0.1, as UK scales show it: 14 st 5.1 lb. */
export function stonesAndPounds(kg: number): [st: number, lb: number] {
  const total = Math.round(kg * LB_PER_KG * 10) / 10;
  const st = Math.floor(total / 14);
  return [st, Math.round((total - st * 14) * 10) / 10];
}

/** A body weight: '91.2 kg', '201.1 lb', '14 st 5.1 lb'. */
export function formatWeight(kg: number, unit: WeightUnit): string {
  if (unit === "kg") return `${(Math.round(kg * 10) / 10).toFixed(1)} kg`;
  if (unit === "lb") return `${fromKg(kg, "lb").toFixed(1)} lb`;
  const [st, lb] = stonesAndPounds(kg);
  return lb ? `${st} st ${lb} lb` : `${st} st`;
}

/**
 * An amount of weight gained or lost, without a sign: '1.2 kg', '2.6 lb', '1 st 3 lb'.
 * Stones only from a stone upwards; smaller changes read better in pounds.
 */
export function formatWeightAmount(kg: number, unit: WeightUnit, dp = 1): string {
  const a = Math.abs(kg);
  if (unit === "kg") return `${a.toFixed(dp)} kg`;
  const lb = a * LB_PER_KG;
  if (unit === "st" && lb >= 14 - 0.05) {
    const [st, rest] = stonesAndPounds(a);
    return rest ? `${st} st ${rest} lb` : `${st} st`;
  }
  return `${lb.toFixed(dp)} lb`;
}

/** A change with its sign: '−1.2 kg', '+2.6 lb'. */
export function formatWeightChange(kg: number, unit: WeightUnit): string {
  const shown = unit === "kg" ? Math.round(Math.abs(kg) * 10) : Math.round(Math.abs(kg) * LB_PER_KG * 10);
  return `${shown === 0 ? "" : kg > 0 ? "+" : "−"}${formatWeightAmount(kg, unit)}`;
}

/** A weekly pace: '0.5 kg a week', '1.1 lb a week'. */
export function formatWeightRate(kgPerWeek: number, unit: WeightUnit): string {
  const a = Math.abs(kgPerWeek);
  return unit === "kg" ? `${a.toFixed(1)} kg a week` : `${(a * LB_PER_KG).toFixed(1)} lb a week`;
}

export const WEIGHT_UNIT_LABELS: Record<WeightUnit, string> = { kg: "Kilograms", st: "Stones and pounds", lb: "Pounds" };

/** An estimate, rounded so it doesn't look precise: '7.5 kg', '17 lb', '12 st 8 lb'. */
export function formatWeightRough(kg: number, unit: WeightUnit): string {
  const a = Math.abs(kg);
  if (unit === "kg") return `${Math.round(a * 2) / 2} kg`;
  const lb = Math.round(a * LB_PER_KG);
  if (unit === "lb" || lb < 14) return `${lb} lb`;
  return lb % 14 ? `${Math.floor(lb / 14)} st ${lb % 14} lb` : `${lb / 14} st`;
}
