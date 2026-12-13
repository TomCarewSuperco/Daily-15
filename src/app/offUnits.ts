import { dishUnitsFor, fold, HOUMOUS, householdUnitsFor } from "./cofid";
import type { FoodUnit } from "./foods";
import { pluralOf } from "./plural";

/** Everyday measures for a branded product from its listing: pack, serving, household units, then a typical portion. */
const u = (name: string, g: number, plural = pluralOf(name)): FoodUnit => ({ name, plural, g });

/**
 * One item of a multipack: '4 x 17.5 cl' is four 175 ml bottles, so a bottle is 175 ml.
 * Returns the listing with the pack set to one item, or as it was.
 */
export function onePerPack<P extends { packG?: number | null; quantity?: string | null }>(p: P): P {
  const m = p.quantity?.toLowerCase().replace(/(\d),(\d)/g, "$1.$2").match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/);
  if (!m || Number(m[1]) < 2) return p;
  const each = Math.round(Number(m[2]) * (m[3] === "kg" || m[3] === "l" ? 1000 : m[3] === "cl" ? 10 : 1));
  return { ...p, packG: each, quantity: `${m[2]} ${m[3]}` };
}

/** Soup comes by the bowl or mug, and in pots, cartons and tins: never by the glass. */
export const SOUP = /\b(soup|broth|chowder|bisque|consomm[eé]|gazpacho|borscht|minestrone|ramen|laksa|pho)\b/i;
function soupUnits(p: { packG?: number | null; quantity?: string | null; servingG?: number | null }): FoodUnit[] {
  const units: FoodUnit[] = [u("bowl", 300), u("mug", 250)];
  const pack = p.packG && p.packG >= 200 && p.packG <= 1200 ? p.packG : 0;
  if (pack) {
    const label = p.quantity && /\d\s*(g|kg|ml|cl|l)\b/i.test(p.quantity) ? p.quantity : `${pack} g`;
    // A 600 g pot is two bowls; a 400 g tin is one big one.
    if (pack >= 500) units.push(u(`half pot (${label})`, Math.round(pack / 2), `half pots (${label})`));
    units.push(u(`pot or tin (${label})`, pack, `pots or tins (${label})`));
  }
  return units;
}

/** Drinks are measured in the containers and glasses they're served in, never 'half a pack'. */
function drinkUnits(p: { packG?: number | null; quantity?: string | null; drink?: string; servingG?: number | null }): FoodUnit[] {
  const units: FoodUnit[] = [];
  const pack = p.packG && p.packG > 0 && p.packG <= 1000 ? p.packG : 0;
  if (p.drink === "beer" || p.drink === "cider") {
    if (pack) units.push(u(`bottle or can (${p.quantity ?? `${pack} ml`})`, pack, `bottles or cans (${p.quantity ?? `${pack} ml`})`));
    units.push(u("pint", 568), u("half pint", 284, "half pints"));
  } else if (p.drink === "wine") {
    units.push(u("medium glass (175 ml)", 175, "medium glasses (175 ml)"), u("large glass (250 ml)", 250, "large glasses (250 ml)"), u("small glass (125 ml)", 125, "small glasses (125 ml)"));
    if (pack) units.push(u(`bottle (${p.quantity ?? `${pack} ml`})`, pack, `bottles (${p.quantity ?? `${pack} ml`})`));
  } else if (p.drink === "spirit") {
    units.push(u("single (25 ml)", 25, "singles (25 ml)"), u("double (50 ml)", 50, "doubles (50 ml)"));
  } else {
    if (pack) units.push(u(`bottle or can (${p.quantity ?? `${pack} ml`})`, pack, `bottles or cans (${p.quantity ?? `${pack} ml`})`));
    // A glass only where the drink is poured from something bigger than a glass.
    if (!pack || pack > 330) units.push(u("glass", 250));
  }
  return units;
}

/*
 * What the product is, from the last form word in its name: 'carrot cake oat bars' is a bar,
 * whatever it's made of. A form decides the measures, so a bar is never offered by the bowl.
 * Default weights are typical single items (estimates) for when the listing gives none.
 */
type Form = { one: string; plural: string; g: number };
const FORMS: [RegExp, Form][] = [
  [/\b(bars?|flapjacks?|traybakes?)\b/g, { one: "bar", plural: "bars", g: 35 }],
  [/\b(biscuits?|cookies?|oatcakes?|crackers?|digestives?|rice cakes?|crispbreads?|breaks|thins)\b/g, { one: "biscuit", plural: "biscuits", g: 12 }],
  [/\b(crisps|popcorn|puffs|pretzels|tortilla chips|hula hoops|quavers|wotsits|skips)\b/g, { one: "bag", plural: "bags", g: 25 }],
  [/\b(bites|energy balls|protein balls)\b/g, { one: "pack", plural: "packs", g: 30 }],
  // Boxed and wrapped chocolates: one piece, not a 100 g 'serving'. Weights are typical UK pieces.
  [/\b(truffles?|pralines?|celebrations|heroes|roses|quality street|miniatures|chocolate selection|selection box)\b/g, { one: "chocolate", plural: "chocolates", g: 9 }],
  [/\b(muffins?|croissants?|pastr(y|ies)|brownies?|doughnuts?|donuts?|buns?|scones?)\b/g, { one: "piece", plural: "pieces", g: 70 }],
];
/** Named chocolates whose piece weight is known. They win over the general words, unless the name says it's a bar. */
const PIECES: [RegExp, Form][] = [
  [/\b(lindor|lindt (balls?|truffles?))\b/, { one: "truffle", plural: "truffles", g: 12.5 }],
  [/\b(ferrero rocher|rocher)\b/, { one: "chocolate", plural: "chocolates", g: 12.5 }],
  [/\braffaello\b/, { one: "chocolate", plural: "chocolates", g: 10 }],
];
export function formOf(name: string): Form | null {
  const n = name.toLowerCase();
  const piece = PIECES.find(([re]) => re.test(n));
  if (piece && !/\bbars?\b/.test(n)) return piece[1];
  let best: Form | null = null;
  let at = -1;
  for (const [re, f] of FORMS) for (const m of n.matchAll(re)) if (m.index! > at) [best, at] = [f, m.index!];
  return best;
}

export function unitsFromOff(listing: { name: string; servingG?: number | null; packG?: number | null; quantity?: string | null; liquid?: boolean; drink?: string }): FoodUnit[] {
  const p = { ...onePerPack(listing) };
  // '51.67 g' from a label's 'per quarter pot': whole grams read better.
  if (p.servingG && p.servingG >= 10) p.servingG = Math.round(p.servingG);
  if (SOUP.test(p.name) && !p.drink) return soupUnits(p);
  if (p.liquid || p.drink) return drinkUnits(p);
  const units: FoodUnit[] = [];
  // A small single pack (a snack bag, a bar) is the serving people think in: offer it first.
  const singlePack = !!p.packG && p.packG > 0 && p.packG <= 60;
  // Listings often put '100 g' (the nutrition basis) in the serving field; a serving bigger than the pack can't be right.
  const servingOk = !!p.servingG && !(p.packG && p.servingG > p.packG);
  const form = formOf(p.name);
  if (form) {
    // One item first: the pack when it is one, else the label's serving, else a typical item.
    const label = p.quantity && /\d\s*(g|kg|ml|cl|l)\b/i.test(p.quantity) ? p.quantity : `${p.packG} g`;
    if (singlePack) units.push({ name: `${form.one} (${label})`, plural: `${form.plural} (${label})`, g: p.packG! });
    else if (servingOk && p.servingG! <= 80) units.push({ name: "serving", plural: "servings", g: p.servingG! });
    else units.push({ name: form.one, plural: form.plural, g: form.g });
    if (p.packG && !singlePack && p.packG <= 500 && form.one !== "bar") units.push({ name: `pack (${label})`, plural: `packs (${label})`, g: p.packG });
    return units;
  }
  // Dips in a tub: the spoon first, then shares of the pot. A label serving like 51.67 g means little.
  if (HOUMOUS.test(fold(p.name)) || /\b(dip|tzatziki|guacamole)\b/i.test(p.name)) {
    units.push(...householdUnitsFor(p.name));
    if (p.packG && p.packG >= 100 && p.packG <= 1000) {
      const pot = p.quantity && /\d\s*(g|kg)\b/i.test(p.quantity) ? p.quantity : `${p.packG} g`;
      if (p.packG >= 150) units.push(u(`quarter pot (${pot})`, Math.round(p.packG / 4), `quarter pots (${pot})`));
      units.push(u(`half pot (${pot})`, Math.round(p.packG / 2), `half pots (${pot})`), u(`pot (${pot})`, p.packG, `pots (${pot})`));
    } else if (p.packG && p.packG < 100) units.push(u(`snack pot (${p.packG} g)`, p.packG, `snack pots (${p.packG} g)`));
    if (servingOk && !units.some((x) => Math.abs(x.g - p.servingG!) < 3)) units.push(u("label serving", Math.round(p.servingG!)));
    return units;
  }
  if (singlePack) units.push({ name: `pack (${p.quantity ?? `${p.packG} g`})`, plural: `packs (${p.quantity ?? `${p.packG} g`})`, g: p.packG! });
  if (servingOk && !(singlePack && p.servingG === p.packG)) units.push({ name: "serving", plural: "servings", g: p.servingG! });
  // The food itself, before any flavour: 'oats & honey' is oats, 'mackerel in olive oil' is mackerel.
  units.push(...householdUnitsFor(p.name.split(/\s(?:&|and|with|in)\s/i)[0]));
  // Meals and sides in a pack (a pouch, a tray) are often shared: offer half and whole.
  if (p.packG && p.packG > 0 && !singlePack) {
    if (p.packG >= 150 && !units.length) units.push({ name: "half pack", plural: "half packs", g: Math.round(p.packG / 2) });
    units.push({ name: `pack (${p.quantity ?? `${p.packG} g`})`, plural: `packs (${p.quantity ?? `${p.packG} g`})`, g: p.packG });
  }
  // Nothing on the label: fall back to a typical portion for what the food is.
  if (!units.length) units.push(...dishUnitsFor(p.name));
  return units;
}

