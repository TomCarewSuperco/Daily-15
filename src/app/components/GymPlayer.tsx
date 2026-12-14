import { usePremium } from "../premium/PremiumProvider";
import { fmtClock } from "./RoutinePlayer";
import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Check, ChevronDown, Minus, Play, Plus, SkipForward, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayKey, uid } from "../calc";
import { ExerciseDemo } from "../demos/ExerciseDemo";
import { EQUIPMENT_LABELS, findExercise } from "../exercises";
import { cue, primeCue } from "../cue";
import { useWakeLock } from "../wakeLock";
import { useSessionStatus } from "../session";
import { describeLast, lastTimeFor, planSession, rememberedRests, rememberRest, REST_OPTIONS, restFor, suggestNext, gymSwaps, warmUpSets } from "../gym";
import { toast } from "../notify";
import { useDaily15 } from "../store";
import type { Feeling, ExerciseEntry, Intensity, Workout } from "../types";

export interface GymSession {
  name: string;
  category: string;
  intensity: Intensity;
  exercises: ExerciseEntry[];
  /** Offer to save to My workouts at the end (ready-made sessions). */
  offerSave?: boolean;
  /** Picking up a session that was interrupted. */
  resume?: InProgress;
}


/*
 * The session in progress is kept on the device after every change, so a phone
 * that locks between sets, or iOS closing the app, doesn't lose it. Cleared on
 * save or discard; offered for 12 hours.
 */
const IN_PROGRESS_KEY = "daily15:gym-in-progress";
const RESUME_HOURS = 12;

export interface InProgress {
  session: Omit<GymSession, "resume">;
  plan: ExerciseEntry[];
  done: boolean[][];
  ex: number;
  set: number;
  started: number;
  savedAt: number;
}

export function loadInProgress(): InProgress | null {
  try {
    const raw = localStorage.getItem(IN_PROGRESS_KEY);
    const v = raw ? (JSON.parse(raw) as InProgress) : null;
    return v && Date.now() - v.savedAt < RESUME_HOURS * 3600000 && v.done.flat().some(Boolean) ? v : null;
  } catch {
    return null;
  }
}

export function clearInProgress(): void {
  try {
    localStorage.removeItem(IN_PROGRESS_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** Guided gym session: one set at a time, weight and reps to confirm, rest timer between sets. */
/** A guided session's intensity is how it felt, not the label on the ready-made workout. */
const FEELING_INTENSITY: Record<Feeling, Intensity> = { easy: "light", right: "moderate", hard: "intense" };

const restLabel = (r: number) => (r === 0 ? "No rest" : r < 60 ? `${r} s` : `${r / 60} min`);

/** '3 sets: 5 × 60 kg' style summary of the sets done: '5 reps, 5 reps' or '30 sec' or '5 × 60 kg'. */
function setSummary(name: string, sets: { reps: number; weightKg: number }[]): string {
  const timed = findExercise(name)?.timed;
  return sets.map((x) => (timed ? `${x.reps} sec` : x.weightKg ? `${x.reps} × ${x.weightKg} kg` : `${x.reps} reps`)).join(", ");
}

export function GymPlayer({ session, onClose, minimised = false, onMinimise }: { session: GymSession; onClose: () => void; minimised?: boolean; onMinimise?: () => void }) {
  const { state, update } = useDaily15();
  // Without the progression feature, start from last time's weight rather than silently adding to it.
  const { premium } = usePremium();
  const r = session.resume;
  const [plan, setPlan] = useState<ExerciseEntry[]>(() => r?.plan ?? planSession(session.exercises, state.workouts, premium));
  const [done, setDone] = useState<boolean[][]>(() => r?.done ?? session.exercises.map((e) => e.sets.map(() => false)));
  const [ex, setEx] = useState(r?.ex ?? 0);
  const [set, setSet] = useState(r?.set ?? 0);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  // Rest is per exercise: the one just done decides how long to rest, and a change is remembered for next time.
  const [rests, setRests] = useState<Record<string, number>>(() => rememberedRests());
  const [restAfter, setRestAfter] = useState<{ name: string; started: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [finished, setFinished] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  // A warm-up comes first on a fresh session; a resumed one goes straight back to the sets.
  const [warming, setWarming] = useState(!r);
  const started = useRef(r?.started ?? Date.now());
  useWakeLock();
  useEffect(() => {
    try {
      const { resume: _r, ...plain } = session;
      const v: InProgress = { session: plain, plan, done, ex, set, started: started.current, savedAt: Date.now() };
      localStorage.setItem(IN_PROGRESS_KEY, JSON.stringify(v));
    } catch {
      /* storage unavailable: the session still works, it just can't be resumed */
    }
  }, [session, plan, done, ex, set]);
  const close = () => {
    clearInProgress();
    onClose();
  };
  const [targets, setTargets] = useState<number[][]>(() => session.exercises.map((e) => e.sets.map((x) => x.reps)));
  const [swapOpen, setSwapOpen] = useState(false);
  // Swap the current exercise for another that works the same muscles. Sets already done stay as they were.
  const swapTo = (name: string) => {
    const timed = !!findExercise(name)?.timed;
    const wasTimed = !!findExercise(plan[ex].name)?.timed;
    const reps = (r: number) => (timed === wasTimed ? r : timed ? 30 : 10);
    const fresh = planSession([{ name, sets: plan[ex].sets.map((x) => ({ reps: reps(x.reps), weightKg: 0 })) }], state.workouts, premium)[0];
    setPlan((p) => p.map((e, i) => (i === ex ? { name, sets: e.sets.map((x, j) => (done[i][j] ? x : fresh.sets[j])) } : e)));
    setTargets((t) => t.map((row, i) => (i === ex ? row.map(reps) : row)));
    setSwapOpen(false);
  };

  // Drop focus from any text box so iOS has less to offer to 'undo' when the phone moves.
  useEffect(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);
  useEffect(() => {
    if (minimised) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [minimised]);

  // Wall-clock timer so it keeps time if the phone locks or the app goes to the background.
  const [holdStart, setHoldStart] = useState<number | null>(null);
  const [holdSignalled, setHoldSignalled] = useState(false);
  useEffect(() => {
    if (!restUntil && !holdStart) return;
    const tickNow = () => setNow(Date.now());
    const id = window.setInterval(tickNow, 250);
    document.addEventListener("visibilitychange", tickNow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tickNow);
    };
  }, [restUntil, holdStart]);
  const restLeft = restUntil ? Math.max(0, Math.ceil((restUntil - now) / 1000)) : 0;
  useEffect(() => {
    if (restUntil && restLeft === 0) {
      setRestUntil(null);
      cue();
    }
  }, [restLeft, restUntil]);

  // What the minimised bar shows.
  const setStatus = useSessionStatus();
  const doneCount = done.flat().filter(Boolean).length;
  useEffect(() => {
    const total = done.flat().length;
    setStatus(restUntil ? `Rest ${Math.floor(restLeft / 60)}:${String(restLeft % 60).padStart(2, "0")} · next ${plan[ex]?.name ?? ""}` : `${plan[ex]?.name ?? ""} · set ${Math.min(total, doneCount + 1)} of ${total}`);
  }, [restUntil, restLeft, ex, plan, doneCount, done, setStatus]);

  // Hold timer for timed exercises such as the plank: counts down the target, signals, then counts on.

  const held = holdStart ? Math.floor((now - holdStart) / 1000) : 0;
  const holdTarget = plan[ex]?.sets[set]?.reps ?? 0;
  useEffect(() => {
    if (holdStart && !holdSignalled && holdTarget > 0 && held >= holdTarget) {
      setHoldSignalled(true);
      cue();
    }
  }, [held, holdStart, holdSignalled, holdTarget]);
  // A new set starts with the timer stopped.
  useEffect(() => {
    setHoldStart(null);
    setHoldSignalled(false);
  }, [ex, set]);

  // Nothing to run (a saved workout with no exercises), or a resumed session that no longer lines up.
  const current = plan[ex] as ExerciseEntry | undefined;
  useEffect(() => {
    if (!current) {
      clearInProgress();
      toast.error("That workout has no exercises to run.");
      onClose();
    }
  }, [current, onClose]);
  if (!current || !done[ex] || !targets[ex]) return null;
  const lib = findExercise(current.name);
  const last = lastTimeFor(state.workouts, current.name);
  const suggestion = suggestNext(current.name, targets[ex][set] ?? 0, last);
  const unit = lib?.timed ? "sec" : "reps";
  const setVal = (key: "reps" | "weightKg", v: number) =>
    setPlan((p) => p.map((e, i) => (i !== ex ? e : { ...e, sets: e.sets.map((s, j) => (j === set ? { ...s, [key]: Math.max(0, v) } : key === "weightKg" && j > set && !done[i][j] ? { ...s, weightKg: Math.max(0, v) } : s)) })));

  const next = () => {
    const d = done.map((r) => [...r]);
    d[ex][set] = true;
    setDone(d);
    // Next unfinished set, moving through exercises in order.
    for (let i = ex; i < plan.length; i++) {
      for (let j = i === ex ? set + 1 : 0; j < plan[i].sets.length; j++) {
        if (!d[i][j]) {
          // A new exercise with no weight yet (never done before) starts from the weight just used,
          // when it's the same kind of equipment: the bar from squats is still loaded for rows.
          const used = plan[ex].sets[set].weightKg;
          const sameKit = findExercise(plan[i].name)?.equipment === findExercise(plan[ex].name)?.equipment;
          if (i !== ex && used > 0 && sameKit && plan[i].sets.every((st) => !st.weightKg)) {
            setPlan((p) => p.map((e, k) => (k === i ? { ...e, sets: e.sets.map((st) => ({ ...st, weightKg: used })) } : e)));
          }
          setEx(i);
          setSet(j);
          const doneName = plan[ex].name;
          const restSecs = restFor(doneName, rests);
          setRestAfter({ name: doneName, started: Date.now() });
          // 'No rest' goes straight to the next set.
          setRestUntil(restSecs > 0 ? Date.now() + restSecs * 1000 : null);
          setNow(Date.now());
          return;
        }
      }
    }
    setFinished(true);
  };

  const save = (asTemplate: boolean) => {
    const exercises = plan
      .map((e, i) => ({ name: e.name, sets: e.sets.filter((_, j) => done[i][j]) }))
      .filter((e) => e.sets.length);
    if (!exercises.length) {
      close();
      return;
    }
    const minutes = Math.max(1, Math.round((Date.now() - started.current) / 60000));
    const workout: Workout = { id: uid(), date: todayKey(), category: session.category, name: session.name, durationMin: minutes, intensity: feeling ? FEELING_INTENSITY[feeling] : "moderate", restSec: restFor(plan[0]?.name ?? "", rests), exercises, ...(feeling ? { feeling } : { unrated: true }) };
    update((s) => ({
      ...s,
      workouts: [...s.workouts, workout],
      templates: asTemplate && !s.templates.some((t) => t.name.toLowerCase() === session.name.toLowerCase()) ? [...s.templates, { id: uid(), name: session.name, category: session.category, intensity: session.intensity, exercises: session.exercises }] : s.templates,
    }));
    toast.success(`${session.name} logged: ${minutes} min`);
    close();
  };

  const totalSets = done.flat().length;
  const doneSets = done.flat().filter(Boolean).length;

  if (finished) {
    return (
      <div className="fixed inset-0 z-50 mx-auto flex h-[100dvh] max-w-md flex-col overflow-y-auto bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Done</p>
        <h2 className="mt-2 text-4xl leading-tight">{session.name}</h2>
        <p className="mt-2 text-muted-foreground">{doneSets} {doneSets === 1 ? "set" : "sets"} in {Math.max(1, Math.round((Date.now() - started.current) / 60000))} minutes.</p>
        <ul className="mt-6 space-y-1 text-sm">
          {plan.map((e, i) => (
            <li key={e.name + i} className="flex justify-between">
              <span>{e.name}</span>
              <span className="tabular-nums text-muted-foreground">{setSummary(e.name, e.sets.filter((_, j) => done[i][j])) || "skipped"}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <p className="text-sm font-medium">How did that feel?</p>
          <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="How did that feel?">
            {(["easy", "right", "hard"] as Feeling[]).map((f) => (
              <button
                key={f}
                role="radio"
                aria-checked={feeling === f}
                onClick={() => setFeeling(f)}
                className={`rounded-xl border py-2 text-sm ${feeling === f ? "border-foreground bg-foreground text-background" : "bg-card"}`}
              >
                {f === "easy" ? "Easy" : f === "right" ? "About right" : "Hard"}
              </button>
            ))}
          </div>
          {feeling && (
            <p className="mt-2 text-xs text-muted-foreground">
              {feeling === "hard" ? "Next time, the weights stay the same." : "Next time, weights go up where you hit every rep."}
            </p>
          )}
        </div>
        <p className="mt-6 rounded-xl bg-muted p-3 text-sm">
          Cool down: three to five minutes of easy walking or cycling, then stretch if it feels good. It won't stop soreness, but it helps you wind down.
        </p>
        <p className="mt-3 rounded-xl bg-muted p-3 text-sm">
          Protein next: a meal or snack with 20 to 40 g in the next few hours helps your muscles repair. Your total for the day matters most.
        </p>
        <div className="mt-auto grid gap-2 pt-6">
          {session.offerSave && <Button size="lg" variant="outline" onClick={() => save(true)}>Save and add to My workouts</Button>}
          <Button size="lg" onClick={() => save(false)}>Save workout</Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => { setConfirmDiscard(false); setFinished(false); }}>Back to workout</Button>
            {/* Two taps, so a stray tap doesn't lose the session. */}
            <Button variant="ghost" className={confirmDiscard ? "text-destructive" : ""} onClick={() => (confirmDiscard ? close() : setConfirmDiscard(true))}>
              {confirmDiscard ? "Tap again to discard" : "Discard"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (warming) {
    // Best practice: 5 to 10 minutes of general warm-up, then lighter sets of the first lift.
    const firstHeavy = plan.find((e) => findExercise(e.name)?.equipment !== "none" && e.sets[0]?.weightKg > 0);
    const ramps = firstHeavy ? warmUpSets(firstHeavy.name, firstHeavy.sets[0].weightKg) : [];
    return (
      <div className="fixed inset-0 z-50 mx-auto flex h-[100dvh] max-w-md flex-col overflow-y-auto bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Warm up first</p>
        <h2 className="mt-2 text-4xl leading-tight">{session.name}</h2>
        <ol className="mt-6 space-y-4 text-sm">
          <li>
            <p className="font-medium">1. Five minutes of easy cardio</p>
            <p className="text-muted-foreground">Bike, rower, cross-trainer or a brisk walk. Enough to feel warm, not tired.</p>
          </li>
          <li>
            <p className="font-medium">2. Move through today's lifts</p>
            <p className="text-muted-foreground">Ten bodyweight squats, ten hip hinges, ten arm circles each way and ten slow lunges. Keep moving; save long stretches for afterwards.</p>
          </li>
          <li>
            <p className="font-medium">3. {firstHeavy ? `Lighter sets of ${firstHeavy.name.toLowerCase()}` : "A lighter set of your first exercise"}</p>
            {ramps.length ? (
              <ul className="mt-1 space-y-0.5 tabular-nums text-muted-foreground">{ramps.map((x) => <li key={x}>{x}</li>)}</ul>
            ) : (
              <p className="text-muted-foreground">One easy set before your working sets.</p>
            )}
            <p className="text-muted-foreground">These don't count towards your sets.</p>
          </li>
        </ol>
        <div className="mt-auto grid gap-2 pt-6">
          <Button size="lg" onClick={() => setWarming(false)}>I'm warm: start the workout</Button>
          <Button variant="ghost" onClick={() => setWarming(false)}>Skip warm-up</Button>
          <Button variant="ghost" onClick={close}>Cancel</Button>
        </div>
      </div>
    );
  }

  const s = current.sets[set];
  const mm = Math.floor(restLeft / 60);
  const ss = String(restLeft % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 z-50 mx-auto flex h-[100dvh] max-w-md flex-col bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => (doneSets ? setFinished(true) : close())} aria-label={doneSets ? "Finish early" : "Close"}>
          <X className="h-5 w-5" />
        </Button>
        <span className="text-sm text-muted-foreground">
          {session.name} · set {doneSets + 1} of {totalSets} · <span className="tabular-nums" aria-label="Time so far">{fmtClock(Math.floor((now - started.current) / 1000))}</span>
        </span>
        <Button variant="ghost" size="icon" onClick={onMinimise} aria-label="Minimise" disabled={!onMinimise}>
          <ChevronDown className="h-5 w-5" />
        </Button>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full bg-foreground transition-all" style={{ width: `${(doneSets / totalSets) * 100}%` }} />
      </div>

      {restUntil ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Rest</p>
          <div className="mt-2 text-7xl font-semibold tabular-nums" aria-live="polite">{mm}:{ss}</div>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" onClick={() => setRestUntil((u) => (u ? Math.max(Date.now(), u - 15000) : u))}>−15 s</Button>
            <Button variant="outline" onClick={() => setRestUntil((u) => (u ? u + 15000 : u))}>+15 s</Button>
            <Button onClick={() => setRestUntil(null)}>
              <SkipForward className="mr-1.5 h-4 w-4" />Skip
            </Button>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">Next: {current.name}, set {set + 1} of {current.sets.length}</p>
          {restAfter && (
            <label className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              Rest after {restAfter.name.toLowerCase()}
              <select
                className="rounded-md border bg-card px-2 py-1"
                value={restFor(restAfter.name, rests)}
                onChange={(e) => {
                  const secs = Number(e.target.value);
                  rememberRest(restAfter.name, secs);
                  setRests(rememberedRests());
                  setRestUntil(restAfter.started + secs * 1000);
                }}
              >
                {REST_OPTIONS.map((r) => <option key={r} value={r}>{restLabel(r)}</option>)}
              </select>
            </label>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-y-auto py-4">
          {lib && <ExerciseDemo key={current.name} name={current.name} className="mx-auto h-32 w-auto max-w-full" />}
          <p className="text-sm text-muted-foreground">Set {set + 1} of {current.sets.length} · target {targets[ex][set]} {unit}</p>
          <h2 className="mt-1 text-4xl leading-tight">{current.name}</h2>
          {lib && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{lib.instructions}</p>}
          {gymSwaps(current.name).length > 0 && (
            <div className="mt-3">
              <button className="flex items-center gap-1.5 text-sm underline underline-offset-2" onClick={() => setSwapOpen((o) => !o)} aria-expanded={swapOpen}>
                <ArrowLeftRight className="h-3.5 w-3.5" />Swap this exercise
              </button>
              {swapOpen && (
                <div className="mt-2 flex flex-wrap gap-1.5" role="list" aria-label="Swap for">
                  {gymSwaps(current.name).map((o) => (
                    <button key={o.name} role="listitem" className="rounded-full border bg-card px-3 py-1.5 text-left text-sm" onClick={() => swapTo(o.name)}>
                      {o.name} <span className="text-muted-foreground">· {o.equipment === "none" ? "no kit" : EQUIPMENT_LABELS[o.equipment as keyof typeof EQUIPMENT_LABELS].toLowerCase()}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {last && (
            <p className="mt-3 rounded-lg bg-muted p-2.5 text-sm">
              Last time: {describeLast(last)}
              {suggestion && premium && <span className="block text-muted-foreground">{suggestion.note}</span>}
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-4">
            <Stepper label={unit === "sec" ? "Seconds" : "Reps"} value={s.reps} step={1} onChange={(v) => setVal("reps", v)} />
            {lib?.equipment !== "none" && <Stepper label="Weight (kg)" value={s.weightKg} step={lib?.equipment === "barbell" ? 2.5 : lib?.equipment === "machine" ? 5 : 1} onChange={(v) => setVal("weightKg", v)} />}
          </div>
          {unit === "sec" && (
            <div className="mt-6 rounded-2xl bg-muted p-4 text-center" aria-live="polite">
              {holdStart ? (
                <>
                  <div className={`text-6xl font-semibold tabular-nums ${held >= s.reps ? "text-[hsl(var(--d15-done))]" : ""}`}>
                    {held < s.reps ? `${Math.floor((s.reps - held) / 60)}:${String((s.reps - held) % 60).padStart(2, "0")}` : `+${held - s.reps}s`}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{held < s.reps ? `Hold for ${s.reps} seconds` : `Target done. Held ${held} seconds.`}</p>
                  <Button variant="outline" className="mt-3" onClick={() => { setVal("reps", Math.max(1, held)); setHoldStart(null); }}>Stop at {held} s</Button>
                </>
              ) : (
                <Button size="lg" variant="outline" className="w-full" onClick={() => { primeCue(); setHoldSignalled(false); setNow(Date.now()); setHoldStart(Date.now()); }}>
                  <Play className="mr-1.5 h-4 w-4" />Start {s.reps}-second timer
                </Button>
              )}
            </div>
          )}
          <label className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            Rest after each set
            <select
              className="rounded-md border bg-card px-2 py-1"
              aria-label="Rest after each set"
              value={restFor(current.name, rests)}
              onChange={(e) => {
                rememberRest(current.name, Number(e.target.value));
                setRests(rememberedRests());
              }}
            >
              {REST_OPTIONS.map((r) => <option key={r} value={r}>{restLabel(r)}</option>)}
            </select>
          </label>
        </div>
      )}

      {!restUntil && (
        <div className="grid gap-2">
          <Button size="lg" onClick={() => { if (holdStart) { setVal("reps", Math.max(1, held)); setHoldStart(null); } next(); }}>
            <Check className="mr-1.5 h-4 w-4" />Done set
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { const d = done.map((r) => [...r]); d[ex] = d[ex].map(() => false); setDone(d); const nextEx = ex + 1 < plan.length ? ex + 1 : ex; if (nextEx === ex) setFinished(true); else { setEx(nextEx); setSet(0); } }}>
            Skip this exercise
          </Button>
        </div>
      )}
    </div>
  );
}

function Stepper({ label, value, step, onChange }: { label: string; value: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 flex items-center justify-between gap-1">
        <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 rounded-full" onClick={() => onChange(Math.round((value - step) * 10) / 10)} aria-label={`Less ${label}`}>
          <Minus className="h-4 w-4" />
        </Button>
        <Input type="number" inputMode="decimal" value={value || ""} placeholder="0" onChange={(e) => onChange(Number(e.target.value) || 0)} className="h-11 border-0 bg-transparent px-0 text-center text-2xl font-semibold tabular-nums shadow-none focus-visible:ring-0" aria-label={label} />
        <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 rounded-full" onClick={() => onChange(Math.round((value + step) * 10) / 10)} aria-label={`More ${label}`}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
