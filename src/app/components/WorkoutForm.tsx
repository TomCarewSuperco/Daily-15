import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "../notify";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { formatPace, latestWeight, todayKey, uid } from "../calc";
import { formatWeight } from "../units";
import { estimateWorkoutKcal, isRunOrWalk, RUN_STYLES, TALK_TEST, type RunStyle } from "../running";
import { formatSwimPace, lastPool, POOL_LENGTHS, SET_KINDS, SET_PRESETS, setsMetres, setsRestMin, STROKES, SWIM_EFFORT, swimMetres } from "../swim";
import { hilliness, hrEffort, isIndoorRide, RIDE_EFFORT, RIDE_KINDS, variability } from "../cycle";
import { lastTimeFor, planSession, sessionMinutes } from "../gym";
import { DISTANCE_CATEGORIES, STRENGTH_CATEGORIES, WORKOUT_CATEGORIES } from "../data";
import { ExerciseDemo } from "../demos/ExerciseDemo";
import { EQUIPMENT_LABELS, findExercise, hasDemo, PREBUILT, suggestExercises, type Equipment, type PrebuiltWorkout } from "../exercises";
import { useDaily15 } from "../store";
import { searchWorkouts } from "../workoutSearch";
import { tailorSession } from "../tailor";
import { gymPlan } from "../gymEffort";
import type { ExerciseEntry, Intensity, RideDetail, RideKind, SwimDetail, SwimSet, SwimStroke, Workout, WorkoutTemplate } from "../types";
import { Choice, Field, NumField } from "./Field";

export interface WorkoutSeed {
  workout?: Workout;
  template?: WorkoutTemplate;
  /** Build a reusable workout rather than log one. */
  asTemplate?: boolean;
  /** Log an activity such as a swim or a class: starts blank in this category. */
  category?: string;
  /** The day to log it on, when not today. */
  date?: string;
  /** A starting name and length, such as 'Mixed weights' for 45 minutes. */
  name?: string;
  minutes?: number;
}

const blankExercise = (): ExerciseEntry => ({ name: "", sets: [{ reps: 10, weightKg: 0 }] });

function fromPrebuilt(w: PrebuiltWorkout): ExerciseEntry[] {
  return w.exercises.map(([name, sets, reps]) => ({ name, sets: Array.from({ length: sets }, () => ({ reps, weightKg: 0 })) }));
}

type Source = "blank" | "prebuilt" | "mine";

export function WorkoutForm({ open, onOpenChange, seed }: { open: boolean; onOpenChange: (o: boolean) => void; seed?: WorkoutSeed }) {
  const { state, update } = useDaily15();
  const asTemplate = !!seed?.asTemplate;
  const editing = !!seed?.workout;
  const [source, setSource] = useState<Source>("blank");
  const [equipment, setEquipment] = useState<Equipment | "all">("all");
  const [query, setQuery] = useState("");
  const [date, setDate] = useState(todayKey());
  const [category, setCategory] = useState<string>("Weight training");
  const [name, setName] = useState("");
  const [duration, setDuration] = useState<number | "">(30);
  // Seconds, for timed efforts with a distance: a 5 km time needs them.
  const [secs, setSecs] = useState<number | "">("");
  const [intensity, setIntensity] = useState<Intensity>("moderate");
  const [distance, setDistance] = useState<number | "">("");
  const [floors, setFloors] = useState<number | "">("");
  const [setting, setSetting] = useState<"outdoors" | "treadmill">("outdoors");
  const [incline, setIncline] = useState<number | "">("");
  const [climb, setClimb] = useState<number | "">("");
  const [runStyle, setRunStyle] = useState<RunStyle>("steady");
  const [kcalBurned, setKcalBurned] = useState<number | "">("");
  // Rides: the kind, height climbed and average power.
  const [rideKind, setRideKind] = useState<RideKind>("road");
  const [rideClimb, setRideClimb] = useState<number | "">("");
  const [watts, setWatts] = useState<number | "">("");
  const [np, setNp] = useState<number | "">("");
  const [avgHr, setAvgHr] = useState<number | "">("");
  // Swims: stroke, and lengths of a pool or metres of open water.
  const [stroke, setStroke] = useState<SwimStroke>("crawl");
  const [where, setWhere] = useState<SwimDetail["where"]>("pool");
  const [poolM, setPoolM] = useState(25);
  const [lengths, setLengths] = useState<number | "">("");
  const [openM, setOpenM] = useState<number | "">("");
  const [swimSets, setSwimSets] = useState<SwimSet[]>([]);
  const [rest, setRest] = useState<number | "">("");
  // Set once the person types a time or picks an effort: the plan's own figures then stop applying.
  const [durationSet, setDurationSet] = useState(false);
  const [intensitySet, setIntensitySet] = useState(false);
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [notes, setNotes] = useState("");
  const [save, setSave] = useState(false);

  const load = (w?: Workout, t?: { name: string; category: string; intensity: Intensity; exercises: ExerciseEntry[] }, minutes?: number) => {
    setCategory(w?.category ?? t?.category ?? "Weight training");
    setName(w?.name ?? t?.name ?? "");
    const mins = w?.durationMin ?? minutes ?? 30;
    const whole = Math.floor(mins + 1e-6);
    const sec = Math.round((mins - whole) * 60);
    setDuration(whole);
    setSecs(sec > 0 ? sec : "");
    setIntensity(w?.intensity ?? t?.intensity ?? "moderate");
    // A workout being logged starts from the weights last used for each exercise; editing keeps what was saved.
    const base = structuredClone(w?.exercises ?? t?.exercises ?? [blankExercise()]);
    setExercises(w || asTemplate ? base : planSession(base, state.workouts, false));
  };

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const w = seed?.workout;
    setDate(w?.date ?? seed?.date ?? todayKey());
    setDistance(w?.distanceKm ?? "");
    setFloors(w?.floors ?? "");
    setSetting(w?.setting ?? "outdoors");
    setIncline(w?.inclinePct ?? "");
    setClimb(w?.climbM ?? "");
    setRunStyle(w?.runStyle ?? "steady");
    const lastRide = [...state.workouts].filter((x) => x.ride?.kind).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    setRideKind(w?.ride?.kind ?? (w ? "road" : lastRide?.ride?.kind ?? "road"));
    setRideClimb(w?.ride?.climbM ?? "");
    setWatts(w?.ride?.watts ?? "");
    setNp(w?.ride?.np ?? "");
    setAvgHr(w?.ride?.avgHr ?? "");
    const lastSwim = [...state.workouts].filter((x) => x.swim).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    setStroke(w?.swim?.stroke ?? lastSwim?.swim?.stroke ?? "crawl");
    // An older swim saved with only a distance reads as open water in metres.
    setWhere(w?.swim?.where ?? (w?.distanceKm && !w.swim ? "open" : lastSwim?.swim?.where ?? "pool"));
    setPoolM(w?.swim?.poolM ?? lastPool(state.workouts));
    setLengths(w?.swim?.lengths ?? "");
    setSwimSets(w?.swim?.sets ?? []);
    setOpenM(w?.distanceKm && w.swim?.where !== "pool" ? Math.round(w.distanceKm * 1000) : "");
    // An estimate isn't kept as typed: it's worked out again from the time and intensity.
    setKcalBurned(w?.kcalEstimated ? "" : w?.kcalBurned ?? "");
    setRest(w?.restSec ?? "");
    setDurationSet(!!w || !!seed?.minutes);
    setIntensitySet(!!w);
    setNotes(w?.notes ?? "");
    setSave(asTemplate);
    setSource(w || seed?.template ? "blank" : asTemplate ? "blank" : "prebuilt");
    load(w, seed?.template);
    if (seed?.category && !w) {
      setCategory(seed.category);
      if (seed.category === "Running") setIntensity("intense");
      if (seed.name) setName(seed.name);
      if (seed.minutes) setDuration(seed.minutes);
      setSource("blank");
      setExercises([]);
    }
  }, [open, seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const showDistance = DISTANCE_CATEGORIES.has(category) && !asTemplate;
  const swimming = category === "Swimming" && !asTemplate;
  const riding = category === "Cycling" && !asTemplate;
  const indoorRide = riding && isIndoorRide(rideKind);
  const ride: RideDetail | undefined = riding
    ? { kind: rideKind, ...(!indoorRide && typeof rideClimb === "number" && rideClimb > 0 ? { climbM: rideClimb } : {}), ...(typeof watts === "number" && watts > 0 ? { watts } : {}), ...(typeof np === "number" && np > 0 && typeof watts === "number" && watts > 0 ? { np } : {}), ...(typeof avgHr === "number" && avgHr > 0 ? { avgHr } : {}) }
    : undefined;
  // Sets, when given, set the distance: '10 × 100 m' is 1,000 m whatever the lengths field says.
  const setsM = swimming ? setsMetres(swimSets) : 0;
  const swimM = swimming ? (setsM || swimMetres({ where, poolM, lengths: typeof lengths === "number" ? lengths : undefined }, typeof openM === "number" ? openM : undefined)) : null;
  // Swims are entered in lengths or metres; everything else with a distance in km.
  const distanceKm = swimming ? (swimM ? swimM / 1000 : undefined) : riding && rideKind === "spin" ? undefined : showDistance && typeof distance === "number" ? distance : undefined;
  const cleanSets = swimSets.filter((x) => x.reps > 0 && x.metres > 0);
  const setLengthsN = setsM && where === "pool" && setsM % poolM === 0 ? setsM / poolM : undefined;
  const swim: SwimDetail | undefined = swimming
    ? { stroke, where, ...(where === "pool" ? { poolM, ...(setLengthsN ? { lengths: setLengthsN } : !setsM && typeof lengths === "number" && lengths > 0 ? { lengths } : {}) } : {}), ...(cleanSets.length ? { sets: cleanSets } : {}) }
    : undefined;
  /** Opened to log a swim, ride or class rather than a gym session. */
  const activity = !!seed?.category && !editing;
  const runWalk = isRunOrWalk(category) && !asTemplate;
  const weightKg = latestWeight(state) ?? 0;
  const totalMin = typeof duration === "number" ? duration + (showDistance && typeof secs === "number" ? Math.min(59, secs) / 60 : 0) : duration;
  // Weights: the time and effort the sets and rests point to, used until the person sets their own.
  const plan = !asTemplate && !editing && (STRENGTH_CATEGORIES.has(category) || exercises.some((e) => e.name.trim())) ? gymPlan(exercises, category, typeof rest === "number" && rest > 0 ? rest : undefined) : null;
  useEffect(() => {
    if (!plan) return;
    if (!durationSet) setDuration(plan.minutes);
    if (!intensitySet) setIntensity(plan.intensity);
  }, [plan?.minutes, plan?.intensity]); // eslint-disable-line react-hooks/exhaustive-deps
  const estimate = !asTemplate && typeof duration === "number"
    ? estimateWorkoutKcal({ category, intensity, swim, ride, durationMin: typeof totalMin === "number" ? totalMin : duration, distanceKm, inclinePct: runWalk && setting === "treadmill" && typeof incline === "number" ? incline : undefined, climbM: runWalk && setting === "outdoors" && typeof climb === "number" ? climb : undefined, runStyle: category === "Running" ? runStyle : undefined }, weightKg)
    : null;
  const fromWhat = runWalk
    ? `${typeof distance === "number" && distance > 0 ? "pace, " : ""}${setting === "treadmill" && incline ? "incline, " : climb ? "climb, " : ""}time`
    : swimming
      ? `stroke, ${stroke === "crawl" && distanceKm && !cleanSets.length ? "speed" : "effort"}, time`
      : riding
        ? ride?.watts
          ? "your average power and time, at a typical 22% efficiency"
          : (rideKind === "road" || rideKind === "commute") && distanceKm
            ? `speed${ride?.climbM ? ", climbing" : ""}, time`
            : "kind of ride, effort, time"
      : plan
        ? `${durationSet ? "your time" : "the time your sets take"} and ${intensitySet ? "the effort you chose" : `${plan.intensity} effort`} (${plan.summary})`
        : `${showDistance && typeof distance === "number" && distance > 0 && category === "Cycling" ? "speed, " : "intensity, "}time`;
  const pace = !swimming && !riding && showDistance && typeof distance === "number" && distance > 0 && typeof totalMin === "number" && totalMin > 0 ? totalMin / distance : null;
  const swimPace = swimM && typeof totalMin === "number" && totalMin > 0 ? formatSwimPace(totalMin, swimM) : null;
  const setEx = (i: number, fn: (e: ExerciseEntry) => ExerciseEntry) => setExercises((xs) => xs.map((x, j) => (j === i ? fn(x) : x)));
  const prebuilt = useMemo(() => PREBUILT.filter((w) => equipment === "all" || w.equipment === equipment), [equipment]);

  const found = useMemo(() => (query.trim() ? searchWorkouts(query, state.templates) : null), [query, state.templates]);
  const foundAny = !!found && (found.mine.length + found.ready.length + found.activities.length + found.exercises.length > 0);
  const startWith = (t: { name: string; category: string; intensity?: Intensity; exercises: ExerciseEntry[] }) => {
    load(undefined, { intensity: "moderate", ...t });
    setSource("blank");
    setQuery("");
  };

  const pick = (w: PrebuiltWorkout) => {
    // Bodyweight sessions are left as written; gym sessions are set to the person's experience and goal.
    const t = w.equipment === "none" ? { rows: w.exercises, note: "" } : tailorSession(w.exercises, state.profile, state.workouts);
    load(undefined, { name: w.name, category: w.category, intensity: w.intensity, exercises: fromPrebuilt({ ...w, exercises: t.rows }) }, sessionMinutes(t.rows, w.category));
    setSource("blank");
    toast(t.note ? `${w.name} loaded. ${t.note}` : `${w.name} loaded. Add your weights, then save.`);
  };

  const submit = () => {
    const cleaned = exercises
      .filter((e) => e.name.trim())
      .map((e) => ({ name: e.name.trim(), sets: e.sets.filter((s) => s.reps > 0 || s.weightKg > 0) }));
    const template: WorkoutTemplate = { id: uid(), name: name.trim() || category, category, intensity, exercises: cleaned.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x })) })) };
    if (asTemplate) {
      if (!cleaned.length) return toast.error("Add at least one exercise");
      update((s) => ({ ...s, templates: [...s.templates, template] }));
      toast.success("Saved to My workouts");
      onOpenChange(false);
      return;
    }
    if (typeof duration !== "number" || duration <= 0) return toast.error("Add a duration");
    const workout: Workout = {
      id: seed?.workout?.id ?? uid(),
      date,
      category,
      name: name.trim() || category,
      durationMin: typeof totalMin === "number" ? Math.round(totalMin * 600) / 600 : duration,
      intensity,
      distanceKm,
      ...(swim ? { swim } : {}),
      ...(ride ? { ride } : {}),
      ...(category === "Stair climber" && typeof floors === "number" && floors > 0 ? { floors } : {}),
      ...(runWalk ? { setting, ...(setting === "treadmill" && typeof incline === "number" && incline > 0 ? { inclinePct: incline } : {}), ...(setting === "outdoors" && typeof climb === "number" && climb > 0 ? { climbM: climb } : {}) } : {}),
      ...(category === "Running" ? { runStyle } : {}),
      ...(typeof kcalBurned === "number" && kcalBurned > 0 ? { kcalBurned } : estimate ? { kcalBurned: estimate, kcalEstimated: true } : {}),
      restSec: typeof rest === "number" ? rest : undefined,
      exercises: cleaned,
      notes: notes.trim() || undefined,
    };
    update((s) => ({
      ...s,
      workouts: [...s.workouts.filter((w) => w.id !== workout.id), workout],
      templates: save && !s.templates.some((t) => t.name.toLowerCase() === template.name.toLowerCase()) ? [...s.templates, template] : s.templates,
    }));
    toast.success(editing ? "Workout updated" : "Workout logged");
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto h-[92dvh] max-w-md overflow-y-auto overscroll-contain rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>{asTemplate ? "New workout" : editing ? "Edit workout" : activity ? "Log an activity" : "Log a workout"}</SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-4 pb-6">
          {!editing && !asTemplate && !activity && (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 text-sm">
              {([
                ["prebuilt", "Ready-made"],
                ["mine", "My workouts"],
                ["blank", "Blank"],
              ] as const).map(([v, label]) => (
                <button key={v} className={`rounded-lg py-1.5 ${source === v ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`} onClick={() => setSource(v)}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {!editing && !asTemplate && !activity && source !== "blank" && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search workouts, activities or exercises"
                aria-label="Search workouts"
                className="pl-9 pr-9"
              />
              {query && (
                <button className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground" onClick={() => setQuery("")} aria-label="Clear search">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {found && source !== "blank" && !editing && !asTemplate && !activity && (
            <div className="space-y-4" data-testid="workout-search">
              {found.mine.length > 0 && (
                <section>
                  <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">My workouts</h3>
                  <ul className="space-y-2">
                    {found.mine.map((t) => (
                      <li key={t.id}>
                        <button onClick={() => { load(undefined, t); setSource("blank"); setQuery(""); }} className="w-full rounded-xl border bg-card p-3 text-left">
                          <div className="font-medium">{t.name}</div>
                          <div className="text-xs text-muted-foreground">{t.exercises.map((e) => e.name).join(", ")}</div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {found.activities.length > 0 && (
                <section>
                  <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Activities</h3>
                  <div className="flex flex-wrap gap-2">
                    {found.activities.map((c) => (
                      <Button key={c} variant="outline" size="sm" onClick={() => startWith({ name: "", category: c, exercises: STRENGTH_CATEGORIES.has(c) ? [blankExercise()] : [] })}>
                        {c}
                      </Button>
                    ))}
                  </div>
                </section>
              )}
              {found.ready.length > 0 && (
                <section>
                  <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Ready-made</h3>
                  <ul className="space-y-2">
                    {found.ready.map((w) => (
                      <li key={w.id}>
                        <button onClick={() => { pick(w); setQuery(""); }} className="w-full rounded-xl border bg-card p-3 text-left">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-medium">{w.name}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">about {sessionMinutes(w.exercises, w.category)} min</span>
                          </div>
                          <div className="text-xs text-muted-foreground">{EQUIPMENT_LABELS[w.equipment]} · {w.exercises.length} exercises · {w.intensity}</div>
                          <div className="mt-1 text-xs text-muted-foreground">{w.exercises.map((e) => e[0]).join(", ")}</div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {found.exercises.length > 0 && (
                <section>
                  <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Start with an exercise</h3>
                  <ul className="divide-y rounded-xl border bg-card">
                    {found.exercises.map((e) => (
                      <li key={e.name}>
                        <button
                          className="flex w-full items-baseline justify-between gap-2 px-3 py-2.5 text-left"
                          onClick={() => startWith({ name: "", category: e.equipment === "none" ? "Home workout" : "Weight training", exercises: [{ name: e.name, sets: Array.from({ length: 3 }, () => ({ reps: e.timed ? 30 : 10, weightKg: 0 })) }] })}
                        >
                          <span>{e.name}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{e.muscles}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {!foundAny && <p className="text-sm text-muted-foreground">Nothing matches '{query.trim()}'.</p>}
              <Button variant="outline" className="w-full" onClick={() => startWith({ name: query.trim().replace(/^./, (c) => c.toUpperCase()), category: "Weight training", exercises: [blankExercise()] })}>
                <Plus className="mr-1 h-4 w-4" />Start a blank workout called '{query.trim()}'
              </Button>
            </div>
          )}

          {source === "prebuilt" && !found && !editing && !asTemplate && (
            <div className="space-y-3">
              <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
                {(["all", "none", "dumbbells", "kettlebell", "barbell", "machine"] as const).map((e) => (
                  <button key={e} onClick={() => setEquipment(e)} className={`shrink-0 rounded-full border px-3 py-1 text-xs ${equipment === e ? "border-foreground bg-foreground text-background" : "bg-card"}`}>
                    {e === "all" ? "All" : EQUIPMENT_LABELS[e]}
                  </button>
                ))}
              </div>
              <ul className="space-y-2">
                {prebuilt.map((w) => (
                  <li key={w.id}>
                    <button onClick={() => pick(w)} className="w-full rounded-xl border bg-card p-3 text-left">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium">{w.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">about {sessionMinutes(w.exercises, w.category)} min</span>
                      </div>
                      <div className="text-xs text-muted-foreground">{EQUIPMENT_LABELS[w.equipment]} · {w.exercises.length} exercises · {w.intensity}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{w.exercises.map((e) => e[0]).join(", ")}</div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {source === "mine" && !found && !editing && !asTemplate && (
            state.templates.length ? (
              <ul className="space-y-2">
                {state.templates.map((t) => (
                  <li key={t.id}>
                    <button onClick={() => { load(undefined, t); setSource("blank"); }} className="w-full rounded-xl border bg-card p-3 text-left">
                      <div className="font-medium">{t.name}</div>
                      <div className="text-xs text-muted-foreground">{t.exercises.map((e) => e.name).join(", ")}</div>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No saved workouts yet. Tick 'Save to My workouts' when logging one, or build one from the Workouts tab.</p>
            )
          )}

          {source === "blank" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type">
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {WORKOUT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
                {!asTemplate && (
                  <Field label="Date">
                    <Input type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value || todayKey())} className="block w-full min-w-0 appearance-none" />
                  </Field>
                )}
              </div>
              <Field label={asTemplate ? "Name" : "Name (optional)"}>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={category === "Swimming" ? "e.g. Lunchtime swim" : category === "Cycling" ? "e.g. Sunday club ride" : "e.g. Upper body, Parkrun"} />
              </Field>
              {category === "Running" && !asTemplate && (
                <Field label="Kind of run">
                  <Choice columns={2} value={runStyle} onChange={(v) => { setRunStyle(v); setIntensity(RUN_STYLES.find((r) => r.value === v)!.intensity); }} options={RUN_STYLES.map((r) => ({ value: r.value, label: r.label }))} />
                </Field>
              )}
              {runWalk && (
                <div className="grid grid-cols-2 items-end gap-3">
                  <Field label="Where">
                    <Choice columns={2} value={setting} onChange={setSetting} options={[{ value: "outdoors", label: "Outdoors" }, { value: "treadmill", label: "Treadmill" }]} />
                  </Field>
                  {setting === "treadmill" ? (
                    <NumField label="Incline" value={incline} onChange={setIncline} suffix="%" step={0.5} />
                  ) : (
                    <NumField label="Climb (optional)" value={climb} onChange={setClimb} suffix="m" step={5} />
                  )}
                </div>
              )}
              {!asTemplate && (
                <div className="grid grid-cols-2 gap-3">
                  <NumField label="Duration" value={duration} onChange={(v) => { setDuration(v); setDurationSet(true); }} suffix="min" />
                  {showDistance && !(STRENGTH_CATEGORIES.has(category) || exercises.some((e) => e.name.trim())) && <NumField label="Seconds (optional)" value={secs} onChange={setSecs} suffix="sec" />}
                  {(STRENGTH_CATEGORIES.has(category) || exercises.some((e) => e.name.trim())) && <NumField label="Rest between sets" value={rest} onChange={setRest} suffix="sec" />}
                </div>
              )}
              {swimming && (
                <>
                  <Field label="Stroke">
                    <Choice columns={3} value={stroke} onChange={setStroke} options={STROKES} />
                  </Field>
                  <Field label="Where">
                    <Choice columns={2} value={where} onChange={setWhere} options={[{ value: "pool", label: "Pool" }, { value: "open", label: "Open water" }]} />
                  </Field>
                  {where === "pool" ? (
                    <>
                      <Field label="Pool length">
                        <Choice columns={4} value={String(poolM)} onChange={(v) => setPoolM(Number(v))} options={POOL_LENGTHS.map((m) => ({ value: String(m), label: `${m} m` }))} />
                      </Field>
                      <div className="grid grid-cols-2 items-end gap-3">
                        {swimSets.length ? <div className="pb-2 text-sm">{setLengthsN ? `${setLengthsN} lengths` : "From your sets"}</div> : <NumField label="Lengths" value={lengths} onChange={setLengths} suffix="lengths" />}
                        <div className="pb-2 text-sm text-muted-foreground">{swimM ? `${swimM.toLocaleString("en-GB")} m${swimPace ? ` · ${swimPace}` : ""}` : ""}</div>
                      </div>
                    </>
                  ) : (
                    <div className="grid grid-cols-2 items-end gap-3">
                      <NumField label="Distance" value={openM} onChange={setOpenM} suffix="m" step={50} />
                      <div className="pb-2 text-sm text-muted-foreground">{swimPace ?? ""}</div>
                    </div>
                  )}
                  <div className="space-y-2" data-testid="swim-sets">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">Sets and drills (optional)</span>
                      {swimSets.length > 0 && <span className="text-xs tabular-nums text-muted-foreground">{setsM.toLocaleString("en-GB")} m in sets</span>}
                    </div>
                    {swimSets.length > 0 && (
                      <div className="grid grid-cols-[3.5rem_auto_4.5rem_1fr_4.5rem_2rem] gap-1.5 text-[11px] text-muted-foreground" aria-hidden>
                        <span>Reps</span><span className="invisible">×</span><span>Metres</span><span>Kind</span><span>Rest (s)</span><span />
                      </div>
                    )}
                    {swimSets.map((st, i) => (
                      <div key={i} className="grid grid-cols-[3.5rem_auto_4.5rem_1fr_4.5rem_2rem] items-center gap-1.5 text-sm">
                        <Input type="number" inputMode="numeric" aria-label={`Set ${i + 1} reps`} value={st.reps || ""} onChange={(e) => setSwimSets((xs) => xs.map((x, j) => (j === i ? { ...x, reps: Number(e.target.value) || 0 } : x)))} className="h-9 px-2" />
                        <span className="text-muted-foreground">×</span>
                        <Input type="number" inputMode="numeric" aria-label={`Set ${i + 1} metres`} value={st.metres || ""} onChange={(e) => setSwimSets((xs) => xs.map((x, j) => (j === i ? { ...x, metres: Number(e.target.value) || 0 } : x)))} className="h-9 px-2" />
                        <select aria-label={`Set ${i + 1} kind`} value={st.kind} onChange={(e) => setSwimSets((xs) => xs.map((x, j) => (j === i ? { ...x, kind: e.target.value as SwimSet["kind"] } : x)))} className="h-9 rounded-md border bg-card px-1.5">
                          {SET_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                        </select>
                        <Input type="number" inputMode="numeric" aria-label={`Set ${i + 1} rest seconds`} placeholder="rest s" value={st.restSec || ""} onChange={(e) => setSwimSets((xs) => xs.map((x, j) => (j === i ? { ...x, restSec: Number(e.target.value) || undefined } : x)))} className="h-9 px-2" />
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Remove set ${i + 1}`} onClick={() => setSwimSets((xs) => xs.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    ))}
                    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
                      {SET_PRESETS.map((p) => (
                        <button key={`${p.reps}-${p.metres}-${p.kind}`} className="shrink-0 rounded-full border bg-card px-3 py-1 text-xs" onClick={() => setSwimSets((xs) => [...xs, { ...p }])}>
                          + {p.reps} × {p.metres}{p.kind === "swim" ? "" : ` ${p.kind}`}
                        </button>
                      ))}
                    </div>
                    {swimSets.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        The sets give the distance{where === "pool" && setsM && setsM % poolM ? `, though ${setsM.toLocaleString("en-GB")} m isn't a whole number of ${poolM} m lengths` : ""}. With rests in the time, pace is an average and calories come from stroke and effort rather than speed.
                        {setsRestMin(cleanSets) >= 1 ? ` About ${Math.round(setsRestMin(cleanSets))} min of it was rest.` : ""}
                      </p>
                    )}
                  </div>
                </>
              )}
              {riding && (
                <>
                  <Field label="Kind of ride">
                    <Choice columns={3} value={rideKind} onChange={setRideKind} options={RIDE_KINDS.map((k) => ({ value: k.value, label: k.label }))} />
                  </Field>
                  <div className="grid grid-cols-2 items-end gap-3">
                    {rideKind !== "spin" && <NumField label={indoorRide ? "Distance (optional)" : "Distance"} value={distance} onChange={setDistance} suffix="km" step={0.1} />}
                    {!indoorRide && <NumField label="Climb (optional)" value={rideClimb} onChange={setRideClimb} suffix="m" step={10} />}
                    {(rideKind === "road" || rideKind === "commute" || rideKind === "indoor") && <NumField label="Average power (optional)" value={watts} onChange={setWatts} suffix="W" step={5} />}
                    {(rideKind === "road" || rideKind === "commute" || rideKind === "indoor") && typeof watts === "number" && watts > 0 && <NumField label="Normalised power (optional)" value={np} onChange={setNp} suffix="W" step={5} />}
                    <NumField label="Average heart rate (optional)" value={avgHr} onChange={(v) => { setAvgHr(v); const e = typeof v === "number" && state.profile ? hrEffort(v, state.profile.age) : null; if (e && !intensitySet) setIntensity(e.intensity); }} suffix="bpm" />
                  </div>
                  {(() => {
                    const e = typeof avgHr === "number" && state.profile ? hrEffort(avgHr, state.profile.age) : null;
                    const vi = variability(typeof np === "number" ? np : undefined, typeof watts === "number" ? watts : undefined);
                    if (!e && !vi) return null;
                    return (
                      <p className="-mt-2 text-xs text-muted-foreground">
                        {e ? `${avgHr} bpm is about ${e.pct}% of your estimated maximum of ${e.max}, which is ${e.intensity === "intense" ? "vigorous" : e.intensity}. The maximum comes from your age and can be 10 beats or more out.` : ""}
                        {e && vi ? " " : ""}
                        {vi ? `Normalised power ${np} W against ${watts} W average: ${vi}.` : ""}
                      </p>
                    );
                  })()}
                  {typeof distance === "number" && distance > 0 && rideKind !== "spin" && typeof totalMin === "number" && totalMin > 0 && (
                    <p className="-mt-2 text-sm text-muted-foreground">
                      {(distance / (totalMin / 60)).toFixed(1)} km/h average
                      {!indoorRide && typeof rideClimb === "number" && rideClimb > 0 ? ` · ${Math.round(rideClimb / distance)} m a km, ${hilliness(distance, rideClimb)}` : ""}
                    </p>
                  )}
                </>
              )}
              {showDistance && !swimming && !riding && (
                <div className="grid grid-cols-2 items-end gap-3">
                  <NumField label="Distance" value={distance} onChange={setDistance} suffix="km" step={0.01} />
                  <div className="pb-2 text-sm text-muted-foreground">{pace ? `Pace ${formatPace(pace)}` : ""}</div>
                </div>
              )}
              {!asTemplate && (
                <div className="grid grid-cols-2 gap-3">
                  {category === "Stair climber" && <NumField label="Floors" value={floors} onChange={setFloors} suffix="floors" />}
                  <NumField label="Calories burned" value={kcalBurned} onChange={setKcalBurned} suffix="kcal" placeholder={estimate ? `About ${estimate.toLocaleString("en-GB")}` : undefined} />
                </div>
              )}
              {!asTemplate && estimate && kcalBurned === "" && (
                <p className="-mt-2 text-xs text-muted-foreground">
                  About {estimate.toLocaleString("en-GB")} kcal, estimated from {fromWhat}{ride?.watts ? "" : ` and your weight (${formatWeight(weightKg, state.profile?.weightUnit ?? "kg")})`}. Saved with the workout. Type your watch's figure to replace it.
                </p>
              )}
              {!asTemplate && typeof kcalBurned === "number" && kcalBurned > 0 && (
                <p className="-mt-2 text-xs text-muted-foreground">Calories from the machine or your watch are kept with the workout for your record. They aren't added to your food budget: machines tend to overestimate, and your target already allows for your activity level.</p>
              )}
              <Field label="Intensity">
                <Choice columns={3} value={intensity} onChange={(v: Intensity) => { setIntensity(v); setIntensitySet(true); }} options={[{ value: "light", label: "Light" }, { value: "moderate", label: "Moderate" }, { value: "intense", label: "Intense" }]} />
              </Field>
              {!asTemplate && <p className="-mt-2 text-xs text-muted-foreground">{swimming ? SWIM_EFFORT[intensity] : riding ? RIDE_EFFORT[intensity] : TALK_TEST[intensity]}</p>}

              {(asTemplate || STRENGTH_CATEGORIES.has(category) || exercises.some((e) => e.name.trim())) && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Exercises</span>
                  <Button variant="outline" size="sm" className="h-8" onClick={() => setExercises((x) => [...x, blankExercise()])}>
                    <Plus className="mr-1 h-3.5 w-3.5" />Exercise
                  </Button>
                </div>
                {!asTemplate && exercises.length === 0 && (
                  <p className="text-xs text-muted-foreground">Optional. Time and how hard it felt are enough to log the session; add exercises if you remember them.</p>
                )}
                {exercises.map((ex, i) => (
                  <ExerciseCard key={i} ex={ex} workouts={asTemplate ? [] : state.workouts} onChange={(fn) => setEx(i, fn)} onRemove={() => setExercises((xs) => xs.filter((_, j) => j !== i))} />
                ))}
              </div>
              )}

              {!asTemplate && (
                <Field label="Notes">
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="How did it feel?" />
                </Field>
              )}
              {!editing && !asTemplate && (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={save} onCheckedChange={(v) => setSave(!!v)} />
                  Save to My workouts
                </label>
              )}
              <Button className="w-full" size="lg" onClick={submit}>{asTemplate ? "Save to My workouts" : "Save workout"}</Button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** One exercise: name with library suggestions, how-to and drawing, and sets. */
function ExerciseCard({ ex, onChange, onRemove, workouts }: { ex: ExerciseEntry; onChange: (fn: (e: ExerciseEntry) => ExerciseEntry) => void; onRemove: () => void; workouts: Workout[] }) {
  // Picking an exercise with nothing entered yet copies last time's sets, as the starting point to change.
  const withLast = (x: ExerciseEntry, name: string): ExerciseEntry => {
    const last = lastTimeFor(workouts, name);
    const untouched = x.sets.every((st) => !st.weightKg);
    return last && untouched ? { ...x, name, sets: last.sets.map((st) => ({ ...st })) } : { ...x, name };
  };
  const [focused, setFocused] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const lib = findExercise(ex.name);
  const suggestions = focused && !lib ? suggestExercises(ex.name) : [];
  const unit = lib?.timed ? "sec" : "reps";

  return (
    <div className="rounded-xl border p-3">
      <div className="relative flex gap-2">
        <Input
          value={ex.name}
          placeholder="Exercise name, e.g. goblet squat"
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onChange={(e) => onChange((x) => ({ ...x, name: e.target.value }))}
          aria-label="Exercise name"
        />
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Remove exercise">
          <Trash2 className="h-4 w-4" />
        </Button>
        {suggestions.length > 0 && (
          <ul className="absolute left-0 right-10 top-full z-10 mt-1 divide-y rounded-xl border bg-popover shadow-lg" role="listbox">
            {suggestions.map((s) => (
              <li key={s.name}>
                <button role="option" aria-selected={false} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange((x) => withLast(x, s.name)); setFocused(false); }}>
                  {hasDemo(s.name) ? <ExerciseDemo name={s.name} animate={false} className="h-8 w-10 shrink-0" /> : <span className="h-8 w-10 shrink-0" />}
                  <span className="flex-1">
                    {s.name}
                    <span className="block text-[11px] text-muted-foreground">{EQUIPMENT_LABELS[s.equipment]} · {s.muscles}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {lib && (
        <div className="mt-2">
          <button className="flex items-center gap-1 text-xs text-muted-foreground" onClick={() => setHowTo((h) => !h)} aria-expanded={howTo}>
            {EQUIPMENT_LABELS[lib.equipment]} · {lib.muscles} · how to
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${howTo ? "rotate-180" : ""}`} />
          </button>
          {howTo && (
            <div className="mt-2 flex gap-3">
              {hasDemo(lib.name) && <ExerciseDemo name={lib.name} className="h-20 w-24 shrink-0 rounded-lg bg-muted/50" />}
              <p className="text-xs text-muted-foreground">{lib.instructions}</p>
            </div>
          )}
        </div>
      )}

      <div className="mt-2 space-y-1.5">
        {ex.sets.map((st, k) => (
          <div key={k} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2 text-sm">
            <span className="text-muted-foreground">{k + 1}</span>
            <div className="relative">
              <Input type="number" inputMode="numeric" value={st.reps || ""} onChange={(e) => onChange((x) => ({ ...x, sets: x.sets.map((y, m) => (m === k ? { ...y, reps: Number(e.target.value) || 0 } : y)) }))} className="h-9 pr-10" aria-label={`Set ${k + 1} ${unit}`} />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span>
            </div>
            <div className="relative">
              <Input type="number" inputMode="decimal" step={0.5} value={st.weightKg || ""} placeholder={lib?.equipment === "none" ? "—" : ""} onChange={(e) => onChange((x) => ({ ...x, sets: x.sets.map((y, m) => (m === k ? { ...y, weightKg: Number(e.target.value) || 0 } : y)) }))} className="h-9 pr-8" aria-label={`Set ${k + 1} weight`} />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">kg</span>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={ex.sets.length === 1} onClick={() => onChange((x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) }))} aria-label="Remove set">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => onChange((x) => ({ ...x, sets: [...x.sets, { ...(x.sets[x.sets.length - 1] ?? { reps: 10, weightKg: 0 }) }] }))}>
          <Plus className="mr-1 h-3 w-3" />Add set
        </Button>
      </div>
    </div>
  );
}
