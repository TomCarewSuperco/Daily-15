import { formatWeightAmount, formatWeightRate, type WeightUnit } from "../units";
import { Button } from "@/components/ui/button";
import { formatDay, todayKey } from "../calc";
import { energyBalance, MIN_FULL_DAYS, MIN_WEIGH_INS, targetsFor } from "../energy";
import { useDaily15 } from "../store";
import { toast } from "../notify";
import { Card, CardHeading } from "./Section";

const fmt = (n: number) => Math.round(n).toLocaleString("en-GB");
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const num = (n: number) => (n >= 0 && n < 10 ? WORDS[n] : String(n));
const date = (d: string) => formatDay(d, { day: "numeric", month: "long" });

/**
 * Your energy balance: daily burn measured from logged food and the weight trend, beside the formula
 * estimate, and the calorie target that follows. Wording for review by a dietitian.
 */
export function EnergyCard() {
  const { state, update } = useDaily15();
  const wu: WeightUnit = state.profile?.weightUnit ?? "kg";
  const p = state.profile;
  const e = energyBalance(state);
  if (!p || !e || e.status === "not-applicable") return null;
  const losing = p.goal === "lose-fat" || p.goal === "lose-weight";
  const suggested = targetsFor(state).targets.calories;
  const gap = suggested - p.targets.calories;
  const apply = () => {
    update((s) => {
      const { targets, basis } = targetsFor(s);
      return { ...s, profile: { ...s.profile!, targets, calorieBasis: basis, targetsCustomised: false, adjustedAt: todayKey() } };
    });
    toast.success(`Daily target set to ${fmt(suggested)} kcal from your data`);
  };
  const nudge = e.partialDays >= 2 && (
    <p className="mt-3 rounded-xl bg-note/30 p-2.5 text-xs">
      {num(e.partialDays)[0].toUpperCase() + num(e.partialDays).slice(1)} {e.partialDays === 1 ? "day" : "days"} since {date(e.from)} had food logged but didn't count. Once everything's logged, tap 'That's everything' at the foot of that day in Food. Complete days make this figure more accurate.
    </p>
  );

  if (e.status === "building") {
    const settling = e.from > e.to;
    return (
      <Card>
        <CardHeading>Your energy balance</CardHeading>
        <p className="text-sm">
          Until there's enough of your own data, your target comes from a formula: about <span className="font-semibold tabular-nums">{fmt(e.formula)} kcal</span> a day to stay the same weight. For any one person a formula is often 10 to 20% out.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {settling
            ? `The app measures your own burn from your food log and weight trend. It starts counting on ${date(e.from)}, after your first three weeks, when early water changes have settled.`
            : `The app is measuring your own burn from your food log and weight trend since ${date(e.from)}. It needs ${MIN_FULL_DAYS} full food days and ${num(MIN_WEIGH_INS)} weigh-ins over two weeks.`}
        </p>
        {!settling && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Progress n={e.fullDays} of={MIN_FULL_DAYS} label="full food days" />
            <Progress n={e.weighIns} of={MIN_WEIGH_INS} label="weigh-ins" />
          </div>
        )}
        {e.readyFrom && <p className="mt-3 text-xs text-muted-foreground">Earliest it can be ready: {date(e.readyFrom)}, logging and weighing in most days.</p>}
        {nudge}
      </Card>
    );
  }

  const explain = `You averaged ${fmt(e.avgIntake!)} kcal on ${e.fullDays} full days, and your weight trend ${e.kgChange! < 0 ? `fell ${formatWeightAmount(e.kgChange!, wu)}` : e.kgChange! > 0 ? `rose ${formatWeightAmount(e.kgChange!, wu)}` : "held steady"} between ${date(e.from)} and ${date(e.to)}. ${wu === "kg" ? "A kilo of body weight is about 7,700 kcal" : "A pound of body weight is about 3,500 kcal"}, so that ${e.kgChange! < 0 ? "loss means" : e.kgChange! > 0 ? "gain means" : "means"} you burned about ${fmt(e.measured!)} kcal a day.`;

  if (e.status === "doubtful") {
    return (
      <Card>
        <CardHeading>Your energy balance</CardHeading>
        <p className="text-sm">
          Your food log and weight trend don't add up yet. Together they put your burn at about {fmt(e.measured!)} kcal a day, which is {e.measured! < e.bmr * 1.1 ? `barely above what your body uses at complete rest (about ${fmt(e.bmr)})` : "far above what's likely for your size and activity"}.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {e.measured! < e.bmr * 1.1
            ? "The usual reason is food missing from the log: drinks, snacks, cooking oil, finishing someone's plate. It happens to almost everyone. Your target stays on the formula until the figures line up."
            : "The scales may have moved for another reason, such as a change in water, salt or medication. Your target stays on the formula until the figures line up."}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">{explain}</p>
        {nudge}
      </Card>
    );
  }

  const fromData = e.share >= 0.67 ? "Mostly from your data" : e.share >= 0.34 ? "From your data and the formula" : "Mostly from the formula, for now";
  // Expected weekly change at a given intake, from the figure in use.
  const perWeek = (kcal: number) => Math.round(((kcal - e.used) * 7) / 7700 * 10) / 10;
  const pace = (kcal: number) => { const w = perWeek(kcal); return w <= -0.1 ? `lose about ${formatWeightRate(w, wu)}` : w >= 0.1 ? `gain about ${formatWeightRate(w, wu)}` : "hold steady"; };
  return (
    <Card>
      <CardHeading>Your energy balance</CardHeading>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums">{fmt(e.used)}</span>
        <span className="text-sm text-muted-foreground">kcal a day to stay the same weight</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Likely between {fmt(e.low!)} and {fmt(e.high!)}. {fromData}.</p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Figure n={e.formula} label="formula" />
        <Figure n={e.measured!} label="measured" />
        <Figure n={e.used} label="using" strong />
      </div>
      <p className="mt-3 text-sm">{explain}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        The range allows for day-to-day swings on the scales and for food that doesn't make it into the log, which tends to make the measured figure look low. It sharpens as more days are logged.
      </p>
      {p.calorieBasis === "measured" && Math.abs(gap) < 50 ? (
        <p className="mt-3 text-sm">Your target of {fmt(p.targets.calories)} kcal is based on this{losing ? `, about ${fmt(e.used - p.targets.calories)} kcal a day under it` : ""}.</p>
      ) : Math.abs(gap) >= 50 ? (
        <div className="mt-3 rounded-xl border border-note bg-note/25 p-3">
          <p className="text-sm">
            {`On this figure, your target of ${fmt(p.targets.calories)} kcal would ${pace(p.targets.calories)}. The suggested ${fmt(suggested)} would ${pace(suggested)}.`}
            {losing && gap > 0 && " Either is reasonable if it feels sustainable. The suggested one is easier to keep up and protects muscle."}
            {losing && gap < 0 && " The lower figure is what keeps progress going."}
          </p>
          {p.targetsCustomised && <p className="mt-1 text-xs text-muted-foreground">You set your targets by hand. Using this replaces them with suggested ones.</p>}
          <Button size="sm" className="mt-2" onClick={apply}>Use {fmt(suggested)} kcal</Button>
        </div>
      ) : (
        <p className="mt-3 text-sm">Your target of {fmt(p.targets.calories)} kcal already fits this.</p>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">Resting burn (BMR) by formula: about {fmt(e.bmr)} kcal. Measuring it needs a lab test, so the app doesn't try.</p>
      {nudge}
    </Card>
  );
}

function Progress({ n, of, label }: { n: number; of: number; label: string }) {
  return (
    <div className="rounded-xl bg-muted p-2.5">
      <div className="text-xl font-semibold tabular-nums">
        {Math.min(n, of)} <span className="text-sm font-normal text-muted-foreground">of {of}</span>
      </div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-background">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (n / of) * 100)}%` }} />
      </div>
    </div>
  );
}

function Figure({ n, label, strong }: { n: number; label: string; strong?: boolean }) {
  return (
    <div className={`rounded-xl p-2 ${strong ? "bg-primary/10" : "bg-muted"}`}>
      <div className={`tabular-nums ${strong ? "font-semibold" : ""}`}>{fmt(n)}</div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
