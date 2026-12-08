import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Profile } from "../types";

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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Why protein matters</DialogTitle>
          <DialogDescription>
            {profile.targetsCustomised
              ? `Your target is ${profile.targets.proteinG} g a day, which you set yourself.`
              : `Your target is ${profile.targets.proteinG} g a day: ${perKg} g for each kilo of a ${base} kg body.${losing ? " It's based on your target weight, not your current one, so it doesn't rise if you're heavier." : ""}`}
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
          <p className="text-xs text-muted-foreground">
            General guidance, not medical or dietetic advice. If you have kidney disease or another medical condition, talk to your GP before eating more protein.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
