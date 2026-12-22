import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, ChevronDown, ChevronLeft, ChevronRight, Moon, Pencil, Play, Plus, Star, Trash2, Trophy, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addDays, cardioBests, formatDay, formatPace, personalBests, restAdvice, todayKey } from "../calc";
import { BREATHWORK, DAY_KINDS, DEFAULT_ROUTINE, isShort, kindOf, MODE_INFO, modeFor, stepsFor, SUBSTITUTES } from "../data";
import { suggestDay } from "../dayplan";
import { NumField } from "../components/Field";
import { fmtAmount, routineFor } from "../components/RoutinePlayer";
import { useSession } from "../session";
import { Card, CardHeading, Empty } from "../components/Section";
import { WorkoutForm, type WorkoutSeed } from "../components/WorkoutForm";
import { DayActivity } from "../components/DayActivity";
import { NotTodaySheet } from "../components/NotTodaySheet";
import { clearInProgress, loadInProgress } from "../components/GymPlayer";
import { describeLast, lastTimeFor, sessionMinutes } from "../gym";
import { gymChoices, suggestGym, type GymChoice } from "../gymDay";
import { tailorSession } from "../tailor";
import { MUSCLE_GROUPS, WEEKLY_SETS_MARK, weeklySets } from "../gymExtras";
import { Bar } from "../components/Ring";
import { EQUIPMENT_LABELS, findExercise, PREBUILT, type Equipment } from "../exercises";
import type { Intent } from "../nav";
import { useDaily15 } from "../store";
import { ExerciseDemo } from "../demos/ExerciseDemo";
import { exerciseWarning, lifeStageOf } from "../pregnancy";
import { bestTimes, buildUpWarning, formatRunTime, weeklyRunKm } from "../running";
import { formatSwimPace, swimSummary } from "../swim";
import { rideBests, rideSummary } from "../cycle";
import { baseForShown, estimateMinutes, sessionSummary, MAX_LEVEL, MAX_ROUNDS, MIN_LEVEL, settingsOf, shownAmount, settingsForDay } from "../routine";
import { Switch } from "@/components/ui/switch";
import type { DayKind, RoutineExercise, RoutineMode, RoutineSettings } from "../types";

const INTENSITY_STYLE = {
  light: "bg-muted text-muted-foreground",
  moderate: "bg-note/60 text-note-foreground",
  intense: "bg-foreground text-background",
} as const;

/** One-tap activity types: the button label and the workout type it logs. */
const QUICK_ACTIVITIES: [string, string, WorkoutSeed?][] = [
  ["Run", "Running"],
  ["Walk", "Walking"],
  ["Cycle", "Cycling"],
  ["Swim", "Swimming"],
  ["Cross-trainer", "Cross-trainer"],
  ["Rowing", "Rowing machine"],
  ["Stairs", "Stair climber"],
  ["Sport or class", "Sport or other"],
  // A gym session done without the phone: just the time and effort.
  ["Weights", "Weight training", { name: "Mixed weights", minutes: 45 }],
];

export function WorkoutsTab({ intent, clearIntent }: { intent: Intent; clearIntent: () => void }) {
  const { state, update } = useDaily15();
  const realToday = todayKey();
  // The day being logged: today, or an earlier day caught up on later.
  const [today, setDay] = useState(realToday);
  const past = today < realToday;
  const log = state.routineLogs[today];
  const restToday = state.restDays.includes(today);
  // Today's kind of day: what was done, else the suggestion. The person can always pick another.
  const suggestion = useMemo(() => suggestDay(state, today), [state.routineLogs, state.workouts, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const doneKind = log?.mode ? kindOf(log.mode) : null;
  const [kind, setKind] = useState<DayKind>(doneKind ?? suggestion.kind);
  const [short, setShort] = useState(log?.mode ? isShort(log.mode) : false);
  const mode: RoutineMode = modeFor(kind, short);
  const setMode = (m: RoutineMode) => { setKind(kindOf(m) ?? "strength"); setShort(isShort(m)); };
  const [breathOpen, setBreathOpen] = useState(false);
  // A gym session in place of the 15. Opens on Gym when one was done today and the 15 wasn't.
  const gymToday = state.workouts.some((w) => w.date === today && /weight training/i.test(w.category));
  const [gymDay, setGymDay] = useState(gymToday && !log?.finished);
  // Another day: start on what was done that day.
  useEffect(() => {
    const l = state.routineLogs[today];
    setKind(l?.mode ? kindOf(l.mode) ?? "strength" : suggestion.kind);
    setShort(l?.mode ? isShort(l.mode) : false);
    setGymDay(state.workouts.some((w) => w.date === today && /weight training/i.test(w.category)) && !l?.finished);
  }, [today]); // eslint-disable-line react-hooks/exhaustive-deps
  const strengthMode = mode === "standard" || mode === "light";
  // Workouts run above the tabs, so they carry on while you log food or check progress.
  const { active, startRoutine, startGym } = useSession();
  const [notToday, setNotToday] = useState(false);
  const [library, setLibrary] = useState<"mine" | "ready">("mine");
  const [equipment, setEquipment] = useState<Equipment | "all">("all");
  const [openPrebuilt, setOpenPrebuilt] = useState<string | null>(null);
  // Ready-made gym sessions set to the person's experience and goal; bodyweight ones as written.
  const ready = useMemo(
    () => PREBUILT.map((w) => {
      if (w.equipment === "none") return { ...w, tailored: "" };
      const t = tailorSession(w.exercises, state.profile, state.workouts);
      return { ...w, exercises: t.rows, tailored: t.note };
    }),
    [state.profile, state.workouts],
  );
  const [, setTick] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [seed, setSeed] = useState<WorkoutSeed | undefined>();
  const [editing, setEditing] = useState<RoutineExercise | null>(null);
  const [swapping, setSwapping] = useState<RoutineExercise | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [historyCount, setHistoryCount] = useState(10);

  useEffect(() => {
    if (intent === "start-routine") startRoutine(mode);
    if (intent === "start-recovery") {
      setMode("recovery");
      startRoutine("recovery");
    }
    if (intent === "log-workout") {
      setSeed(undefined);
      setFormOpen(true);
    }
    if (intent) clearIntent();
  }, [intent, clearIntent]);

  const settings = settingsOf(state);
  // A finished day keeps the settings it was done with; changes made afterwards show from tomorrow.
  const daySettings = settingsForDay(state, today, mode);
  const changedAfter = !past && mode === "standard" && !!log?.finished && log.mode === mode && (daySettings.level !== settings.level || daySettings.rounds !== settings.rounds);
  const [showTomorrow, setShowTomorrow] = useState(false);
  const tomorrowView = changedAfter && showTomorrow;
  const list = tomorrowView ? routineFor(state.routine, mode, settings, addDays(today, 1)) : routineFor(state.routine, mode, daySettings, today);
  const minutes = estimateMinutes(list);
  const setSettings = (patch: Partial<RoutineSettings>) => update((s) => ({ ...s, routineSettings: { ...settingsOf(s), ...patch } }));
  const stage = lifeStageOf(state.profile);
  const done = new Set(log?.mode === mode && !tomorrowView ? log.completedIds : []);
  const advice = restAdvice(state);
  const pbs = useMemo(() => personalBests(state.workouts), [state.workouts]);
  const cardio = useMemo(() => cardioBests(state.workouts), [state.workouts]);
  const rides = useMemo(() => rideBests(state.workouts), [state.workouts]);
  const runTimes = useMemo(() => bestTimes(state.workouts), [state.workouts]);
  const runWeeks = useMemo(() => weeklyRunKm(state.workouts, realToday), [state.workouts, realToday]);
  const runWarning = useMemo(() => buildUpWarning(state.workouts, realToday), [state.workouts, realToday]);
  const hasRuns = runWeeks.some((w) => w.km > 0) || runTimes.length > 0;
  const maxWeek = Math.max(...runWeeks.map((w) => w.km), 1);
  const history = useMemo(() => [...state.workouts].sort((a, b) => b.date.localeCompare(a.date)), [state.workouts]);
  const routineHistory = useMemo(
    () => Object.values(state.routineLogs).filter((l) => l.finished).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14),
    [state.routineLogs],
  );
  const customised = JSON.stringify(state.routine) !== JSON.stringify(DEFAULT_ROUTINE);

  const toggle = (id: string) => {
    const ids = new Set(done);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    const finished = list.every((e) => ids.has(e.id));
    update((s) => ({
      ...s,
      routineLogs: { ...s.routineLogs, [today]: { date: today, mode, completedIds: [...ids], finished: finished || (!!s.routineLogs[today]?.finished && s.routineLogs[today].mode !== mode) } },
    }));
  };

  const saveRoutine = (r: RoutineExercise[]) => update((s) => ({ ...s, routine: r }));

  // While a workout runs, show only the player: on iPhone the page behind can show under the status bar.
  // A gym session interrupted by the phone locking or the app closing.
  const unfinished = active?.kind === "gym" ? null : loadInProgress();

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-2 pt-2">
        <h1 className="text-4xl">Workouts</h1>
        <div className="flex items-center">
          <Button variant="ghost" size="icon" onClick={() => setDay(addDays(today, -1))} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></Button>
          <span className="min-w-[5.5rem] text-center text-sm">{past ? formatDay(today, { weekday: "short", day: "numeric", month: "short" }) : "Today"}</span>
          <Button variant="ghost" size="icon" disabled={!past} onClick={() => setDay(addDays(today, 1))} aria-label="Next day"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </header>
      {past && (
        <p className="-mt-2 rounded-lg bg-[hsl(var(--note))] p-2.5 text-xs">
          Logging for {formatDay(today, { weekday: "long", day: "numeric", month: "long" })}. Tick what you did, or log an activity.{" "}
          <button className="font-medium underline underline-offset-2" onClick={() => setDay(realToday)}>Back to today</button>
        </p>
      )}

      <DayActivity
        state={state}
        date={today}
        routine={{ label: MODE_INFO[(log?.mode ?? mode) as keyof typeof MODE_INFO]?.label ?? "Strength", done: log?.completedIds.length ?? 0, total: list.length, finished: !!log?.finished || (gymDay && gymToday) }}
        onEdit={(w) => { setSeed({ workout: w }); setFormOpen(true); }}
      />

      {/* Cardio and sport first: the routine below is long, and the general 'Log workout' button sits under it. */}
      <Card>
        <CardHeading>Log an activity</CardHeading>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_ACTIVITIES.map(([label, category, extra]) => (
            <Button key={label} variant="outline" size="sm" className="h-8 rounded-full px-3" onClick={() => { setSeed({ category, ...extra, ...(past ? { date: today } : {}) }); setFormOpen(true); }}>
              {label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Runs, walks, rides, swims, classes and sport. Weights logs a gym session in one go: time and effort, exercises optional. For a guided session, use Gym in Your 15.</p>
      </Card>

      {unfinished && (
        <Card>
          <p className="font-medium">Unfinished: {unfinished.session.name}</p>
          <p className="text-sm text-muted-foreground">
            {unfinished.done.flat().filter(Boolean).length} of {unfinished.done.flat().length} sets done. Pick up where you left off, weights included.
          </p>
          <div className="mt-3 flex gap-2">
            <Button className="flex-1" onClick={() => startGym({ ...unfinished.session, resume: unfinished })}>
              <Play className="mr-1 h-3.5 w-3.5" />Resume
            </Button>
            <Button variant="outline" onClick={() => { clearInProgress(); setTick((t) => t + 1); }}>Discard</Button>
          </div>
        </Card>
      )}

      <Card>
        <CardHeading
          action={
            log?.finished || (gymDay && gymToday) ? <span className="text-xs font-medium text-[hsl(var(--d15-done))]">{past ? "Done" : "Done today"}</span> : gymDay ? null : <span className="text-xs text-muted-foreground">{done.size} of {list.length}</span>
          }
        >
          Your 15
        </CardHeading>
        {!log?.finished && !past && (
          <p className="mb-3 text-sm">
            <span className="font-medium">Suggested today: {DAY_KINDS.find((d) => d.kind === suggestion.kind)!.label}.</span>{" "}
            <span className="text-muted-foreground">{suggestion.reason}</span>
          </p>
        )}
        <div className="mb-3 grid grid-cols-5 gap-1 rounded-xl bg-muted p-1 text-[13px]" role="tablist" aria-label="Kind of day">
          {DAY_KINDS.map((d) => (
            <button key={d.kind} role="tab" aria-selected={!gymDay && kind === d.kind} className={`relative rounded-lg py-1.5 ${!gymDay && kind === d.kind ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`} onClick={() => { setKind(d.kind); setGymDay(false); }}>
              {d.label}
              {!log?.finished && !past && suggestion.kind === d.kind && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-signal" aria-label="suggested" />}
            </button>
          ))}
          <button role="tab" aria-selected={gymDay} className={`rounded-lg py-1.5 ${gymDay ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`} onClick={() => setGymDay(true)}>
            Gym
          </button>
        </div>
        {gymDay && past ? (
          gymToday ? (
            <p className="text-sm text-muted-foreground">Gym session logged for this day. It's in your workout history below.</p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Log the gym session you did that day: the exercises, sets and weights.</p>
              <Button className="w-full" onClick={() => { setSeed({ category: "Weight training", date: today }); setFormOpen(true); }}>
                <Plus className="mr-1.5 h-4 w-4" />Log gym session
              </Button>
            </div>
          )
        ) : gymDay ? (
          <GymDay onStart={(c) => {
            setSettings({ gym: c.id });
            startGym({ name: c.name, category: c.category, intensity: c.intensity, exercises: c.exercises, offerSave: !c.mine });
          }} />
        ) : (<>
        {kind !== "recovery" && (
          <label className="mb-2 flex items-center justify-between text-sm">
            <span>Short version</span>
            <Switch checked={short} onCheckedChange={setShort} aria-label="Short version" />
          </label>
        )}
        <p className="mb-3 text-xs text-muted-foreground">{MODE_INFO[mode].note} About {minutes} minutes.</p>
        {mode === "standard" && (
          <div className="mb-3 space-y-2 rounded-xl bg-muted/50 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span>Rounds of the main exercises</span>
              <div className="flex gap-1">
                {Array.from({ length: MAX_ROUNDS }, (_, i) => i + 1).map((r) => (
                  <button key={r} onClick={() => setSettings({ rounds: r })} className={`h-8 w-8 rounded-full text-sm ${settings.rounds === r ? "bg-foreground text-background" : "bg-card"}`} aria-pressed={settings.rounds === r}>{r}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span>Difficulty</span>
              <div className="flex items-center gap-2">
                <button className="h-8 w-8 rounded-full bg-card disabled:opacity-40" disabled={settings.level <= MIN_LEVEL} onClick={() => setSettings({ level: settings.level - 1 })} aria-label="Easier">−</button>
                <span className="w-16 text-center tabular-nums">{levelLabel(settings.level)}</span>
                <button className="h-8 w-8 rounded-full bg-card disabled:opacity-40" disabled={settings.level >= MAX_LEVEL} onClick={() => setSettings({ level: settings.level + 1 })} aria-label="Harder">+</button>
              </div>
            </div>
            <label className="flex items-center justify-between">
              <span>Mix it up daily</span>
              <Switch checked={settings.variety} onCheckedChange={(v) => setSettings({ variety: v })} aria-label="Rotate similar exercises each day" />
            </label>
          </div>
        )}
        {changedAfter && (
          <p className="mb-3 rounded-lg bg-[hsl(var(--note))] p-2.5 text-xs">
            {`Today's done at ${levelLabel(daySettings.level)}, ${daySettings.rounds} ${daySettings.rounds === 1 ? "round" : "rounds"}. ${levelLabel(settings.level)} and ${settings.rounds} ${settings.rounds === 1 ? "round" : "rounds"} start tomorrow. `}
            <button className="font-medium underline underline-offset-2" onClick={() => setShowTomorrow((t) => !t)}>
              {showTomorrow ? "Show today's" : "See tomorrow's"}
            </button>
          </p>
        )}
        {advice && mode === "standard" && <p className="mb-3 rounded-lg bg-muted p-2 text-xs">{advice}</p>}

        <ul className="divide-y">
          {list.map((e) => (
            <li key={e.id} className="py-2">
              <div className="flex items-center gap-3">
                <Checkbox checked={done.has(e.id)} disabled={tomorrowView} onCheckedChange={() => toggle(e.id)} aria-label={`Mark ${e.name} done`} className="h-5 w-5" />
                <button className="flex flex-1 items-center justify-between text-left" onClick={() => setExpanded(expanded === e.id ? null : e.id)}>
                  <span className={done.has(e.id) ? "text-muted-foreground line-through" : ""}>
                    {e.name}
                    {e.round && e.round > 1 && <span className="ml-1.5 text-xs text-muted-foreground">round {e.round}</span>}
                    {exerciseWarning(stage, e.name) && <span className="ml-1.5 text-xs text-destructive">Check</span>}
                  </span>
                  <span className="flex items-center gap-1 text-sm tabular-nums text-muted-foreground">
                    {fmtAmount(e)}
                    <ChevronDown className={`h-4 w-4 transition-transform ${expanded === e.id ? "rotate-180" : ""}`} />
                  </span>
                </button>
              </div>
              {expanded === e.id && (
                <div className="ml-8 mt-2 space-y-2">
                  {stepsFor(e.name) ? (
                    <div className="grid grid-cols-4 gap-1.5">
                      {stepsFor(e.name)!.map((st) => (
                        <figure key={st.name} className="text-center">
                          <ExerciseDemo name={st.name} animate={false} className="h-16 w-full rounded-lg bg-muted/50" />
                          <figcaption className="mt-0.5 text-[10px] text-muted-foreground">{st.name}</figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <ExerciseDemo name={e.name} className="h-24 w-auto rounded-lg bg-muted/50" />
                  )}
                  {exerciseWarning(stage, e.name) && <p className="rounded-lg bg-destructive/10 p-2 text-xs text-destructive">{exerciseWarning(stage, e.name)}</p>}
                  <p className="text-sm text-muted-foreground">{e.instructions}</p>
                  {strengthMode && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setEditing(state.routine.find((r) => r.id === e.id.split("~")[0]) ?? null)}>
                        <Pencil className="mr-1 h-3 w-3" />Adjust
                      </Button>
                      <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setSwapping(state.routine.find((r) => r.id === e.id.split("~")[0]) ?? null)}>
                        <ArrowLeftRight className="mr-1 h-3 w-3" />Substitute
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        {past ? (
          !(log?.finished && log.mode === mode) && (
            <Button
              className="mt-3 w-full"
              size="lg"
              onClick={() => update((s) => ({ ...s, routineLogs: { ...s.routineLogs, [today]: { date: today, mode, completedIds: list.map((e) => e.id), finished: true } } }))}
            >
              Mark all done
            </Button>
          )
        ) : (
          <Button className="mt-3 w-full" size="lg" onClick={() => startRoutine(mode)}>
            <Play className="mr-1.5 h-4 w-4" />
            {log?.finished && log.mode === mode ? "Go again" : done.size > 0 ? "Continue guided workout" : "Start guided workout"}
          </Button>
        )}
        </>)}
        {!log?.finished && (
          restToday ? (
            <p className="mt-2 text-center text-sm text-muted-foreground">
              {past ? "Rest day." : "Resting today."}{" "}
              <button className="underline underline-offset-2" onClick={() => update((s) => ({ ...s, restDays: s.restDays.filter((d) => d !== today), sickDays: (s.sickDays ?? []).filter((d) => d !== today) }))}>Undo</button>
            </p>
          ) : (
            <Button variant="ghost" className="mt-1 w-full text-muted-foreground" onClick={() => setNotToday(true)}>
              <Moon className="mr-1.5 h-4 w-4" />{past ? "Rest day" : "Not today"}
            </Button>
          )
        )}
        {customised && (
          <Button variant="link" size="sm" className="mt-1 w-full text-xs text-muted-foreground" onClick={() => saveRoutine(DEFAULT_ROUTINE)}>
            Reset to the default routine
          </Button>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" className="h-auto flex-col gap-1 rounded-2xl py-4" onClick={() => { setSeed(past ? { date: today } : undefined); setFormOpen(true); }}>
          <Plus className="h-5 w-5" />
          Log workout
        </Button>
        <Button variant="outline" className="h-auto flex-col gap-1 rounded-2xl py-4" onClick={() => setBreathOpen((o) => !o)} aria-expanded={breathOpen}>
          <Wind className="h-5 w-5" />
          Breathwork
        </Button>
      </div>
      {breathOpen && (
        <Card>
          <CardHeading>Breathwork</CardHeading>
          <p className="mb-2 text-xs text-muted-foreground">A few minutes of paced breathing. On its own it counts as today's something purposeful; after your 15, it's added on top.</p>
          <ul className="divide-y">
            {BREATHWORK.map((b) => (
              <li key={b.name} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{b.name} <span className="text-xs font-normal text-muted-foreground">{fmtAmount(b)}</span></div>
                  <div className="text-xs text-muted-foreground">{b.use}</div>
                  {exerciseWarning(stage, b.name) && <div className="mt-1 text-xs text-destructive">{exerciseWarning(stage, b.name)}</div>}
                </div>
                <Button size="sm" variant="outline" onClick={() => { setBreathOpen(false); startRoutine("breathe", b.name); }} aria-label={`Start ${b.name}`}>
                  <Play className="mr-1 h-3.5 w-3.5" />Start
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeading action={<Button variant="outline" size="sm" className="h-8" onClick={() => { setSeed({ asTemplate: true }); setFormOpen(true); }}><Plus className="mr-1 h-3.5 w-3.5" />Build</Button>}>Gym and home workouts</CardHeading>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 text-sm">
          {([
            ["mine", `My workouts${state.templates.length ? ` (${state.templates.length})` : ""}`],
            ["ready", "Ready-made"],
          ] as const).map(([v, label]) => (
            <button key={v} className={`rounded-lg py-1.5 ${library === v ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`} onClick={() => setLibrary(v)}>{label}</button>
          ))}
        </div>
        {library === "mine" ? (
          state.templates.length === 0 ? (
            <Empty>Build your own workout, save a ready-made one, or tick 'Save to My workouts' when you log a session.</Empty>
          ) : (
            <ul className="divide-y">
              {state.templates.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => { setSeed({ template: t }); setFormOpen(true); }}>
                    <div className="flex items-center gap-1.5 font-medium"><Star className="h-3.5 w-3.5 fill-copper text-copper" />{t.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{t.exercises.map((e) => e.name).join(", ")}</div>
                  </button>
                  <Button size="sm" className="h-8" onClick={() => startGym({ name: t.name, category: t.category, intensity: t.intensity, exercises: t.exercises })}>
                    <Play className="mr-1 h-3.5 w-3.5" />Start
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => update((s) => ({ ...s, templates: s.templates.filter((x) => x.id !== t.id) }))} aria-label={`Remove ${t.name}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <>
            <div className="no-scrollbar -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1">
              {(["all", "none", "dumbbells", "kettlebell", "barbell", "machine"] as const).map((e) => (
                <button key={e} onClick={() => setEquipment(e)} className={`shrink-0 rounded-full border px-3 py-1 text-xs ${equipment === e ? "border-foreground bg-foreground text-background" : "bg-card"}`}>
                  {e === "all" ? "All" : EQUIPMENT_LABELS[e]}
                </button>
              ))}
            </div>
            <ul className="divide-y">
              {ready.filter((w) => equipment === "all" || w.equipment === equipment).map((w) => (
                <li key={w.id} className="py-2">
                  <div className="flex items-center gap-2">
                    {/* Tap the workout to see what's in it before starting. */}
                    <button className="min-w-0 flex-1 text-left" aria-expanded={openPrebuilt === w.id} onClick={() => setOpenPrebuilt(openPrebuilt === w.id ? null : w.id)}>
                      <div className="flex items-center gap-1 font-medium">
                        {w.name}
                        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${openPrebuilt === w.id ? "rotate-180" : ""}`} />
                      </div>
                      <div className={`text-xs text-muted-foreground ${openPrebuilt === w.id ? "" : "truncate"}`}>About {sessionMinutes(w.exercises, w.category)} min · {w.exercises.length} exercises · {w.exercises.map((e) => e[0]).join(", ")}</div>
                    </button>
                    <Button size="sm" className="h-8" onClick={() => startGym({ name: w.name, category: w.category, intensity: w.intensity, offerSave: true, exercises: w.exercises.map(([name, sets, reps]) => ({ name, sets: Array.from({ length: sets }, () => ({ reps, weightKg: 0 })) })) })}>
                      <Play className="mr-1 h-3.5 w-3.5" />Start
                    </Button>
                  </div>
                  {openPrebuilt === w.id && (
                    <div className="mt-2 space-y-2 rounded-xl bg-muted p-3">
                      <p className="text-sm">{w.description}</p>
                      {w.tailored && <p className="text-xs text-muted-foreground">{w.tailored}</p>}
                      <ol className="space-y-2">
                        {w.exercises.map(([name, sets, reps], i) => {
                          const info = findExercise(name);
                          return (
                            <li key={name + i} className="text-sm">
                              <div className="flex justify-between gap-2">
                                <span className="font-medium">{i + 1}. {name}</span>
                                <span className="shrink-0 tabular-nums text-muted-foreground">{sets} × {reps}{info?.timed ? " sec" : ""}</span>
                              </div>
                              {info && <div className="text-xs text-muted-foreground">{info.muscles}. {info.instructions}</div>}
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <WeeklySets />

      <Card>
        <CardHeading>Personal bests</CardHeading>
        {pbs.length === 0 && cardio.length === 0 && rides.length === 0 ? (
          <Empty>Log sets with weights, or runs with distance, to start tracking personal bests. Your first one is a personal best by default.</Empty>
        ) : (
          <ul className="divide-y text-sm">
            {pbs.map((pb) => (
              <li key={pb.exercise} className="flex items-center justify-between py-2">
                <span className="flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5 text-copper" />{pb.exercise}</span>
                <span className="tabular-nums text-muted-foreground">{pb.weightKg > 0 ? `${pb.weightKg} kg × ${pb.reps}` : findExercise(pb.exercise)?.timed ? `${pb.reps} s` : `${pb.reps} reps`}</span>
              </li>
            ))}
            {rides.map((r) => (
              <li key={r.label} className="flex items-center justify-between gap-2 py-2">
                <span className="flex shrink-0 items-center gap-1.5"><Trophy className="h-3.5 w-3.5 text-copper" />{r.label}</span>
                <span className="text-right tabular-nums text-muted-foreground">{r.value}</span>
              </li>
            ))}
            {cardio.filter((c) => c.category !== "Cycling").map((c) => (
              <li key={c.category} className="flex items-center justify-between py-2">
                <span className="flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5 text-copper" />{c.category}</span>
                <span className="text-right tabular-nums text-muted-foreground">
                  {c.category === "Swimming"
                    ? `${Math.round(c.longestKm * 1000).toLocaleString("en-GB")} m longest${c.fastestPace ? ` · ${formatSwimPace(c.fastestPace, 1000)}` : ""}`
                    : c.category === "Cycling"
                      ? `${c.longestKm.toFixed(1)} km longest${c.fastestPace ? ` · ${(60 / c.fastestPace).toFixed(1)} km/h fastest` : ""}`
                      : `${c.longestKm.toFixed(1)} km longest${c.fastestPace ? ` · ${formatPace(c.fastestPace)}` : ""}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {hasRuns && (
        <Card>
          <CardHeading>Running</CardHeading>
          {runWarning && (
            <p className="mb-3 rounded-md bg-[hsl(var(--note)/0.15)] p-3 text-sm">
              {runWarning.last7} km in the last seven days, against a usual {runWarning.usual} km a week. Big jumps in distance are a common cause of running injuries, so build up over a few weeks: keep most runs easy and add a little each week.
            </p>
          )}
          <p className="text-xs font-medium text-muted-foreground">Distance by week</p>
          <div className="mt-2 flex h-28 items-end gap-1.5" role="img" aria-label={`Running distance by week: ${runWeeks.map((w) => `${w.km} km`).join(", ")}`}>
            {runWeeks.map((w, i) => (
              <div key={w.start} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] tabular-nums text-muted-foreground">{w.km > 0 ? (w.km >= 10 ? Math.round(w.km) : w.km) : ""}</span>
                <div className={`w-full rounded-t-[4px] ${i === runWeeks.length - 1 ? "bg-primary" : "bg-primary/45"}`} style={{ height: `${Math.max(w.km > 0 ? 3 : 0, (w.km / maxWeek) * 72)}px` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5 border-t pt-1">
            {runWeeks.map((w, i) => (
              <span key={w.start} className="flex-1 text-center text-[10px] text-muted-foreground">{i === runWeeks.length - 1 ? "Now" : i % 2 === 1 ? formatDay(w.start, { day: "numeric", month: "short" }) : ""}</span>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Kilometres, Monday to Sunday.</p>
          {runTimes.length > 0 && (
            <>
              <p className="mt-4 text-xs font-medium text-muted-foreground">Best times</p>
              <ul className="divide-y text-sm">
                {runTimes.map((b) => (
                  <li key={b.label} className="flex items-center justify-between gap-3 py-2">
                    <span className="flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5 text-copper" />{b.label}</span>
                    <span className="text-right">
                      <span className="tabular-nums">{formatRunTime(b.minutes)}</span>
                      <span className="block text-xs text-muted-foreground">{formatPace(b.minutes / b.km)} · {formatDay(b.date, { day: "numeric", month: "short", year: "numeric" })}{b.fromKm ? ` · at your average pace over ${b.fromKm} km` : ""}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      <Card>
        <CardHeading>History</CardHeading>
        {history.length === 0 && routineHistory.length === 0 ? (
          <Empty>Completed workouts appear here. Quiet for now.</Empty>
        ) : (
          <ul className="divide-y">
            {routineHistory.slice(0, 3).map((r) => (
              <li key={r.date} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <div className="font-medium">Your 15 · {MODE_INFO[r.mode].label}</div>
                  <div className="text-xs text-muted-foreground">
                    {[formatDay(r.date), r.seconds ? `${Math.round(r.seconds / 60)} min` : null, sessionSummary(r).reps ? `${sessionSummary(r).reps} reps` : null].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="text-xs text-[hsl(var(--d15-done))]">Complete</span>
              </li>
            ))}
            {history.slice(0, historyCount).map((w) => (
              <li key={w.id} className="py-2">
                <div className="flex items-start justify-between gap-2">
                  <button className="flex-1 text-left" onClick={() => { setSeed({ workout: w }); setFormOpen(true); }}>
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {w.name}
                      {!w.unrated && <span className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${INTENSITY_STYLE[w.intensity]}`}>{w.intensity}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDay(w.date)} · {w.category} · {Number.isInteger(w.durationMin) ? `${w.durationMin} min` : formatRunTime(w.durationMin)}
                      {w.category === "Swimming" ? (swimSummary(w) ? ` · ${swimSummary(w)}` : "") : w.category === "Cycling" ? (rideSummary(w) ? ` · ${rideSummary(w)}` : "") : w.distanceKm ? ` · ${w.distanceKm} km` : ""}
                      {w.distanceKm && w.durationMin && /Running|Walking/.test(w.category) ? ` · ${formatPace(w.durationMin / w.distanceKm)}` : ""}
                      {w.runStyle && w.runStyle !== "steady" ? ` · ${w.runStyle === "run-walk" ? "run and walk" : w.runStyle === "race" ? "race" : "intervals"}` : ""}
                      {w.setting === "treadmill" ? ` · treadmill${w.inclinePct ? ` at ${w.inclinePct}%` : ""}` : w.climbM ? ` · ${w.climbM} m climb` : ""}
                      {w.floors ? ` · ${w.floors} floors` : ""}
                      {w.kcalBurned ? ` · ${w.kcalEstimated ? "about " : ""}${w.kcalBurned} kcal` : ""}
                      {w.exercises.length ? ` · ${((n) => `${n} ${n === 1 ? "set" : "sets"}`)(w.exercises.reduce((s, e) => s + e.sets.length, 0))}` : ""}
                    </div>
                  </button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => update((s) => ({ ...s, workouts: s.workouts.filter((x) => x.id !== w.id) }))} aria-label="Delete workout">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {history.length > historyCount && (
          <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setHistoryCount((n) => n + 20)}>Show more</Button>
        )}
      </Card>

      <WorkoutForm open={formOpen} onOpenChange={setFormOpen} seed={seed} />
      <NotTodaySheet open={notToday} date={today} onOpenChange={setNotToday} onRecovery={() => { setMode("recovery"); startRoutine("recovery"); }} />
      <AdjustDialog
        exercise={editing}
        shown={editing ? shownAmount(editing, settingsOf(state)) : 0}
        onClose={() => setEditing(null)}
        onSave={(e, shown) => saveRoutine(state.routine.map((r) => (r.id === e.id ? { ...e, amount: baseForShown(shown, e, settingsOf(state)) } : r)))}
      />
      <SwapDialog
        exercise={swapping}
        onClose={() => setSwapping(null)}
        onPick={(sub) => swapping && saveRoutine(state.routine.map((r) => (r.id === swapping.id ? { ...sub, id: swapping.id } : r)))}
      />
    </div>
  );
}

/** Edits the amount as the user does it now (after difficulty), not the stored starting amount. */
function AdjustDialog({ exercise, shown, onClose, onSave }: { exercise: RoutineExercise | null; shown: number; onClose: () => void; onSave: (e: RoutineExercise, shown: number) => void }) {
  const [amount, setAmount] = useState<number | "">("");
  useEffect(() => {
    setAmount(exercise ? shown : "");
  }, [exercise]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!exercise) return null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Adjust {exercise.name.toLowerCase()}</DialogTitle>
          <DialogDescription>Change it to suit you. Progress gradually: add a few reps or seconds a week.</DialogDescription>
        </DialogHeader>
        <NumField label={exercise.kind === "reps" ? "Reps" : "Duration"} value={amount} onChange={setAmount} suffix={exercise.kind === "reps" ? "reps" : "sec"} min={1} />
        <Button
          disabled={typeof amount !== "number" || amount < 1}
          onClick={() => {
            onSave(exercise, amount as number);
            onClose();
          }}
        >
          Save
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function SwapDialog({ exercise, onClose, onPick }: { exercise: RoutineExercise | null; onClose: () => void; onPick: (e: Omit<RoutineExercise, "id">) => void }) {
  if (!exercise) return null;
  const original = DEFAULT_ROUTINE.find((d) => d.id === exercise.id);
  const options = [...(original && original.name !== exercise.name ? [original] : []), ...SUBSTITUTES.filter((s) => s.name !== exercise.name)];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85dvh] max-w-sm overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Substitute {exercise.name.toLowerCase()}</DialogTitle>
          <DialogDescription>Pick an alternative that suits your space, joints or ability.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {options.map((o) => (
            <li key={o.name}>
              <button
                className="w-full py-2.5 text-left"
                onClick={() => {
                  onPick(o);
                  onClose();
                }}
              >
                <ExerciseDemo name={o.name} animate={false} className="float-right ml-3 h-14 w-auto" />
                <div className="flex justify-between text-sm font-medium">
                  {o.name}
                  <span className="font-normal text-muted-foreground">{fmtAmount(o)}</span>
                </div>
                <div className="text-xs text-muted-foreground">{o.instructions}</div>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function levelLabel(level: number): string {
  return level === 0 ? "Standard" : level > 0 ? `+${level}` : String(level);
}


/** Gym day: pick today's session, see what's in it and how it went last time, then start. */
function GymDay({ onStart }: { onStart: (c: GymChoice) => void }) {
  const { state } = useDaily15();
  const choices = useMemo(() => gymChoices(state), [state.templates, state.profile, state.workouts]); // eslint-disable-line react-hooks/exhaustive-deps
  const suggested = useMemo(() => suggestGym(state), [state.templates, state.workouts, state.routineSettings]); // eslint-disable-line react-hooks/exhaustive-deps
  const [id, setId] = useState(suggested.id);
  const [picking, setPicking] = useState(false);
  const pick = choices.find((c) => c.id === id) ?? choices[0];
  if (!pick) return null;
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">A warm-up, then your gym session, guided set by set. It counts as today's strength.</p>
      <div className="rounded-xl bg-muted/50 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-medium">{pick.name}</div>
            <div className="text-xs text-muted-foreground">About {sessionMinutes(pick.rows, pick.category) + 8} min with the warm-up · {pick.rows.length} exercises{pick.mine ? " · My workouts" : ""}</div>
          </div>
          <Button variant="outline" size="sm" className="h-8 shrink-0" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>Change</Button>
        </div>
        {id === suggested.id && <p className="mt-1 text-xs text-muted-foreground">{suggested.reason}</p>}
        {pick.tailored && !picking && <p className="mt-1 text-xs text-muted-foreground" data-testid="gym-tailored">{pick.tailored}</p>}
        {picking ? (
          <ul className="mt-2 max-h-72 divide-y overflow-y-auto rounded-lg bg-card px-3" aria-label="Gym sessions">
            {choices.map((c) => (
              <li key={c.id}>
                <button className="flex w-full items-center justify-between gap-2 py-2 text-left" onClick={() => { setId(c.id); setPicking(false); }} aria-pressed={c.id === id}>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-medium">{c.mine && <Star className="h-3.5 w-3.5 fill-copper text-copper" />}{c.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{c.rows.map((r) => r[0]).join(", ")}</span>
                  </span>
                  {c.id === id && <span className="text-xs font-medium">Chosen</span>}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ol className="mt-2 space-y-1 text-sm">
            {pick.rows.map(([name, sets, reps], i) => {
              const last = lastTimeFor(state.workouts, name);
              return (
                <li key={name + i} className="flex justify-between gap-2">
                  <span>{name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{last ? `last: ${describeLast(last)}` : `${sets} × ${reps}`}</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <Button className="w-full" size="lg" onClick={() => onStart(pick)}>
        <Play className="mr-1.5 h-4 w-4" />Start gym session
      </Button>
    </div>
  );
}

/** Sets per muscle group over the last seven days, against the ten-set mark for building muscle. */
function WeeklySets() {
  const { state } = useDaily15();
  const sets = useMemo(() => weeklySets(state.workouts, todayKey()), [state.workouts]);
  const total = MUSCLE_GROUPS.reduce((t, g) => t + sets[g], 0);
  if (!total) return null;
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  return (
    <Card>
      <CardHeading>Sets per muscle, last 7 days</CardHeading>
      <ul className="space-y-2 text-sm" data-testid="weekly-sets">
        {MUSCLE_GROUPS.map((g) => (
          <li key={g}>
            <div className="mb-0.5 flex justify-between tabular-nums">
              <span>{g}</span>
              <span className="text-muted-foreground">{fmt(sets[g])} of {WEEKLY_SETS_MARK}</span>
            </div>
            <Bar value={sets[g]} max={WEEKLY_SETS_MARK} />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">From sessions logged with exercises. About {WEEKLY_SETS_MARK} hard sets a week per muscle is a common mark for building muscle; fewer still keeps strength. An exercise counts a full set for its main muscle and half for the others. Your 15 isn't counted here.</p>
    </Card>
  );
}
