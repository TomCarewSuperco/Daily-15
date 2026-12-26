import { useEffect, useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { foodsOn, formatDay, latestWeight } from "../calc";
import { toast } from "../notify";
import { OCCASIONS, occasionEntries, occasionOn, occasionTotals, sizeFactor, standardCounts, type Counts, type OccasionId } from "../occasions";
import { useDaily15 } from "../store";
import { Card, CardHeading, Estimate } from "./Section";

const fmt = (n: number) => Math.round(n).toLocaleString("en-GB");

/** The card on Nutrition for a day with a set menu: Christmas Day, Boxing Day. */
export function OccasionCard({ date, id }: { date: string; id: OccasionId }) {
  const { state } = useDaily15();
  const [open, setOpen] = useState(false);
  const logged = occasionOn(state, date) === id;
  const kcal = foodsOn(state, date).filter((f) => f.occasion === id).reduce((t, f) => t + f.kcal, 0);
  const o = OCCASIONS[id];
  return (
    <Card>
      <CardHeading>{o.title}</CardHeading>
      <p className="mb-3 text-sm text-muted-foreground" data-testid="occasion-card">
        {logged ? `Logged from the ${o.title} menu: about ${fmt(kcal)} kcal.` : o.blurb}
      </p>
      <Button variant="outline" className="w-full" onClick={() => setOpen(true)}>{logged ? "Change what you had" : `Log ${o.title}`}</Button>
      <OccasionSheet open={open} onOpenChange={setOpen} date={date} id={id} />
    </Card>
  );
}

export function OccasionSheet({ open, onOpenChange, date, id }: { open: boolean; onOpenChange: (o: boolean) => void; date: string; id: OccasionId }) {
  const { state, update } = useDaily15();
  const o = OCCASIONS[id];
  const [counts, setCounts] = useState<Counts>({});
  useEffect(() => { if (open) setCounts({}); }, [open]);
  const size = sizeFactor(state, latestWeight(state));
  const t = occasionTotals(id, counts, size);
  const groups = useMemo(() => [...new Set(o.items.map((i) => i.group))], [o]);
  const day = foodsOn(state, date);
  const rough = day.filter((f) => f.rough);
  const before = day.filter((f) => f.occasion === id);
  const replaced = [...rough, ...before];
  const replacedKcal = replaced.reduce((s, f) => s + f.kcal, 0);
  const keptKcal = day.filter((f) => !f.rough && f.occasion !== id).reduce((s, f) => s + f.kcal, 0);
  const std = occasionTotals(id, standardCounts(id), size);

  const save = (c: Counts) => {
    const entries = occasionEntries(id, c, date, size);
    if (!entries.length) return;
    const drop = new Set(replaced.map((f) => f.id));
    const removed = replaced;
    update((s) => ({ ...s, foods: [...s.foods.filter((f) => !drop.has(f.id)), ...entries] }));
    const ids = new Set(entries.map((e) => e.id));
    const total = entries.reduce((s, e) => s + e.kcal, 0);
    toast.undo(`${o.title}: about ${fmt(total)} kcal logged for ${formatDay(date, { weekday: "long" })}`, () =>
      update((s) => ({ ...s, foods: [...s.foods.filter((f) => !ids.has(f.id)), ...removed] })),
    );
    onOpenChange(false);
  };
  const setN = (k: string, n: number) => setCounts((c) => ({ ...c, [k]: Math.max(0, Math.min(20, n)) }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{o.title}</DialogTitle>
          <DialogDescription>{o.blurb}</DialogDescription>
        </DialogHeader>
        <Button variant="outline" className="h-auto w-full whitespace-normal py-2.5" onClick={() => save(standardCounts(id))}>
          Log a standard {o.title}: about {fmt(std.kcal)} kcal{std.units ? `, ${std.units} units` : ""}
        </Button>
        <p className="-mt-1 text-[11px] text-muted-foreground">
          {o.items.filter((i) => i.standard).map((i) => `${i.standard > 1 ? `${i.standard} ` : ""}${i.name.toLowerCase().replace(/,.*$/, "")}`).join(", ")}.
        </p>
        {groups.map((g) => (
          <section key={g} aria-label={g}>
            <h3 className="mb-1 mt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g}</h3>
            <ul className="divide-y rounded-xl border">
              {o.items.filter((i) => i.group === g).map((i) => {
                const n = counts[i.id] ?? 0;
                return (
                  <li key={i.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block">{i.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{i.portion} · {fmt(i.kcal * (i.units ? 1 : size))} kcal</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {n > 0 && <button className="h-8 w-8 rounded-full border" aria-label={`Less ${i.name}`} onClick={() => setN(i.id, n - 1)}><Minus className="mx-auto h-3.5 w-3.5" /></button>}
                      {n > 0 && <span className="w-5 text-center tabular-nums">{n}</span>}
                      <button className={`h-8 w-8 rounded-full border ${n ? "" : "bg-card"}`} aria-label={`More ${i.name}`} onClick={() => setN(i.id, n + 1)}><Plus className="mx-auto h-3.5 w-3.5" /></button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="text-[11px] text-muted-foreground">
          Estimates from typical UK home recipes; a plate can be a quarter either way.{size !== 1 ? ` Food helpings are ${size < 1 ? "a little smaller" : "a little larger"} than average for your size; drinks aren't scaled.` : ""}
          {replaced.length ? ` Replaces what's already logged from ${rough.length ? "your rough estimate" : "this menu"} for the day (${fmt(replacedKcal)} kcal).` : ""}
          {keptKcal ? ` Adds to the ${fmt(keptKcal)} kcal you've logged yourself for the day; delete any of those it repeats.` : ""}
        </p>
        <div className="sticky bottom-0 -mx-1 bg-background px-1 pb-1 pt-2">
          <Button className="w-full" disabled={!t.kcal} onClick={() => save(counts)}>
            {t.kcal ? `Add about ${fmt(t.kcal)} kcal${t.units ? ` · ${t.units} units` : ""}` : "Tick what you had"}<Estimate />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
