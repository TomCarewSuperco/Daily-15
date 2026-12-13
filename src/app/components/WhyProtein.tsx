import { formatWeight } from "../units";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Profile } from "../types";
import { EXAMPLE_DAYS, MAINS, dayTotal } from "../proteinDays";

const g = (n: number) => `${Math.round(n)} g`;

/** Protein in everyday breakfasts, from the app's own food figures. */
const BREAKFASTS: [string, number][] = [
  ["Three large eggs", 25],
  ["Ready-to-drink protein shake, 330 ml", 25],
  ["Smoked salmon, 100 g pack", 23],
  ["Scoop of whey protein, 30 g", 22],
  ["Small bowl of skyr, 150 g", 16],
  ["Small bowl of 0% Greek yoghurt, 150 g", 15],
  ["Half a pot of cottage cheese, 150 g", 14],
  ["Porridge, 40 g oats with semi-skimmed milk", 12],
];

/** Why the weekly review keeps coming back to protein, with the person's own target. */
export function WhyProtein({ open, onOpenChange, profile }: { open: boolean; onOpenChange: (o: boolean) => void; profile: Profile }) {
  const losing = profile.goal === "lose-fat" || profile.goal === "lose-weight";
  const perKg = losing || profile.goal === "build-muscle" || profile.goal === "strength" ? 1.8 : 1.4;
  const base = Math.round(profile.targets.proteinG / perKg);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Why protein matters</DialogTitle>
          <DialogDescription>
            {profile.targetsCustomised
              ? `Your target is ${profile.targets.proteinG} g a day, which you set yourself.`
              : `Your target is ${profile.targets.proteinG} g a day: ${perKg} g for each kilo of a ${base} kg${(profile.weightUnit ?? "kg") === "kg" ? "" : ` (${formatWeight(base, profile.weightUnit!)})`} body.${losing ? " It's based on your target weight, not your current one, so it doesn't rise if you're heavier." : ""}`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <section>
            <h3 className="font-semibold">It keeps your muscle while you lose fat</h3>
            <p className="mt-1">
              When you eat less than you burn, your body covers the gap from muscle as well as fat. Plenty of protein, with strength work like your 15, means more of what you lose is fat. Muscle keeps you strong and burns more energy than fat at rest.
            </p>
            <p className="mt-1 text-muted-foreground">
              Reviews of the research find that muscle gains from training stop increasing at about 1.6 g of protein per kilo a day. Studies of people losing weight while training point a little higher, which is why the app uses {perKg} g.
            </p>
          </section>
          <section>
            <h3 className="font-semibold">It keeps you full</h3>
            <p className="mt-1">Protein fills you up more than the same calories of carbohydrate or fat, and your body uses more energy digesting it. A protein-rich breakfast makes the rest of the day's target easier to hit.</p>
          </section>
          <section>
            <h3 className="font-semibold">Why breakfast</h3>
            <p className="mt-1">
              Your body uses protein for muscle best in amounts of about 20 to 30 g at a time, spread through the day. Most people eat most of theirs at dinner. Breakfast is usually the gap, and the easiest meal to fix.
            </p>
          </section>
          <section>
            <h3 className="font-semibold">Protein in a breakfast</h3>
            <table className="mt-1 w-full tabular-nums">
              <tbody>
                {BREAKFASTS.map(([name, g]) => (
                  <tr key={name} className="border-t">
                    <td className="py-1 pr-2">{name}</td>
                    <td className="py-1 text-right">{g} g</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-muted-foreground">Combine two to get there: skyr with a scoop of whey, or porridge made with milk and a boiled egg on the side.</p>
          </section>
          <section>
            <h3 className="font-semibold">Protein at lunch and dinner</h3>
            <table className="mt-1 w-full tabular-nums">
              <tbody>
                {MAINS.map((m) => (
                  <tr key={m.label} className="border-t">
                    <td className="py-1 pr-2">{m.label}</td>
                    <td className="py-1 text-right">{g(m.protein)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-muted-foreground">Meat and fish give the most per portion. Beans, lentils and tofu count, but you need more of them, so pair them with eggs or dairy.</p>
          </section>
          <section>
            <h3 className="font-semibold">What a high-protein day looks like</h3>
            <p className="mt-1 text-muted-foreground">
              Three examples of about 140 to 150 g, at 1,800 to 1,950 kcal. To fit your calorie target, change the potatoes, rice, bread and oil and keep the protein foods.
            </p>
            <div className="mt-2 space-y-2">
              {EXAMPLE_DAYS.map((d) => {
                const total = dayTotal(d);
                return (
                  <details key={d.title} className="rounded-lg border px-3 py-2">
                    <summary className="flex cursor-pointer items-baseline justify-between gap-2 font-medium">
                      <span>{d.title}</span>
                      <span className="text-xs font-normal tabular-nums text-muted-foreground">{g(total.protein)} protein · {(Math.round(total.kcal / 10) * 10).toLocaleString("en-GB")} kcal</span>
                    </summary>
                    <p className="mt-1 text-muted-foreground">{d.note}</p>
                    <table className="mt-1 w-full tabular-nums">
                      <tbody>
                        {d.meals.map((m) => (
                          <tr key={m.meal} className="border-t align-top">
                            <td className="py-1 pr-2">
                              <div className="text-xs font-semibold text-muted-foreground">{m.meal}</div>
                              {m.items.map((x, i) => (i ? x.label[0].toLowerCase() + x.label.slice(1) : x.label)).join(", ")}
                            </td>
                            <td className="whitespace-nowrap py-1 text-right">{g(m.items.reduce((s, x) => s + x.protein, 0))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                );
              })}
            </div>
          </section>
          <p className="text-xs text-muted-foreground">
            General guidance, not medical or dietetic advice. If you have kidney disease or another medical condition, talk to your GP before eating more protein.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
