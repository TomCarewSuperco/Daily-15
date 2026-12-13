/*
 * Reads a UK or EU nutrition label from the text a photo gives. Labels list
 * Energy (kJ and kcal), Fat, of which saturates, Carbohydrate, of which sugars,
 * Fibre, Protein and Salt, usually per 100 g or 100 ml first, then per serving.
 * The first value on each row is taken, so per-100 figures win when both are
 * printed. Text recognition makes mistakes, so the result fills a form the
 * person checks; nothing is saved without them.
 */

export interface LabelValues {
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fibre?: number;
  satFat?: number;
  sugars?: number;
  salt?: number;
}

export interface ParsedLabel {
  basis: "100g" | "100ml" | "serving";
  values: LabelValues;
  /** Serving weight in g or ml, when the label gives one. */
  servingSize?: number;
  /** How many of the main values were found, out of eight. */
  found: number;
}

// Common misreads in numbers: O for 0, l or I for 1, S for 5, commas as decimal points.
function cleanNumber(raw: string): number | null {
  const s = raw.replace(/[Oo]/g, "0").replace(/[lI|]/g, "1").replace(/S/g, "5").replace(",", ".");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

// A number, possibly '<0.5', followed by g (or misread 9).
const NUM = String.raw`<?\s*([0-9OolI|S]+(?:[.,][0-9OolIS]+)?)`;

/** Values on a line after its label, in order, with 'trace' and '<0.1' read as small amounts. */
function numbersAfter(line: string, label: RegExp): number[] {
  const m = line.match(label);
  if (!m) return [];
  const rest = line.slice((m.index ?? 0) + m[0].length);
  const out: number[] = [];
  const re = new RegExp(`${NUM}\\s*(g)?|\\b(trace|nil)\\b`, "gi");
  for (const x of rest.matchAll(re)) {
    if (x[3]) {
      out.push(0);
      continue;
    }
    let raw = x[1];
    // 'g' read as 9: labels give one decimal place (two for salt), so 8.19 with no g is 8.1 g.
    if (!x[2] && /[.,]\d{2,}$/.test(raw) && raw.endsWith("9")) raw = raw.slice(0, -1);
    // A dropped decimal point: 001 is 0.01, 05 is 0.5.
    if (/^0\d+$/.test(raw)) raw = `0.${raw.slice(1)}`;
    const n = cleanNumber(raw);
    if (n !== null) out.push(n);
  }
  return out;
}

const ROWS: { key: keyof LabelValues; label: RegExp; max: number }[] = [
  // 'of which' rows first, so 'Fat' doesn't catch 'saturates' lines and the rest.
  { key: "satFat", label: /(?:of\s*which\s*)?saturate[ds]?|sat(?:urated)?\.?\s*fat/i, max: 100 },
  { key: "sugars", label: /(?:of\s*which\s*)?sugars?/i, max: 100 },
  { key: "fat", label: /\bfat\b/i, max: 100 },
  { key: "carbs", label: /carbohydrates?|\bcarbs?\b/i, max: 100 },
  { key: "fibre", label: /fib(?:re|er)/i, max: 100 },
  { key: "protein", label: /protein/i, max: 100 },
  { key: "salt", label: /\bsalt\b/i, max: 100 },
];

function energyKcal(lines: string[], fromMacros: number | null): number | undefined {
  const joined = lines.join("\n");
  const kcal = [...joined.matchAll(/([0-9OolI|S]{1,4}(?:[.,][0-9])?)\s*k\s*ca[l1I]/gi)].map((m) => cleanNumber(m[1])).filter((n): n is number => n !== null && n > 0 && n <= 950);
  const kj = [...joined.matchAll(/([0-9OolI|S]{2,4})\s*k\s*[jJ)]/g)].map((m) => cleanNumber(m[1])).filter((n): n is number => n !== null && n > 0 && n <= 4000).map((n) => n / 4.184);
  const candidates = [...kcal, ...kj];
  if (!candidates.length) return fromMacros !== null ? Math.round(fromMacros) : undefined;
  // With fat, carbohydrate and protein read, the figure closest to what they imply is the per-100 one;
  // otherwise the first kcal figure, which is per 100 g on UK labels.
  if (fromMacros !== null) {
    const best = candidates.reduce((a, b) => (Math.abs(b - fromMacros) < Math.abs(a - fromMacros) ? b : a));
    // Nothing close: the per-100 energy was misread, so work it out from the macros.
    return Math.round(Math.abs(best - fromMacros) <= Math.max(40, fromMacros * 0.2) ? best : fromMacros);
  }
  return Math.round(kcal[0] ?? kj[0]);
}

export function parseLabel(text: string): ParsedLabel {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const values: LabelValues = {};
  const used = new Set<number>();
  for (const row of ROWS) {
    const i = lines.findIndex((l, j) => !used.has(j) && row.label.test(l) && !(row.key === "fat" && /saturate|of\s*which/i.test(l)) && !(row.key === "carbs" && /sugar/i.test(l) && !/carbohydrate/i.test(l)));
    if (i < 0) continue;
    let nums = numbersAfter(lines[i], row.label).filter((n) => n <= row.max);
    // The value can land on the next line on its own.
    const next = lines[i + 1];
    if (!nums.length && next && !ROWS.some((r) => r.label.test(next)) && !/energy|k\s*j|kcal/i.test(next)) nums = numbersAfter(` ${next}`, /^/).filter((n) => n <= row.max);
    if (nums.length) {
      values[row.key] = nums[0];
      used.add(i);
    }
  }
  const macros = values.fat !== undefined && values.carbs !== undefined && values.protein !== undefined ? 9 * values.fat + 4 * values.carbs + 4 * values.protein + 2 * (values.fibre ?? 0) : null;
  const kcal = energyKcal(lines.filter((l) => /energy|kcal|k\s*j|\d\s*cal/i.test(l)), macros);
  if (kcal !== undefined) values.kcal = kcal;

  const header = lines.join(" ");
  const ml = /per\s*100\s*m[l1I]|100\s*m[l1I]\b/i.test(header);
  const per100 = ml || /per\s*100\s*g|100\s*g\b/i.test(header);
  const serving = header.match(/(?:per|each|1)\s*(?:serving|portion|slice|bar|biscuit|pot|bottle|can|pack|sausage|burger|piece)[^0-9]{0,20}\(?\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml)\b/i) ?? header.match(/serving\s*(?:size)?\s*[:=]?\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml)\b/i);
  const servingSize = serving ? cleanNumber(serving[1]) ?? undefined : undefined;
  const found = Object.keys(values).length;
  return { basis: per100 ? (ml ? "100ml" : "100g") : servingSize || /per\s*serving/i.test(header) ? "serving" : "100g", values, ...(servingSize ? { servingSize } : {}), found };
}

/** Sense checks: fat, carbohydrate and protein can't add up to more than 100 g in 100 g, and the energy should roughly match them. */
export function labelWarnings(p: ParsedLabel): string[] {
  const v = p.values;
  const out: string[] = [];
  if (p.basis !== "serving" && (v.fat ?? 0) + (v.carbs ?? 0) + (v.protein ?? 0) > 100) out.push("Fat, carbohydrate and protein add up to more than 100 g. Check the figures.");
  if (v.kcal && v.fat !== undefined && v.carbs !== undefined && v.protein !== undefined) {
    const est = 9 * v.fat + 4 * v.carbs + 4 * v.protein + 2 * (v.fibre ?? 0);
    if (Math.abs(est - v.kcal) > Math.max(40, v.kcal * 0.25)) out.push(`Calories don't match the fat, carbohydrate and protein (they suggest about ${Math.round(est)} kcal). Check the figures.`);
  }
  if (v.satFat !== undefined && v.fat !== undefined && v.satFat > v.fat) out.push("Saturates are higher than fat. Check the figures.");
  if (v.sugars !== undefined && v.carbs !== undefined && v.sugars > v.carbs) out.push("Sugars are higher than carbohydrate. Check the figures.");
  return out;
}
