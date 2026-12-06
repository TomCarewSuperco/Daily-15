/*
 * Small plates and sharing dishes as UK restaurants serve them, per plate.
 * The app's estimates from typical restaurant recipes and portions, with
 * restaurant amounts of butter, oil and cheese. Not measured: a plate can be
 * a quarter either way, so totals are shown with that range.
 */

export interface Plate {
  name: string;
  /** Typical plate weight, grams. */
  g: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  satFat: number;
  sugars: number;
  salt: number;
}

type Row = [name: string, g: number, kcal: number, protein: number, carbs: number, fat: number, fibre: number, satFat: number, sugars: number, salt: number];

const ROWS: Row[] = [
  // Bread and nibbles
  ["Bread and butter, sharing", 120, 400, 9, 46, 19, 3, 11, 3, 1.2],
  ["Sourdough with whipped butter or lard", 130, 525, 10, 50, 31, 3, 12, 2, 1.4],
  ["Focaccia, sharing", 120, 380, 9, 52, 15, 2.5, 2, 2, 1.5],
  ["Olives, bowl", 80, 120, 1, 1, 12, 2.5, 1.8, 0, 2.3],
  // Small plates
  ["Pâté with toast and pickles", 180, 480, 16, 30, 33, 2, 11, 4, 2.2],
  ["Charcuterie board, sharing", 200, 650, 38, 20, 47, 1, 17, 2, 5],
  ["Cheese board, sharing", 220, 800, 35, 40, 55, 2, 33, 8, 3],
  ["Fish fritters with aioli", 190, 650, 22, 40, 45, 2, 6, 2, 2],
  ["Croquetas, plate of four", 160, 420, 12, 34, 26, 1.5, 8, 2, 1.6],
  ["Salt and pepper squid", 180, 450, 22, 30, 27, 1, 3, 1, 2],
  ["Salad with cheese and nuts", 200, 400, 15, 12, 33, 5, 9, 6, 1.2],
  ["Warm dressed vegetables with cheese and nuts", 220, 425, 13, 14, 35, 6, 11, 7, 1.3],
  ["Burrata with tomatoes", 220, 480, 20, 8, 41, 2, 22, 6, 1],
  ["Halloumi fries with dip", 180, 550, 27, 25, 38, 1, 20, 4, 3.5],
  ["Patatas bravas, small plate", 250, 450, 6, 50, 25, 5, 3, 5, 1.6],
  ["Padron peppers, small plate", 120, 140, 2, 5, 12, 3, 1.7, 3, 1.2],
  ["Chorizo in cider or wine", 150, 450, 22, 6, 37, 0.5, 14, 4, 3],
  ["Meatballs in tomato sauce, small plate", 220, 420, 24, 14, 29, 2, 11, 8, 2],
  ["Garlic prawns, small plate", 150, 330, 22, 3, 26, 0.5, 4, 1, 1.6],
  ["Spanish tortilla, small plate", 150, 280, 10, 18, 18, 1.5, 3.5, 2, 0.9],
  ["Chicken wings, sharing", 300, 720, 60, 10, 50, 0.5, 14, 6, 4],
  ["Nachos, sharing", 350, 1050, 35, 90, 62, 10, 28, 8, 4],
  ["Sharing bowl of chips", 250, 600, 8, 75, 28, 6, 3, 1, 1.2],
  ["Pasta, small plate", 250, 450, 15, 55, 18, 3, 8, 4, 1.5],
  // Mains
  ["Confit duck leg with potato and cabbage", 520, 1150, 55, 55, 78, 6, 30, 10, 3],
  ["Pork belly with sides", 450, 1050, 45, 40, 78, 5, 27, 8, 3],
  ["Fish main with sides", 400, 600, 40, 40, 30, 5, 9, 5, 2],
  ["Risotto, main", 400, 650, 16, 80, 28, 3, 15, 3, 2.5],
  // Puddings
  ["Doughnut with dip or filling", 110, 390, 5, 50, 19, 1.5, 8, 25, 0.5],
  ["Cookie, restaurant or bakery", 70, 320, 4, 40, 16, 1.5, 9, 24, 0.4],
  ["Tart slice with cream", 150, 520, 6, 55, 31, 1.5, 17, 30, 0.4],
  ["Sticky toffee pudding, restaurant", 200, 650, 6, 95, 28, 2, 16, 70, 0.9],
  ["Brownie with ice cream", 170, 560, 7, 66, 30, 2.5, 16, 50, 0.3],
];

export const PLATES: Plate[] = ROWS.map(([name, g, kcal, protein, carbs, fat, fibre, satFat, sugars, salt]) => ({ name, g, kcal, protein, carbs, fat, fibre, satFat, sugars, salt }));

/** How far a restaurant plate can be from the estimate, either way. */
export const PLATE_SPREAD = 0.25;

/** How much of the table's food one person ate, against an even split. */
export const SHARES = [
  { id: "less", label: "Less than my share", factor: 0.75 },
  { id: "even", label: "About even", factor: 1 },
  { id: "more", label: "More than my share", factor: 1.25 },
] as const;
export type ShareId = (typeof SHARES)[number]["id"];

export interface TableDish { name: string; count: number; n: { kcal: number; protein: number; carbs: number; fat: number; fibre: number; satFat?: number; sugars?: number; salt?: number } }

/** One person's part of a shared table: an even split, scaled by how much they ate, with the range either way. */
export function shareOf(dishes: TableDish[], people: number, share: ShareId) {
  const f = SHARES.find((s) => s.id === share)!.factor / Math.max(1, people);
  const sum = (k: keyof TableDish["n"]) => dishes.reduce((t, d) => t + (d.n[k] ?? 0) * d.count, 0);
  const tableKcal = sum("kcal");
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const kcal = Math.round(tableKcal * f);
  return {
    tableKcal: Math.round(tableKcal),
    kcal,
    low: Math.round((kcal * (1 - PLATE_SPREAD)) / 10) * 10,
    high: Math.round((kcal * (1 + PLATE_SPREAD)) / 10) * 10,
    n: { kcal, protein: r1(sum("protein") * f), carbs: r1(sum("carbs") * f), fat: r1(sum("fat") * f), fibre: r1(sum("fibre") * f), satFat: r1(sum("satFat") * f), sugars: r1(sum("sugars") * f), salt: Math.round(sum("salt") * f * 100) / 100 },
  };
}
