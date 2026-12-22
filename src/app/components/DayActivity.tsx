import { countedOn, dayBurn, daySources, sourcesLine, weeklyActivity, STRENGTH_DAYS } from "../activity";
import { formatDay, latestWeight, todayKey, workoutsOn } from "../calc";
import { estimateWorkoutKcal, formatRunTime } from "../running";
import { swimSummary } from "../swim";
import { rideSummary } from "../cycle";
import type { AppState, Workout } from "../types";
import { Bar, progressColour, Ring } from "./Ring";
import { healthName } from "../native/health";
import { Card } from "./Section";

/** One session's line: '40 min · 1,200 m breaststroke · about 450 kcal'. */
/** Calories saved with the session, or worked out now for one saved without them. */
function kcalOf(w: Workout, weightKg: number): { kcal: number; estimated: boolean } | null {
  if (w.kcalBurned) return { kcal: w.kcalBurned, estimated: !!w.kcalEstimated };
  const e = estimateWorkoutKcal(w, weightKg);
  return e ? { kcal: e, estimated: true } : null;
}

function sessionLine(w: Workout, weightKg: number): string {
  const parts = [Number.isInteger(w.durationMin) ? `${w.durationMin} min` : formatRunTime(w.durationMin)];
  if (w.category === "Swimming") {
    const s = swimSummary(w);
    if (s) parts.push(s);
  } else if (w.category === "Cycling") {
    const r = rideSummary(w);
    if (r) parts.push(r);
  } else if (w.distanceKm) parts.push(`${w.distanceKm} km`);
  if (w.exercises.length) parts.push(`${w.exercises.length} ${w.exercises.length === 1 ? "exercise" : "exercises"}`);
  const k = kcalOf(w, weightKg);
  if (k) parts.push(`${k.estimated ? "about " : ""}${k.kcal.toLocaleString("en-GB")} kcal`);
  return parts.join(" · ");
}

/**
 * The day at a glance at the top of Workouts, as the calorie ring is on Nutrition: the week's
 * activity minutes against the goal, the day's minutes, steps and calories from sessions, and
 * what was done, each session tappable to edit.
 */
export function DayActivity({ state, date, routine, onEdit }: {
  state: AppState;
  date: string;
  /** The day's 15: its name, exercises ticked and how many there are, and whether it's finished. */
  routine: { label: string; done: number; total: number; finished: boolean };
  onEdit: (w: Workout) => void;
}) {
  const week = weeklyActivity(state, date);
  const day = countedOn(state, date);
  const sources = daySources(state, date);
  const sessions = workoutsOn(state, date);
  const weightKg = latestWeight(state) ?? 0;
  const kcals = sessions.map((w) => kcalOf(w, weightKg)).filter((k): k is { kcal: number; estimated: boolean } => !!k);
  // Your 15 at its effort: vigorous standard, moderate Pilates and short, light yoga and recovery.
  const d15Kcal = sources.daily15 && weightKg ? estimateWorkoutKcal({ category: "Home workout", durationMin: sources.daily15, intensity: day.vigorous >= sources.daily15 ? "intense" : "moderate" }, weightKg) ?? 0 : 0;
  const burn = dayBurn(state, date, weightKg, kcals, d15Kcal, healthName);
  const steps = state.activity[date]?.steps ?? 0;
  const stepTarget = state.profile?.targets.steps ?? 0;
  const isToday = date === todayKey();
  const dayMin = day.moderate + day.vigorous + day.light;
  const when = isToday ? "today" : formatDay(date, { weekday: "long" });
  // A day's share of the weekly goal, so the ring is about this day; the week sits underneath.
  const dailyShare = Math.round(week.target / 7);
  const met = (v: number, t: number) => ({ color: v >= t && t > 0 ? progressColour(v, t) : undefined });
  const from = sourcesLine(sources, healthName);

  return (
    <Card>
      <div className="flex items-center gap-4">
        <Ring value={day.counted} max={dailyShare} size={112} label={`Activity minutes ${when} against a day's share of the weekly goal`}>
          <div className="text-2xl font-semibold tabular-nums">{day.counted}</div>
          <div className="text-[11px] text-muted-foreground">of {dailyShare} min</div>
          <div className="text-[11px] text-muted-foreground">{isToday ? "today" : formatDay(date, { weekday: "short" })}</div>
        </Ring>
        <div className="flex-1 space-y-1 whitespace-nowrap text-sm tabular-nums [&>div]:gap-2">
          <div className="flex justify-between"><span className="text-muted-foreground">Active</span><span>{dayMin} min</span></div>
          {day.vigorous > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Vigorous</span><span>{day.vigorous} min</span></div>}
          {stepTarget > 0 && (
            <div className="flex justify-between"><span className="text-muted-foreground">Steps</span><span style={met(steps, stepTarget)} className={steps >= stepTarget ? "font-medium" : ""}>{steps.toLocaleString("en-GB")} <span className="text-muted-foreground">of {stepTarget.toLocaleString("en-GB")}</span></span></div>
          )}
          <div className="flex justify-between"><span className="text-muted-foreground">Burned</span><span>{burn ? `${burn.estimated ? "about " : ""}${burn.kcal.toLocaleString("en-GB")} kcal` : "none yet"}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Strength days</span><span style={met(week.strengthDays, STRENGTH_DAYS)} className={week.strengthDays >= STRENGTH_DAYS ? "font-medium" : ""}>{week.strengthDays} <span className="text-muted-foreground">of {STRENGTH_DAYS}</span></span></div>
        </div>
      </div>
      {(from || burn) && (
        <p className="mt-2 text-xs text-muted-foreground" data-testid="day-sources">
          {from ? `${dayMin} min: ${from}.` : ""}{day.vigorous ? " Vigorous minutes count double towards the goal." : ""}{burn ? ` Calories: ${burn.source}.` : ""}
        </p>
      )}
      <div className="mt-3" data-testid="week-goal">
        <div className="mb-1 flex justify-between text-xs">
          <span className="text-muted-foreground">{isToday ? "This week" : `Seven days to ${formatDay(date, { day: "numeric", month: "short" })}`}</span>
          <span className="tabular-nums" style={met(week.counted, week.target)}>
            {week.counted} of {week.target} min{week.counted >= week.target ? ", goal met" : ""}
          </span>
        </div>
        <Bar value={week.counted} max={week.target} />
      </div>
      <ul className="mt-4 divide-y border-t text-sm" aria-label={`Done ${when}`}>
        <li className="flex items-baseline justify-between gap-2 py-2">
          <span><span className="font-medium text-signal">Your 15</span> <span className="text-muted-foreground">· {routine.label.toLowerCase()}</span></span>
          <span className={`shrink-0 text-xs ${routine.finished ? "font-medium text-[hsl(var(--d15-done))]" : "text-muted-foreground"}`}>
            {routine.finished ? "Done" : routine.done ? `${routine.done} of ${routine.total}` : "Not started"}
          </span>
        </li>
        {sessions.map((w) => (
          <li key={w.id}>
            <button className="w-full py-2 text-left" onClick={() => onEdit(w)}>
              <span className="block">{w.name}</span>
              <span className="block text-xs text-muted-foreground">{sessionLine(w, weightKg)}</span>
            </button>
          </li>
        ))}
        {!sessions.length && <li className="py-2 text-xs text-muted-foreground">No sessions logged {isToday ? "yet today" : "that day"}. Log one below.</li>}
      </ul>
      {week.light > 0 && <p className="mt-2 text-[11px] text-muted-foreground">Light minutes ({week.light} this week) are good for you but don't count towards the {week.target}. Vigorous minutes count double.</p>}
    </Card>
  );
}
