/*
 * Short labels for the portion buttons. The food's name is already the title, so a unit that repeats
 * it ('pain au chocolat' on Pain au chocolat) reads as 'regular' beside a size ('mini'), or 'each' on
 * its own. A size of the food itself ('mini muffin' on Muffin, 'large egg' on Egg) shows just the size.
 * The full unit name is still used in the amount line ('1 mini muffin (25 g)').
 */
const SIZE = /^(mini|small|medium|large|extra large|jumbo|king-size|big|regular|half|quarter|whole|thin|thick)$/;
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const singular = (w: string) => (w.length > 3 ? w.replace(/ies$/, "y").replace(/([^s])s$/, "$1") : w);
const words = (s: string) => norm(s).split(/[^a-z0-9]+/).filter(Boolean).map(singular);

export function unitChipLabels(foodName: string, unitNames: string[]): string[] {
  const food = new Set(words(foodName));
  const own = (n: string) => words(n).length > 0 && words(n).every((w) => food.has(w));
  const key = (n: string) => words(n).join(" ");
  const sizeOf = (n: string) => {
    // 'mini muffin' on a muffin: the size, when the rest of the unit is the food itself.
    const parts = n.split(" ");
    for (let i = 1; i < parts.length; i++) {
      const size = parts.slice(0, i).join(" ");
      if (SIZE.test(norm(size)) && own(parts.slice(i).join(" "))) return size;
    }
    return null;
  };
  return unitNames.map((n) => {
    const size = sizeOf(n);
    if (size) return size;
    if (own(n)) {
      const sizes = unitNames.filter((m) => m !== n && (sizeOf(m) || key(m).endsWith(` ${key(n)}`))).map((m) => norm(sizeOf(m) ?? m.split(" ")[0]));
      // Beside only a half, the full one is the whole thing.
      if (sizes.length && sizes.every((x) => x === "half")) return "whole";
      return sizes.length ? "regular" : "each";
    }
    return n;
  });
}
