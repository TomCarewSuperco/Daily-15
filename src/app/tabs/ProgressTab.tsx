import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Flame, Footprints, Plus, Ruler, Scale, Trash2, Trophy } from "lucide-react";
import { toast } from "../notify";
import { Bar as RBar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  addDays,
  bestStreak,
  currentStreak,
  foodLoggingStreak,
  formatDay,
  lastNDays,
  latestWeight,
  startWeight,
  todayKey,
  totalActiveDays,
  trendWeight,
  smoothedWeight,
  weightProjection,
  PLAN_RATE,
  uid,
  weeklyReport,
  isActiveDay,
  type WeeklyReport,
  type GoalState,
  WEEKLY_AIM,
  weightSeries,
  activeMinutesOn,
} from "../calc";
import { Choice, Field, NumField } from "../components/Field";
import { StepsDialog, WeightDialog } from "../components/QuickLog";
import { WorkoutForm, type WorkoutSeed } from "../components/WorkoutForm";
import { WhyProtein } from "../components/WhyProtein";
import { MeasureDiagram, WaistReminder, type MeasureKey } from "../components/MeasureDiagram";
import { ACTIVITY_KINDS, activityWeek, STRENGTH_DAYS, weeklyActivity } from "../activity";
import { formatLength, formatLengthChange, formatWeight, formatWeightAmount, formatWeightChange, formatWeightRate, formatWeightRough, fromCm, fromKg, LB_PER_KG, stonesAndPounds, toCm, type LengthUnit, type WeightUnit } from "../units";
import { Card, CardHeading, Empty, Stat } from "../components/Section";
import type { Intent } from "../nav";
import { useDaily15 } from "../store";
import { evidence, evidenceHeadline } from "../evidence";
import { PremiumGate } from "../premium/Paywall";
import { activeCommitments, addCommitment, finishedCommitments, MAX_COMMITMENTS } from "../commitments";
import type { MeasurementEntry } from "../types";
import { programmeStart, weeklyReview, type ReviewPoint } from "../review";
import { bodyFat } from "../bodyfat";
import { FitChart } from "../components/FitChart";
import { lifeStageOf, pregnancyReview } from "../pregnancy";
import { PreviewBadge } from "../components/PregnancyCard";
import { EnergyCard } from "../components/EnergyCard";
import { explainWeek, waterDays } from "../weightWhy";
import { targetsFor } from "../energy";

const AXIS = { fontSize: 11, fill: "hsl(var(--muted-foreground))" };
const WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const words = (n: number) => (n >= 0 && n < 10 ? WORDS[n] : String(n));
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const tooltipStyle = { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 };

/** Chart tooltip: the weigh-in and trend for a day, and the projection only where there's no weigh-in. */
function WeightTip({ active, payload, unit = "kg" }: { unit?: WeightUnit; active?: boolean; payload?: { payload: { t: number; kg?: number; trend?: number; proj?: number; water?: string } }[] }) {
  const d = active && payload?.[0]?.payload;
  if (!d) return null;
  const rows: [string, number][] = [];
  if (d.kg !== undefined) rows.push(["Weigh-in", d.kg]);
  if (d.trend !== undefined) rows.push(["Trend", d.trend]);
  if (d.kg === undefined && d.proj !== undefined) rows.push(["Projection", d.proj]);
  return (
    <div style={tooltipStyle} className="px-3 py-2">
      <div className="mb-1">{new Date(d.t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: new Date(d.t).getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}</div>
      {rows.map(([name, v]) => (
        <div key={name} className="tabular-nums">{name}: {unit === "st" ? formatWeight(v / LB_PER_KG, "st") : `${v.toFixed(1)} ${unit}`}</div>
      ))}
      {d.water && <div className="mt-1 max-w-[12rem] text-xs text-muted-foreground">Counted mostly as water, after {d.water}.</div>}
    </div>
  );
}

/** Where the trend is heading and when it reaches the target, in words under the chart. */
function ProjectionNote({ projection: pr, target, unit }: { projection: NonNullable<ReturnType<typeof weightProjection>>; target: number; unit: WeightUnit }) {
  // Early, mid or late in the month: the date is an estimate, and this keeps it from shifting with each weigh-in.
  const when = pr.date
    ? (() => {
        const d = Number(pr.date.slice(8, 10));
        const part = d <= 10 ? "early" : d <= 20 ? "mid" : "late";
        return `${part} ${new Date(`${pr.date}T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: pr.date.slice(0, 4) === todayKey().slice(0, 4) ? undefined : "numeric" })}`;
      })()
    : "";
  const goal = formatWeight(target, unit);
  const pace = pr.rate === null ? "" : `${pr.rate < 0 ? "losing" : "gaining"} ${formatWeightRate(pr.rate, unit)}`;
  // Under four weeks of weigh-ins, name the start date rather than claim four weeks.
  const short = pr.since !== undefined && pr.since > addDays(todayKey(), -25);
  const over = short ? `since ${new Date(`${pr.since}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "over the last four weeks";
  const basis = short ? `At your pace since ${new Date(`${pr.since}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "At your last four weeks' pace";
  let text: string;
  let note = "";
  if (pr.basis === "trend") {
    text = pr.weeks === null
      ? `${basis} (${pace}), ${goal} is more than two years away.`
      : `${basis} (${pace}), you'd reach ${goal} in ${when}, in about ${words(pr.weeks)} weeks.${Math.abs(pr.rate!) > 1 ? " That's faster than usually lasts, so expect it to slow." : ""}`;
    note = short
      ? "The date updates with every weigh-in. Early weeks include water as well as fat, so expect it to move a little later."
      : `The date comes from your last four weeks and sets aside the odd day well off the line. Loss usually slows near the end, so the final ${unit === "kg" ? "kilos" : "pounds"} may take longer than the line shows.`;
  } else {
    const why = pr.rate === null
      ? "There aren't enough weigh-ins yet to measure your pace: it takes four over two weeks."
      : Math.abs(pr.rate) < 0.1
        ? `${cap(over)} your weight is about level overall, so the trend doesn't give a date yet.`
        : `Your trend has been ${pace} ${over}, away from your target, so it doesn't give a date.`;
    text = `${why} At ${formatWeightRate(PLAN_RATE, unit)}, ${goal} is about ${words(pr.weeks ?? 0)} weeks away, in ${when}. The dotted line shows that pace.`;
  }
  return (
    <>
      <p className="mt-3 text-sm">{text}</p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </>
  );
}

export function ProgressTab({ intent, clearIntent }: { intent: Intent; clearIntent: () => void }) {
  const { state, update } = useDaily15();
  const p = state.profile!;
  const wu: WeightUnit = p.weightUnit ?? "kg";
  // The chart plots kilograms, or pounds for stones and pounds (axis marked in stones).
  const conv = (kg: number | undefined) => (kg === undefined ? undefined : wu === "kg" ? kg : Math.round(kg * LB_PER_KG * 10) / 10);
  const compact = (kg: number) => (wu === "st" ? `${stonesAndPounds(kg)[0]}st ${stonesAndPounds(kg)[1]}` : fromKg(kg, wu).toFixed(1));
  const compactAmount = (kg: number) => (wu === "kg" ? Math.abs(kg).toFixed(1) : formatWeightAmount(kg, wu).replace(" st ", "st ").replace(/ (lb|st)$/, wu === "st" ? "$1" : ""));
  const stage = lifeStageOf(p);
  const [range, setRange] = useState<30 | 90 | 0>(90);
  const [weightOpen, setWeightOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [stepsDate, setStepsDate] = useState<string | undefined>();
  const openSteps = (date?: string) => { setStepsDate(date); setStepsOpen(true); };
  const [activitySeed, setActivitySeed] = useState<WorkoutSeed | null>(null);
  // Weeks back from this one for the activity card: 0 is the last seven days.
  const [actBack, setActBack] = useState(0);
  const [measureOpen, setMeasureOpen] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (intent === "weekly-report") setTimeout(() => reportRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    if (intent === "measure") setMeasureOpen(true);
    if (intent) clearIntent();
  }, [intent, clearIntent]);

  const today = todayKey();
  const start = startWeight(state) ?? p.startWeightKg;
  const current = latestWeight(state) ?? start;
  const change = Math.round((current - start) * 10) / 10;
  const remaining = Math.round((current - p.targetWeightKg) * 10) / 10;
  // The smoothed trend: one heavy morning barely moves it.
  // Weigh-ins after drink, salt or a big day: the trend counts a heavy one mostly as water.
  const wet = useMemo(() => waterDays(state), [state.weights, state.foods]); // eslint-disable-line react-hooks/exhaustive-deps
  const trendNow = smoothedWeight(state.weights, today, wet);
  const trend7 = smoothedWeight(state.weights, addDays(today, -7), wet);
  const trend30 = smoothedWeight(state.weights, addDays(today, -30), wet);
  const why = useMemo(() => (stage ? null : explainWeek(state, today, wu)), [state, today, stage, wu]); // eslint-disable-line react-hooks/exhaustive-deps
  const weekly = trendNow !== null && trend7 !== null ? trendNow - trend7 : null;
  const monthly = trendNow !== null && trend30 !== null ? trendNow - trend30 : null;

  const series = useMemo(() => {
    const all = weightSeries(state.weights, wet);
    if (!range) return all;
    const from = addDays(today, -range);
    return all.filter((d) => d.date >= from);
  }, [state.weights, wet, range, today]);
  // Where the trend is heading, drawn to the target or 26 weeks ahead, whichever is sooner.
  const projection = useMemo(() => (stage ? null : weightProjection(state.weights, today, p.targetWeightKg, wet)), [state.weights, wet, today, p.targetWeightKg, stage]);
  const tOf = (d: string) => new Date(`${d}T12:00:00`).getTime();
  const chartData = useMemo(() => {
    const past = series.map((d) => ({ ...d, t: tOf(d.date) }));
    if (!projection || !past.length) return past;
    const pace = projection.basis === "trend" ? Math.abs(projection.rate!) : PLAN_RATE;
    const dir = Math.sign(p.targetWeightKg - projection.fromKg);
    // To the target on the date given in words, or 26 weeks along the line if it's further.
    const reaches = projection.date && projection.weeks! <= 26;
    const end = reaches ? projection.date! : addDays(today, 26 * 7);
    const endKg = reaches ? p.targetWeightKg : Math.round((projection.fromKg + dir * pace * 26) * 10) / 10;
    // The line starts at today's trend. If there's a weigh-in today, it joins that point so the
    // tooltip shows the actual reading rather than a separate projection point.
    const start = Math.round(projection.fromKg * 10) / 10;
    const last = past[past.length - 1];
    const head = last.date === today ? [...past.slice(0, -1), { ...last, proj: start }] : [...past, { t: tOf(today), proj: start }];
    return [...head, { t: tOf(end), proj: endKg }];
  }, [series, projection, today, p.targetWeightKg]);
  const shownData = chartData.map((d) => ({ ...d, kg: conv((d as { kg?: number }).kg), trend: conv((d as { trend?: number }).trend), proj: conv((d as { proj?: number }).proj) }));
  // Date labels at the first weigh-in, today and the end of the projection.
  // Today's label is dropped when it would crowd the first one.
  const xTicks = projection && chartData.length > 2
    ? (() => {
        const first = chartData[0].t, last = chartData[chartData.length - 1].t, now = tOf(today);
        return (now - first) / (last - first) < 0.18 ? [first, last] : [first, now, last];
      })()
    : undefined;
  const pad = wu === "kg" ? 1 : 2;
  const yMin = Math.floor(Math.min(...(stage ? [] : [conv(p.targetWeightKg)!]), ...series.map((s) => conv(s.kg)!)) - pad);
  const yMax = Math.ceil(Math.max(...series.map((s) => conv(s.kg)!), ...(stage ? [] : [conv(p.targetWeightKg)!])) + pad);
  // Stones: ticks every half stone, labelled 14 and 14½.
  // Pounds: every 5 lb, or 10 lb over a wide range.
  const lbStep = yMax - yMin > 40 ? 10 : 5;
  const stTicks = wu === "st"
    ? Array.from({ length: Math.floor(yMax / 7) - Math.ceil(yMin / 7) + 1 }, (_, i) => (Math.ceil(yMin / 7) + i) * 7)
    : wu === "lb" ? Array.from({ length: Math.floor(yMax / lbStep) - Math.ceil(yMin / lbStep) + 1 }, (_, i) => (Math.ceil(yMin / lbStep) + i) * lbStep) : undefined;

  const week = lastNDays(7);
  const stepsData = week.map((d) => ({ date: d, label: formatDay(d, { weekday: "short" }), steps: state.activity[d]?.steps ?? 0 }));
  const weekSteps = stepsData.reduce((s, d) => s + d.steps, 0);
  const loggedDays = stepsData.filter((d) => d.steps > 0).length;
  // Days with no steps recorded. Today isn't missing yet; it's still going.
  const missingSteps = stepsData.filter((d) => d.steps === 0 && d.date !== todayKey());
  const weekDistance = week.reduce((s, d) => s + (state.activity[d]?.distanceKm ?? 0), 0);
  const weekActive = week.reduce((s, d) => s + activeMinutesOn(state, d), 0);
  const actEnd = addDays(todayKey(), -7 * actBack);
  const actWeek = activityWeek(state, actEnd);
  const actData = actWeek.map((d) => ({ ...d, label: formatDay(d.date, { weekday: "short" }) }));
  const actTotal = actWeek.reduce((t, d) => t + d.total, 0);
  const goal = weeklyActivity(state, actEnd);
  const prevGoal = weeklyActivity(state, addDays(actEnd, -7));
  // Stop at the first week with anything logged, or a year back.
  const firstLogged = [...state.workouts.map((w) => w.date), ...Object.keys(state.activity)].sort()[0];
  const canGoBack = actBack < 52 && !!firstLogged && addDays(actEnd, -7) >= firstLogged;
  const actRange = `${formatDay(addDays(actEnd, -6), { day: "numeric", month: "short" })} to ${formatDay(actEnd, { day: "numeric", month: "short" })}`;
  const actDiff = goal.counted - prevGoal.counted;
  const stepGoalDays = stepsData.filter((d) => d.steps >= p.targets.steps).length;

  const report = useMemo(() => weeklyReport(state, addDays(todayKey(), -1)), [state]);
  const review = useMemo(() => (stage ? null : weeklyReview(state)), [state, stage]);
  const pReview = useMemo(() => (stage ? pregnancyReview(state) : null), [state, stage]);
  const applyAdjustment = () => {
    if (!review?.adjustment) return;
    const change = review.adjustment.change;
    update((s) => ({ ...s, profile: { ...s.profile!, targetsCustomised: true, adjustedAt: todayKey(), targets: { ...s.profile!.targets, ...change } } }));
    toast.success(`Daily target updated to ${change.calories?.toLocaleString("en-GB")} kcal`);
  };
  const fmtChange = (v: number | null) => (v === null ? "—" : formatWeightChange(v, wu));

  const measurements = [...state.measurements].sort((a, b) => a.date.localeCompare(b.date));
  const lastM = measurements[measurements.length - 1];
  const lengthUnit: LengthUnit = state.profile?.lengthUnit ?? "cm";
  // Waist-to-height ratio from the latest waist. Not shown in pregnancy or for under-18s, where it doesn't apply.
  const latestWaist = [...measurements].reverse().find((x) => x.waistCm)?.waistCm;
  const waistReadings = measurements.filter((m) => m.waistCm);
  // Deleting a waist reading (one taken in the wrong place) keeps the rest of that day's measurements.
  const [removing, setRemoving] = useState<string | null>(null);
  const removingEntry = waistReadings.find((m) => (m.id ?? m.date) === removing) ?? null;
  const deleteWaist = (entry: (typeof measurements)[number]) => {
    update((s) => ({
      ...s,
      measurements: s.measurements
        .map((m) => (m === entry || (entry.id ? m.id === entry.id : m.date === entry.date && m.waistCm === entry.waistCm) ? { ...m, waistCm: undefined } : m))
        .filter((m) => m.waistCm || m.chestCm || m.hipsCm || m.armCm || m.thighCm),
    }));
    setRemoving(null);
    toast.success(`Deleted the ${formatDay(entry.date, { day: "numeric", month: "short" })} waist reading`);
  };
  const waistSpanDays = waistReadings.length > 1 ? Math.round((new Date(`${waistReadings[waistReadings.length - 1].date}T12:00:00`).getTime() - new Date(`${waistReadings[0].date}T12:00:00`).getTime()) / 86400000) : 0;
  const fatWeight = trendWeight(state.weights, todayKey()) ?? latestWeight(state);
  const fat = latestWaist && fatWeight && state.profile && !lifeStageOf(state.profile) ? bodyFat(state.profile, latestWaist, fatWeight) : null;
  // Set the target weight from the estimate; calorie and protein targets follow unless set by hand.
  const applyEstimateTarget = (kg: number) => {
    update((s) => {
      const next = { ...s.profile!, targetWeightKg: kg };
      if (!next.targetsCustomised) {
        const t = targetsFor(s, next);
        Object.assign(next, { targets: t.targets, calorieBasis: t.basis });
      }
      return { ...s, profile: next };
    });
    toast.success(`Target weight set to ${formatWeightRough(kg, wu)}. It updates here as your measurements change; set it in Profile any time.`);
  };
  const halfHeight = Math.round((state.profile?.heightCm ?? 0) / 2);
  const whtr = latestWaist && state.profile && state.profile.heightCm > 0 && state.profile.age >= 18 && !lifeStageOf(state.profile) ? Math.round((latestWaist / state.profile.heightCm) * 100) / 100 : null;
  // BMI from the weight trend, for adults outside pregnancy. NICE NG246 (2025) bands.
  const bmi = fatWeight && state.profile && state.profile.heightCm > 0 && state.profile.age >= 18 && !lifeStageOf(state.profile) ? Math.round((fatWeight / (state.profile.heightCm / 100) ** 2) * 10) / 10 : null;
  const bmiBand = bmi === null ? "" : bmi < 18.5 ? "underweight" : bmi < 25 ? "healthy weight" : bmi < 30 ? "overweight" : "obesity";

  return (
    <div className="space-y-4">
      <header className="pt-2">
        <h1 className="text-4xl">Progress</h1>
      </header>

      {!stage && <SinceStart />}

      {/* Weight */}
      <Card>
        <CardHeading action={<Button size="sm" variant="outline" className="h-8" onClick={() => setWeightOpen(true)}><Scale className="mr-1 h-3.5 w-3.5" />Weigh in</Button>}>Weight</CardHeading>
        {stage ? (
          <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
            <div><div className="text-[11px] text-muted-foreground">Start</div><div className="font-semibold">{formatWeight(start, wu)}</div></div>
            <div><div className="text-[11px] text-muted-foreground">Current</div><div className="font-semibold">{formatWeight(current, wu)}</div></div>
            <div><div className="text-[11px] text-muted-foreground">Change</div><div className="font-semibold">{formatWeightChange(change, wu)}</div></div>
          </div>
        ) : (
        <>
        <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
          <div><div className="text-[11px] text-muted-foreground">Start</div><div className="font-semibold">{compact(start)}</div></div>
          <div><div className="text-[11px] text-muted-foreground">Current</div><div className="font-semibold">{compact(current)}</div></div>
          <div><div className="text-[11px] text-muted-foreground">{change <= 0 ? "Lost" : "Gained"}</div><div className="font-semibold">{compactAmount(change)}</div></div>
          <div><div className="text-[11px] text-muted-foreground">To target</div><div className="font-semibold">{compactAmount(remaining)}</div></div>
        </div>
        <p className="mt-1 text-center text-[11px] text-muted-foreground">{wu === "kg" ? "kg" : wu === "lb" ? "lb" : "stones and pounds"} · target {formatWeight(p.targetWeightKg, wu)}</p>
        </>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-y-1">
          <div className="flex flex-wrap gap-x-2.5 gap-y-1 whitespace-nowrap text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-muted-foreground/50" />Weigh-ins</span>
            <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-3 bg-foreground" />Trend</span>
            {series.some((d) => d.water) && <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full border-[1.5px] border-[hsl(var(--signal))]" />Water</span>}
            {projection && <span className="flex items-center gap-1"><span className="inline-block w-3 border-t-2 border-dashed border-foreground/60" />Projection</span>}
          </div>
          <div className="flex gap-1 text-xs">
            {([30, 90, 0] as const).map((r) => (
              <button key={r} className={`rounded-md px-2 py-0.5 ${range === r ? "bg-foreground text-background" : "text-muted-foreground"}`} onClick={() => setRange(r)}>
                {r ? `${r}d` : "All"}
              </button>
            ))}
          </div>
        </div>
        {series.length >= 2 ? (
          <div className="mt-2 h-48">
            <FitChart>
              <ComposedChart data={shownData} margin={{ top: 8, right: projection ? 22 : 8, left: -24, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} ticks={xTicks} interval={0} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} tickFormatter={(t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} />
                <YAxis domain={[yMin, yMax]} tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} ticks={stTicks} tickFormatter={wu === "st" ? (v: number) => `${Math.floor(v / 14)}${v % 14 ? "½" : ""}` : undefined} />
                {!stage && <ReferenceLine y={conv(p.targetWeightKg)} stroke="hsl(var(--signal))" strokeDasharray="2 4" strokeWidth={1.5} label={{ value: "Target", position: "insideTopRight", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />}
                <Tooltip content={<WeightTip unit={wu} />} />
                <Line dataKey="kg" stroke="none" isAnimationActive={false} dot={(d: { cx?: number; cy?: number; index?: number; value?: number | null; payload?: { water?: string } }) =>
                  d.value == null || !Number.isFinite(d.cy) ? <g key={d.index} /> : (
                    <circle key={d.index} cx={d.cx} cy={d.cy} r={4} fill="hsl(var(--card))" stroke={d.payload?.water ? "hsl(var(--signal))" : "hsl(var(--muted-foreground))"} strokeWidth={d.payload?.water ? 2 : 1.5} strokeDasharray={d.payload?.water ? "2 1.5" : undefined} />
                  )} activeDot={{ r: 5 }} />
                <Line dataKey="trend" type="monotone" stroke="hsl(var(--electric))" strokeWidth={3.5} dot={false} />
                {projection && <Line dataKey="proj" stroke="hsl(var(--electric))" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="5 5" dot={false} connectNulls isAnimationActive={false} />}
              </ComposedChart>
            </FitChart>
          </div>
        ) : (
          <Empty>Two or more weigh-ins will draw your trend line.</Empty>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-muted p-2.5"><div className="text-[11px] text-muted-foreground">Weekly trend</div><div className="font-semibold tabular-nums">{fmtChange(weekly)}</div></div>
          <div className="rounded-xl bg-muted p-2.5"><div className="text-[11px] text-muted-foreground">Monthly trend</div><div className="font-semibold tabular-nums">{fmtChange(monthly)}</div></div>
        </div>
        {why && (
          <div className="mt-3 rounded-xl bg-[hsl(var(--note))] p-3 text-sm" data-testid="week-why">
            <p className="font-medium">{why.headline}</p>
            {why.lines.map((l) => <p key={l} className="mt-1 text-xs">{l}</p>)}
          </div>
        )}
        {projection && <ProjectionNote projection={projection} target={p.targetWeightKg} unit={wu} />}
        <p className="mt-3 text-xs text-muted-foreground">
          {stage
            ? "Weight gain in pregnancy and changes while breastfeeding vary a lot. Your midwife will advise on what's right for you."
            : `Daily weight moves by ${wu === "kg" ? "a kilo" : "two pounds"} or more with water, salt and food. Judge progress on the trend line over two to four weeks.`}
        </p>
        {state.weights.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-xs text-muted-foreground">All weigh-ins ({state.weights.length})</summary>
            <ul className="mt-2 max-h-48 divide-y overflow-y-auto">
              {[...state.weights].sort((a, b) => b.date.localeCompare(a.date)).map((w) => (
                <li key={w.id} className="flex items-center justify-between py-1.5">
                  <span>{formatDay(w.date)}</span>
                  <span className="flex items-center gap-2 tabular-nums">
                    {formatWeight(w.kg, wu)}
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => update((s) => ({ ...s, weights: s.weights.filter((x) => x.id !== w.id) }))} aria-label="Delete weigh-in"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>

      {!stage && <EnergyCard />}

      {/* All activity: the daily 15, strength, cardio and walking together. */}
      <Card>
        <CardHeading action={<Button size="sm" variant="outline" className="h-8" onClick={() => setActivitySeed({})}><Plus className="mr-1 h-3.5 w-3.5" />Log</Button>}>{actBack === 0 ? "Activity this week" : actBack === 1 ? "Activity last week" : "Activity"}</CardHeading>
        <div className="-mt-1 mb-2 flex items-center justify-between">
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Previous week" disabled={!canGoBack} onClick={() => setActBack((b) => b + 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground tabular-nums">{actRange}</span>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Next week" disabled={actBack === 0} onClick={() => setActBack((b) => Math.max(0, b - 1))}><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-semibold tabular-nums">{goal.counted}</span>
          <span className="text-sm text-muted-foreground">of {goal.target} activity minutes</span>
        </div>
        <p className="mt-1 text-sm">
          {goal.counted >= goal.target ? "Weekly activity goal met. " : actBack === 0 ? `${goal.target - goal.counted} minutes to go. ` : `${goal.target - goal.counted} minutes short. `}
          {goal.strengthDays > STRENGTH_DAYS ? `Strength on ${words(goal.strengthDays)} days, over the ${words(STRENGTH_DAYS)}-day goal.` : `Strength on ${words(goal.strengthDays)} of ${words(STRENGTH_DAYS)} days${goal.strengthDays >= STRENGTH_DAYS ? ": done." : "."}`}
        </p>
        <p className="mt-1 text-sm text-muted-foreground" data-testid="activity-compare">
          {prevGoal.counted === 0 && goal.counted === 0
            ? "Nothing logged this week or the week before."
            : `${actDiff === 0 ? "Same as" : `${Math.abs(actDiff)} minutes ${actDiff > 0 ? "more than" : "fewer than"}`} the week before (${prevGoal.counted}).`}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {goal.vigorous} vigorous minutes count double, plus {goal.moderate} moderate.{goal.light ? ` ${goal.light} light minutes help too, but don't count towards the goal.` : ""} Your 15 counts as vigorous and as strength; light and recovery modes count as moderate.
        </p>
        <div className="mt-3 h-44" aria-hidden>
          <FitChart>
            <BarChart
              data={actData}
              margin={{ top: 8, right: 4, left: -16, bottom: 0 }}
              onClick={(e: { activeTooltipIndex?: number | string | null } | null) => {
                const d = actData[Number(e?.activeTooltipIndex)];
                if (d) setActivitySeed({ date: d.date });
              }}
            >
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: "hsl(var(--muted))" }} contentStyle={tooltipStyle} formatter={(v: number, name: string) => [`${v} min`, ACTIVITY_KINDS.find((k) => k.key === name)?.label ?? name]} />
              {ACTIVITY_KINDS.map((k, i) => (
                <RBar key={k.key} dataKey={k.key} stackId="a" fill={k.colour} stroke="hsl(var(--card))" strokeWidth={2} maxBarSize={28} radius={i === ACTIVITY_KINDS.length - 1 ? [4, 4, 0, 0] : 0} />
              ))}
            </BarChart>
          </FitChart>
        </div>
        {/* Legend and the numbers behind the chart, so colour isn't the only way to read it. */}
        <table className="mt-3 w-full text-sm tabular-nums">
          <tbody>
            {ACTIVITY_KINDS.map((k) => (
              <tr key={k.key} className="border-b last:border-0">
                <td className="py-1.5"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: k.colour }} />{k.label}</td>
                <td className="py-1.5 text-right">{actWeek.reduce((t, d) => t + d[k.key], 0)} min</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">Tap a day to log activity on it. Minutes as done, before vigorous ones count double. Walking is your logged walks plus everyday steps, estimated as about 5 minutes per 1,000 steps over 5,000 unless your watch gives active minutes. The goal follows the UK guidelines: 150 minutes a week, or 75 vigorous, plus strength on two days.</p>
      </Card>

      {/* Steps */}
      <Card>
        <CardHeading action={<Button size="sm" variant="outline" className="h-8" onClick={() => openSteps()}><Footprints className="mr-1 h-3.5 w-3.5" />Update</Button>}>Steps this week</CardHeading>
        <div className="h-40">
          <FitChart>
            <BarChart data={stepsData} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
              <ReferenceLine y={p.targets.steps} stroke="hsl(var(--signal))" strokeDasharray="2 4" strokeWidth={1.5} />
              <Tooltip cursor={{ fill: "hsl(var(--muted))" }} contentStyle={tooltipStyle} formatter={(v: number) => [v.toLocaleString("en-GB"), "Steps"]} />
              <RBar dataKey="steps" radius={[4, 4, 0, 0]} maxBarSize={28} onClick={(d: { date?: string; payload?: { date: string } }) => openSteps(d.payload?.date ?? d.date)} className="cursor-pointer">
                {stepsData.map((d) => <Cell key={d.date} fill={d.steps >= p.targets.steps ? "hsl(var(--electric))" : "hsl(var(--primary) / 0.45)"} />)}
              </RBar>
            </BarChart>
          </FitChart>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm tabular-nums">
          <div className="rounded-xl bg-muted p-2.5"><div className="text-[11px] text-muted-foreground">Weekly total</div><div className="font-semibold">{weekSteps.toLocaleString("en-GB")}</div></div>
          <div className="rounded-xl bg-muted p-2.5"><div className="text-[11px] text-muted-foreground">{loggedDays < 7 && loggedDays > 0 ? `Daily average, ${words(loggedDays)} ${loggedDays === 1 ? "day" : "days"} recorded` : "Daily average"}</div><div className="font-semibold">{loggedDays ? Math.round(weekSteps / loggedDays).toLocaleString("en-GB") : "—"}</div></div>
          <div className="rounded-xl bg-muted p-2.5"><div className="text-[11px] text-muted-foreground">Distance</div><div className="font-semibold">{weekDistance.toFixed(1)} km</div></div>
          <div className="rounded-xl bg-muted p-2.5"><div className="text-[11px] text-muted-foreground">Active minutes</div><div className="font-semibold">{weekActive}</div></div>
        </div>
        {missingSteps.length > 0 && (
          <div className="mt-2 rounded-lg bg-[hsl(var(--note))] p-2.5 text-xs">
            <p>
              No steps recorded for {missingSteps.length === 1 ? "one day" : `${words(missingSteps.length)} days`}, so the average and total cover only the days you did. Add them from your phone's Health app or step counter:
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {missingSteps.map((d) => (
                <button key={d.date} className="rounded-full border bg-card px-2.5 py-0.5 font-medium" onClick={() => openSteps(d.date)}>
                  {formatDay(d.date, { weekday: "short", day: "numeric" })}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Step target hit on {stepGoalDays} of seven days. Dashed line marks your {p.targets.steps.toLocaleString("en-GB")} target. Most of the health benefit comes by about 7,000 steps a day, with a little more up to 10,000. Steps also burn the most calories day to day, separately from your workouts.</p>
        <button className="mt-2 text-left text-sm underline underline-offset-2" onClick={() => setActivitySeed({ category: "Swimming" })}>
          Swim, ride, class or sport? Log it here. It counts towards active minutes, not steps.
        </button>
      </Card>

      {/* Does the 15 help? The user's own evidence. */}
      <EvidenceCard />

      {/* Consistency */}
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Current streak" value={<span className="flex items-center gap-1"><Flame className="h-5 w-5 text-copper" />{currentStreak(state)}</span>} sub="active days" />
        <Stat label="Best streak" value={<span className="flex items-center gap-1"><Trophy className="h-5 w-5 text-copper" />{bestStreak(state)}</span>} sub="days" />
        <Stat label="Active days" value={totalActiveDays(state)} sub="all time" />
        <Stat label="Food logging" value={foodLoggingStreak(state)} sub="days in a row" />
      </div>

      {/* Weekly review */}
      <div ref={reportRef} className="space-y-4">
        {pReview && (
          <Card>
            <CardHeading action={<span className="text-xs text-muted-foreground">{formatDay(pReview.start, { day: "numeric", month: "short" })} to {formatDay(pReview.end, { day: "numeric", month: "short" })}</span>}>
              Weekly review<PreviewBadge />
            </CardHeading>
            <p className="text-lg leading-snug">{pReview.headline}</p>
            {pReview.wins.length > 0 && <ReviewList title="Going well" items={pReview.wins.map((w, i) => ({ id: `w${i}`, text: w, priority: 0 }))} />}
            {pReview.watch.length > 0 && <ReviewList title="Worth a look" items={pReview.watch.map((w, i) => ({ id: `x${i}`, text: w, priority: 0 }))} />}
            {pReview.ideas.length > 0 && <ReviewList title="Ideas for next week" items={pReview.ideas.map((w, i) => ({ id: `i${i}`, text: w, priority: 0 }))} />}
            <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">General guidance only, not yet reviewed by a midwife or dietitian. Your midwife or GP knows your circumstances and should guide your diet, supplements and activity.</p>
          </Card>
        )}
        {review && (
        <Card>
          <CardHeading action={<span className="text-xs text-muted-foreground">{formatDay(review.start, { day: "numeric", month: "short" })} to {formatDay(review.end, { day: "numeric", month: "short" })}</span>}>Weekly review</CardHeading>
          <p className="text-lg leading-snug">{review.headline}</p>
          {review.weightNote && <p className="mt-1.5 text-sm text-muted-foreground">{review.weightNote}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            Food: {review.foodCoverage.logged} {review.foodCoverage.logged === 1 ? "day" : "days"} logged
            {review.foodCoverage.estimated > 0 && `, ${review.foodCoverage.estimated} estimated`}
            {review.foodCoverage.missing > 0 && `, ${review.foodCoverage.missing} missing`}
          </p>

          {review.wins.length > 0 && <ReviewList title="What went well" items={review.wins.map((w, i) => ({ id: `w${i}`, text: w, priority: 0 }))} />}
          <div className="mt-4">
          <PremiumGate title="Your plan for next week" why="Premium shows what to eat more and less of, and whether to change your calorie target based on your weight trend.">
          {review.adjustment && (
            <div className="mt-4 rounded-xl border border-note bg-note/25 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-note-foreground">Suggested change</p>
              <p className="mt-1 font-medium">{review.adjustment.text}</p>
              <p className="mt-1 text-sm text-muted-foreground">{review.adjustment.reason}</p>
              <Button size="sm" className="mt-3" onClick={applyAdjustment}>Apply</Button>
            </div>
          )}

          {review.tryThis && (
            <div className="mt-4 rounded-xl bg-note/35 p-3 [&>div]:mt-0">
              <ReviewList title="Your one thing this week" items={[review.tryThis]} commit />
            </div>
          )}
          {review.moreIdeas.length > 0 && (
            <details className="group mt-4">
              <summary className="cursor-pointer list-none text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                More ideas ({review.moreIdeas.length}) <span className="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
              </summary>
              <ReviewList items={review.moreIdeas} commit />
            </details>
          )}
          {finishedCommitments(state).length > 0 && (
            <div className="mt-4 rounded-xl bg-muted p-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Last commitments</p>
              {finishedCommitments(state).slice(0, 2).map((c) => (
                <p key={c.id} className="mt-1">{c.text}: kept {c.ticks.length} of 7 days</p>
              ))}
            </div>
          )}
          </PremiumGate>
          </div>
          {review.notes.map((n) => <p key={n} className="mt-3 text-sm text-muted-foreground">{n}</p>)}
          {!review.tryThis && !review.adjustment && <p className="mt-3 text-sm">Nothing to change this week. Rare, and well earned.</p>}
          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            General guidance from your logged data, which may be incomplete. Not medical or dietetic advice. If you're pregnant, breastfeeding, under 18, managing a medical condition or have had an eating disorder, speak to your GP or a registered dietitian before changing your diet.
          </p>
        </Card>
        )}

        <WeekGoals report={report} />
      </div>

      {/* Measurements */}
      <Card>
        <CardHeading action={<Button size="sm" variant="outline" className="h-8" onClick={() => setMeasureOpen(true)}><Ruler className="mr-1 h-3.5 w-3.5" />Add</Button>}>Measurements</CardHeading>
        {lastM ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-center text-sm tabular-nums">
              {(["waistCm", "chestCm", "hipsCm", "armCm", "thighCm"] as const).map((k) => {
                // Each measurement's own latest and first readings: not every entry has every measurement.
                const readings = measurements.filter((m) => m[k]);
                if (!readings.length) return null;
                const first = readings[0];
                const last = readings[readings.length - 1];
                const diff = Math.round((last[k]! - first[k]!) * 10) / 10;
                const since = formatDay(first.date, { day: "numeric", month: "short" });
                return (
                  <div key={k} className="rounded-xl bg-muted p-2">
                    <div className="text-[11px] capitalize text-muted-foreground">{k.replace("Cm", "")}</div>
                    <div className="font-semibold">{formatLength(last[k]!, lengthUnit)}</div>
                    {readings.length > 1 && <div className="text-[11px] text-muted-foreground">{fromCm(Math.abs(diff), lengthUnit) === 0 ? "No change" : formatLengthChange(diff, lengthUnit)} since {since}</div>}
                  </div>
                );
              })}
            </div>
            {latestWaist && <div className="mt-3"><WaistReminder /></div>}
            {waistReadings.length > 1 && (
              <div className="mt-3">
                <div className="mb-1 text-xs text-muted-foreground">Waist readings <span className="opacity-70">· tap one to delete it</span></div>
                <div className="flex flex-wrap gap-1.5 text-xs tabular-nums">
                  {waistReadings.map((m) => {
                    const k = m.id ?? m.date;
                    return (
                      <button
                        key={k}
                        className={`rounded-full border px-2 py-0.5 ${removing === k ? "border-foreground bg-foreground text-background" : ""}`}
                        onClick={() => setRemoving(removing === k ? null : k)}
                        aria-pressed={removing === k}
                      >
                        {formatDay(m.date, { day: "numeric", month: "short" })}: {formatLength(m.waistCm!, lengthUnit)}
                      </button>
                    );
                  })}
                </div>
                {removingEntry && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-muted p-2.5 text-sm">
                    <span>Delete the {formatDay(removingEntry.date, { day: "numeric", month: "short" })} waist reading? Other measurements from that day stay.</span>
                    <span className="flex shrink-0 gap-1.5">
                      <Button size="sm" variant="ghost" className="h-8" onClick={() => setRemoving(null)}>Cancel</Button>
                      <Button size="sm" variant="destructive" className="h-8" onClick={() => deleteWaist(removingEntry)}>Delete</Button>
                    </span>
                  </div>
                )}
                {waistSpanDays < 14 && (
                  <p className="mt-1.5 text-xs text-muted-foreground">These are {waistSpanDays === 1 ? "a day" : `${waistSpanDays} days`} apart. A tape varies by about 1 cm between readings, so a real change shows after two to four weeks. The weekly review uses readings three to six weeks apart.</p>
                )}
              </div>
            )}
            {whtr !== null && (
              <p className="mt-3 rounded-xl bg-muted p-2.5 text-sm">
                Waist-to-height: <span className="font-semibold tabular-nums">{whtr.toFixed(2)}</span>.{" "}
                {whtr < 0.5
                  ? "Under half your height, the healthy range."
                  : `${whtr < 0.6 ? "NICE calls 0.5 to 0.59 increased health risk" : "NICE calls 0.6 or more high health risk"}. Under half your height (0.5) is the healthy range: ${formatLength(halfHeight, lengthUnit)} for you, about ${formatLength(Math.max(0.5, latestWaist! - halfHeight), lengthUnit)} from here.`}
              </p>
            )}
            {bmi !== null && (
              <p className="mt-3 rounded-xl bg-muted p-2.5 text-sm">
                BMI: <span className="font-semibold tabular-nums">{bmi.toFixed(1)}</span>, in the {bmiBand} range (healthy is 18.5 to 24.9). BMI can't tell muscle from fat, so it reads high for people who lift. NICE suggests using it alongside waist-to-height. Lower thresholds apply for people of South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean background.
              </p>
            )}
            {fat && (
              <div className="mt-3 rounded-xl border p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Body fat estimate</p>
                <p className="mt-1">
                  About <span className="font-semibold tabular-nums">{fat.pct}%</span>, roughly {formatWeightRough(fat.fatKg, wu)}. A healthy range for your age is {fat.range[0]} to {fat.range[1]}%.
                </p>
                {fat.toLoseKg >= 1 ? (
                  <p className="mt-1">
                    Getting to {fat.targetPct}% means losing about <span className="font-semibold">{formatWeightRough(fat.toLoseKg, wu)} of fat</span> while keeping your muscle: around {formatWeightRough(fat.targetWeightKg, wu)}, with a waist of about {formatLength(fat.targetWaistCm, lengthUnit)}. At {formatWeightRate(0.5, wu)} that's about {fat.weeks} weeks.
                  </p>
                ) : (
                  <p className="mt-1">You're within the healthy range.</p>
                )}
                {/* The estimate is five points out either way, so offer it as a target only when it differs clearly from the current one. */}
                {fat.toLoseKg >= 1 && state.profile && (Math.abs(state.profile.targetWeightKg - fat.targetWeightKg) >= 2 ? (
                  <div className="mt-2 flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => applyEstimateTarget(fat.targetWeightKg)}>Make {formatWeightRough(fat.targetWeightKg, wu)} my target</Button>
                    <span className="text-xs text-muted-foreground">Your target is {formatWeightRough(state.profile.targetWeightKg, wu)}</span>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">Close to your target of {formatWeightRough(state.profile.targetWeightKg, wu)}.</p>
                ))}
                <p className="mt-1.5 text-xs text-muted-foreground">Estimated from your waist, height and weight. It can be five points out either way; a DEXA scan measures it properly. Strength training means some change is muscle gained, so your waist may fall faster than the scales.</p>
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Latest {formatDay(lastM.date)}. Measure every two to four weeks at the same point on the body.</p>
            <details className="mt-3 rounded-xl border p-3 text-sm">
              <summary className="cursor-pointer font-medium">How these figures work</summary>
              <div className="mt-2 space-y-2 text-muted-foreground">
                <p><span className="font-medium text-foreground">Where to measure.</span> Halfway between your lowest rib and the top of your hip bone, level all the way round, after breathing out. Not the widest part of your stomach and not over your love handles: those read a few centimetres higher.</p>
                <p><span className="font-medium text-foreground">Waist-to-height.</span> Your waist divided by your height. NICE (2025) calls under 0.5 healthy, 0.5 to 0.59 increased health risk and 0.6 or more high. It's less useful if your BMI is over 35.</p>
                <p><span className="font-medium text-foreground">Waist alone.</span> The NHS gives a higher risk above 94 cm for men and 80 cm for women, and higher still above 102 cm and 88 cm.</p>
                <p><span className="font-medium text-foreground">BMI.</span> Weight in kg divided by height in metres squared. Healthy is 18.5 to 24.9, with lower thresholds for some ethnic backgrounds. It can't tell muscle from fat, so use it with your waist.</p>
                <p><span className="font-medium text-foreground">Body fat.</span> Estimated from waist and height with the relative fat mass formula (Woolcott and Bergman, 2018). It's a rough guide; only a scan such as DEXA measures it.</p>
                <p><span className="font-medium text-foreground">How often.</span> A tape varies by about 1 cm, so measure every two to four weeks at the same spot and time of day, and compare like with like.</p>
              </div>
            </details>
            <p className="mt-2 text-xs text-muted-foreground">These figures are estimates to help you track change. They aren't a diagnosis or medical advice. The ranges come from NICE guidance and published research, and may not suit you if you're very muscular, pregnant, recovering from illness or have a medical condition. Talk to your GP about what they mean for you.</p>
          </>
        ) : (
          <Empty>Waist measurement often shows fat loss before the scales do.</Empty>
        )}
      </Card>

      <PhotosCard />

      <WeightDialog open={weightOpen} onOpenChange={setWeightOpen} />
      <StepsDialog open={stepsOpen} onOpenChange={setStepsOpen} initialDate={stepsDate} />
      <WorkoutForm open={!!activitySeed} onOpenChange={(o) => !o && setActivitySeed(null)} seed={activitySeed ?? undefined} />
      <MeasureDialog open={measureOpen} onOpenChange={setMeasureOpen} />
    </div>
  );
}

function MeasureDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { state, update } = useDaily15();
  const unit: LengthUnit = state.profile?.lengthUnit ?? "cm";
  // Switching unit converts anything already typed and is remembered for next time.
  const setUnit = (next: LengthUnit) => {
    if (next === unit) return;
    setM((cur) => Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, typeof v === "number" && v > 0 ? fromCm(toCm(v, unit), next) : v])));
    update((s) => (s.profile ? { ...s, profile: { ...s.profile, lengthUnit: next } } : s));
  };
  const [date, setDate] = useState(todayKey());
  const [m, setM] = useState<Record<string, number | "">>({});
  const [active, setActive] = useState<MeasureKey>("waistCm");
  // Waist is the one that matters for most goals. The rest show muscle gain, so they're open for muscle and strength goals
  // or for anyone who has recorded them before.
  const wantsMore = (g?: string) => g === "build-muscle" || g === "strength";
  const trackedMore = state.measurements.some((x) => x.chestCm || x.hipsCm || x.armCm || x.thighCm);
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (open) {
      setDate(todayKey());
      setM({});
      setActive("waistCm");
      setMore(wantsMore(state.profile?.goal) || trackedMore);
    }
  }, [open]);
  const fields: [keyof MeasurementEntry, string][] = [["waistCm", "Waist"], ["chestCm", "Chest"], ["hipsCm", "Hips"], ["armCm", "Upper arm"], ["thighCm", "Thigh"]];
  const any = Object.values(m).some((v) => typeof v === "number" && v > 0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Body measurements</DialogTitle>
          <DialogDescription>Your waist is the measurement that matters most. Use a soft tape, snug but not tight, at the same time of day each time.</DialogDescription>
        </DialogHeader>
        <Field label="Date"><Input type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value || todayKey())} /></Field>
        <Field label="Units">
          <Choice columns={2} value={unit} onChange={setUnit} options={[{ value: "cm", label: "Centimetres" }, { value: "in", label: "Inches" }]} />
        </Field>
        <MeasureDiagram active={active} />
        <div className="grid grid-cols-2 gap-3">
          {fields.filter(([k]) => k === "waistCm" || more).map(([k, label]) => (
            <div key={k} onFocusCapture={() => setActive(k as MeasureKey)} onPointerDown={() => setActive(k as MeasureKey)}>
              <NumField label={label} value={m[k] ?? ""} onChange={(v) => setM({ ...m, [k]: v })} suffix={unit} step={unit === "cm" ? 0.5 : 0.25} />
            </div>
          ))}
        </div>
        {!more && (
          <button className="text-left text-sm underline underline-offset-2" onClick={() => setMore(true)}>
            More measurements: chest, hips, upper arm, thigh
          </button>
        )}
        <Button
          disabled={!any}
          onClick={() => {
            const entry: MeasurementEntry = { id: uid(), date };
            fields.forEach(([k]) => {
              const v = m[k];
              if (typeof v === "number" && v > 0) (entry as unknown as Record<string, number>)[k] = toCm(v, unit);
            });
            update((s) => ({ ...s, measurements: [...s.measurements, entry] }));
            toast.success("Measurements saved");
            onOpenChange(false);
          }}
        >
          Save
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** Downscale to keep photos small enough for on-device storage. */
function compress(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 720;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = reject;
    img.src = url;
  });
}

function PhotosCard() {
  const { state, update } = useDaily15();
  const input = useRef<HTMLInputElement>(null);
  const photos = [...state.photos].sort((a, b) => a.date.localeCompare(b.date));
  const [compare, setCompare] = useState(false);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const dataUrl = await compress(f);
      update((s) => ({ ...s, photos: [...s.photos, { id: uid(), date: todayKey(), dataUrl }] }));
    } catch {
      toast.error("Couldn't read that image");
    }
  };

  return (
    <Card>
      <CardHeading
        action={
          <Button size="sm" variant="outline" className="h-8" onClick={() => input.current?.click()}>
            <Camera className="mr-1 h-3.5 w-3.5" />Add
          </Button>
        }
      >
        Progress photos
      </CardHeading>
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      {photos.length === 0 ? (
        <Empty>Optional. Photos stay on this device. Same spot, same light, every four weeks.</Empty>
      ) : (
        <>
          {photos.length >= 2 && (
            <Button variant="ghost" size="sm" className="mb-2 h-8 text-xs" onClick={() => setCompare((c) => !c)}>
              {compare ? "Show all" : "Compare first and latest"}
            </Button>
          )}
          <div className={`grid gap-2 ${compare ? "grid-cols-2" : "grid-cols-3"}`}>
            {(compare ? [photos[0], photos[photos.length - 1]] : photos).map((ph) => (
              <figure key={ph.id} className="relative">
                <img src={ph.dataUrl} alt={`Progress photo ${formatDay(ph.date)}`} className="aspect-[3/4] w-full rounded-lg object-cover" />
                <figcaption className="mt-0.5 text-[10px] text-muted-foreground">{formatDay(ph.date, { day: "numeric", month: "short", year: "2-digit" })}</figcaption>
                {!compare && (
                  <button className="absolute right-1 top-1 rounded-full bg-background/80 p-1" onClick={() => update((s) => ({ ...s, photos: s.photos.filter((x) => x.id !== ph.id) }))} aria-label="Delete photo">
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </figure>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

/**
 * What has built up since the first day: numbers that only go up, so the first weeks feel like
 * progress even while weight is still settling.
 */
function SinceStart() {
  const { state } = useDaily15();
  const from = programmeStart(state);
  if (!from) return null;
  const today = todayKey();
  const span = Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000) + 1;
  if (span < 3) return null;
  const days = Array.from({ length: span }, (_, i) => addDays(from, i));
  const fifteens = days.filter((d) => state.routineLogs[d]?.finished).length;
  const active = days.filter((d) => isActiveDay(state, d)).length;
  const km = Math.round(days.reduce((n, d) => { const a = state.activity[d]; return n + (a?.distanceKm ?? (a?.steps ? a.steps * 0.00078 : 0)); }, 0));
  const foodDays = new Set(state.foods.filter((f) => f.date >= from && !f.rough).map((f) => f.date)).size;
  const weeks = Math.floor(span / 7);
  const when = weeks >= 2 ? `${cap(words(weeks))} weeks in` : `Day ${span}`;
  const tiles: [string, string][] = [
    [String(fifteens), fifteens === 1 ? "daily 15 done" : "daily 15s done"],
    [`${active} of ${span}`, "days active"],
    [km.toLocaleString("en-GB"), "km walked"],
    [String(foodDays), foodDays === 1 ? "day of food logged" : "days of food logged"],
  ];
  return (
    <Card>
      <CardHeading>Since you started</CardHeading>
      <p className="text-sm">
        <span className="font-semibold">{when}</span>, since {formatDay(from, { day: "numeric", month: "long" })}.
        {span < 28 && " Weight takes about four weeks to show a reliable trend, so judge these first weeks on what you've done. That's what changes the scales later."}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {tiles.map(([n, label]) => (
          <div key={label} className="rounded-xl bg-muted p-2.5">
            <div className="text-xl font-semibold tabular-nums">{n}</div>
            <div className="text-[11px] text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/**
 * The four daily goals for the review week, most important first. Each has a weekly aim of most days,
 * not every day: the weekly average is what changes weight. Near misses show in amber, never red.
 */
function WeekGoals({ report }: { report: WeeklyReport }) {
  const { state } = useDaily15();
  const p = state.profile;
  const t = p?.targets;
  const losing = p?.goal === "lose-fat" || p?.goal === "lose-weight";
  type Key = "active" | "steps" | "calories" | "protein";
  const avgKcal = report.avgCalories;
  const kcalLine =
    t && avgKcal !== null
      ? avgKcal <= t.calories
        ? `averaged ${avgKcal.toLocaleString("en-GB")}, within target over the week`
        : `averaged ${avgKcal.toLocaleString("en-GB")}, ${(avgKcal - t.calories).toLocaleString("en-GB")} a day over${avgKcal <= t.calories * 1.05 ? ", close enough" : ""}`
      : null;
  const all: { key: Key; label: string; detail: string | null }[] = [
    { key: "calories", label: "Calories", detail: t ? `within ${t.calories.toLocaleString("en-GB")} kcal${kcalLine ? `, ${kcalLine}` : ""}` : null },
    { key: "protein", label: "Protein", detail: t ? `${t.proteinG} g or close${report.avgProtein !== null ? `, averaged ${report.avgProtein} g` : ""}` : null },
    { key: "active", label: "Active", detail: "your 15 or a logged workout; rest days don't count against you" },
    { key: "steps", label: "Steps", detail: t ? `${t.steps.toLocaleString("en-GB")} or more${report.avgSteps !== null ? `, averaged ${report.avgSteps.toLocaleString("en-GB")}` : ""}` : null },
  ];
  // Losing weight: food first. Otherwise movement first.
  const rows = losing ? all : [all[2], all[3], all[1], all[0]];
  const count = (k: Key, v: GoalState) => report.goalDays.filter((d) => d[k] === v).length;
  const aim = (k: Key) => Math.max(0, WEEKLY_AIM[k] - (k === "active" ? Math.max(0, count(k, "rest") - 2) : 0));
  const onTrack = (k: Key) =>
    // Calories are judged on the week's average as well as the days: one big day can sit beside a good week.
    count(k, "met") >= aim(k) || (k === "calories" && t && avgKcal !== null && avgKcal <= t.calories * 1.05 && count(k, "met") + count(k, "close") >= aim(k));
  const aimsMet = rows.filter((r) => onTrack(r.key)).length;
  const dot = (v: GoalState) =>
    v === "met"
      ? "bg-[hsl(var(--d15-done))]"
      : v === "close"
        ? "bg-[hsl(var(--note))]"
        : v === "missed"
          ? "border-2 border-muted-foreground/40"
          : v === "rest"
            ? "h-1 w-2.5 my-[5px] rounded-full bg-muted-foreground/40"
            : "border-2 border-dashed border-muted-foreground/20";
  return (
    <Card>
      <CardHeading>Daily goals</CardHeading>
      <p className="text-sm">
        <span className="font-semibold tabular-nums">{aimsMet} of 4</span> weekly aims met, {formatDay(report.start, { day: "numeric", month: "short" })} to {formatDay(report.end, { day: "numeric", month: "short" })}.{" "}
        {losing ? "Aim for most days, not every day. For losing weight, calories and protein matter most." : "Aim for most days, not every day."}
      </p>
      <div className="mt-3 space-y-2.5">
        {rows.map((r) => (
          <div key={r.key}>
            <div className="flex items-center justify-between gap-2">
              <span className="w-16 text-sm font-medium">{r.label}</span>
              <span className="flex flex-1 justify-center gap-1.5" aria-label={`${r.label}: met on ${count(r.key, "met")} of 7 days, close on ${count(r.key, "close")}`}>
                {report.goalDays.map((d) => (
                  <span key={d.date} className="flex flex-col items-center gap-0.5" title={formatDay(d.date)}>
                    <span className={`h-3.5 w-3.5 rounded-full ${dot(d[r.key])}`} />
                    <span className="text-[9px] text-muted-foreground">{formatDay(d.date, { weekday: "narrow" })}</span>
                  </span>
                ))}
              </span>
              <span className="w-16 text-right text-xs leading-tight tabular-nums">
                <span className="block text-sm">{count(r.key, "met")} of 7</span>
                <span className={onTrack(r.key) ? "text-[hsl(var(--d15-done))]" : "text-muted-foreground"}>{onTrack(r.key) ? "aim met" : `aim ${aim(r.key)}`}</span>
              </span>
            </div>
            {r.detail && <p className="text-[11px] text-muted-foreground">{r.detail}</p>}
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">Blue: met. Amber: close, near enough that it makes little difference. Ring: missed. Dash: rest day. Dotted: nothing logged.</p>
    </Card>
  );
}

function ReviewList({ title, items, commit }: { title?: string; items: ReviewPoint[]; commit?: boolean }) {
  const { state, update } = useDaily15();
  const active = activeCommitments(state);
  const [why, setWhy] = useState(false);
  return (
    <div className="mt-4">
      {state.profile && <WhyProtein open={why} onOpenChange={setWhy} profile={state.profile} />}
      {title && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>}
      <ul className="mt-1.5 space-y-2.5">
        {items.map((it) => (
          <li key={it.id} className="text-sm">
            <span className="font-medium">{it.text}</span>
            {it.focus && <span className="ml-1.5 rounded bg-note px-1.5 py-0.5 align-middle text-[10px] uppercase tracking-wide text-note-foreground">Focus</span>}
            {it.detail && <p className="mt-0.5 text-muted-foreground">{it.detail}</p>}
            {commit && it.action && <p className="mt-1 text-sm">Try: {it.action}.</p>}
            {(it.id === "protein" || it.id === "protein-spread") && <button className="mt-1 block text-xs font-medium underline" onClick={() => setWhy(true)}>Why protein matters</button>}
            {commit && (active.some((c) => c.text === (it.action ?? it.text)) ? (
              <span className="mt-1 inline-block text-xs font-medium text-[hsl(var(--d15-done))]">Committed for this week</span>
            ) : active.length < MAX_COMMITMENTS ? (
              <button className="mt-1 text-xs font-medium underline" onClick={() => { update((s) => addCommitment(s, it.action ?? it.text, it.id)); toast.success("Added to this week's commitments on Home"); }}>Commit to this for a week</button>
            ) : null)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function EvidenceCard() {
  const { state } = useDaily15();
  const e = useMemo(() => evidence(state), [state]);
  const pct = (v: number | null) => (v === null ? "\u2014" : `${Math.round(v * 100)}%`);
  const kcal = (v: number | null) => (v === null ? "\u2014" : Math.round(v).toLocaleString("en-GB"));
  return (
    <Card>
      <CardHeading>Your 15 and the rest of your day</CardHeading>
      <p className="text-sm">{evidenceHeadline(e)}</p>
      {e.on.days + e.off.days > 0 && (
        <table className="mt-3 w-full text-sm tabular-nums">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 font-normal">Last 8 weeks</th>
              <th className="py-1 text-right font-normal">15 done</th>
              <th className="py-1 text-right font-normal">Not done</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t"><td className="py-1.5">Days</td><td className="text-right">{e.on.days}</td><td className="text-right">{e.off.days}</td></tr>
            <tr className="border-t"><td className="py-1.5">Food logged</td><td className="text-right">{pct(e.on.days ? e.on.loggedShare : null)}</td><td className="text-right">{pct(e.off.days ? e.off.loggedShare : null)}</td></tr>
            {e.ready && <tr className="border-t"><td className="py-1.5">Average calories</td><td className="text-right">{kcal(e.on.avgKcal)}</td><td className="text-right">{kcal(e.off.avgKcal)}</td></tr>}
            {e.ready && <tr className="border-t"><td className="py-1.5">Protein target hit</td><td className="text-right">{pct(e.on.proteinHitShare)}</td><td className="text-right">{pct(e.off.proteinHitShare)}</td></tr>}
          </tbody>
        </table>
      )}
      {e.intentions.answered > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">Food choices after your 15: {e.intentions.done} of {e.intentions.answered} done.</p>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">Compares days, it doesn't prove cause: busy days can mean both no workout and less logging. Rest days are left out.</p>
    </Card>
  );
}
