import { usePremium } from "../premium/PremiumProvider";
import { fmtClock } from "./RoutinePlayer";
import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Check, ChevronDown, Play, Plus, SkipForward, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { latestWeight, todayKey, uid } from "../calc";
import { ExerciseDemo } from "../demos/ExerciseDemo";
import { EQUIPMENT_LABELS, findExercise } from "../exercises";
import { cue, primeCue } from "../cue";
import { useWakeLock } from "../wakeLock";
import { useSessionStatus } from "../session";
import { startingWeight } from "../gymExtras";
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
  const guess = (name: string) => startingWeight(name, state.profile, latestWeight(state));
  const [plan, setPlan] = useState<ExerciseEntry[]>(() => r?.plan ?? planSession(session.exercises, state.workouts, premium, guess));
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
  const [swapOpen, setSwapOpen] = useState<number | null>(null);
  // How-to panels: open to start with for exercises never done before.
  const [howTo, setHowTo] = useState<Set<number>>(() => new Set(session.exercises.flatMap((e, i) => (lastTimeFor(state.workouts, e.name) ? [] : [i]))));
  const cards = useRef<(HTMLElement | null)[]>([]);
  // Moving on to another exercise brings its card into view.
  useEffect(() => {
    cards.current[ex]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [ex]);
  // Swap the current exercise for another that works the same muscles. Sets already done stay as they were.
  const swapTo = (i: number, name: string) => {
    const timed = !!findExercise(name)?.timed;
    const wasTimed = !!findExercise(plan[i].name)?.timed;
    const reps = (r: number) => (timed === wasTimed ? r : timed ? 30 : 10);
    const fresh = planSession([{ name, sets: plan[i].sets.map((x) => ({ reps: reps(x.reps), weightKg: 0 })) }], state.workouts, premium, guess)[0];
    setPlan((p) => p.map((e, k) => (k === i ? { name, sets: e.sets.map((x, j) => (done[k][j] ? x : fresh.sets[j])) } : e)));
    setTargets((t) => t.map((row, k) => (k === i ? row.map(reps) : row)));
    setSwapOpen(null);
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
  // A new set starts with the timer stopped, unless the move was to start its timer.
  const keepHold = useRef(false);
  useEffect(() => {
    if (keepHold.current) {
      keepHold.current = false;
      return;
    }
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
  const last = lastTimeFor(state.workouts, current.name);
  const suggestion = suggestNext(current.name, targets[ex][set] ?? 0, last);
  /** Change one set. A new weight also fills the later sets of that exercise not yet done. */
  const setValAt = (i: number, j: number, key: "reps" | "weightKg", v: number) =>
    setPlan((p) => p.map((e, k) => (k !== i ? e : { ...e, sets: e.sets.map((st, m) => (m === j ? { ...st, [key]: Math.max(0, v) } : key === "weightKg" && m > j && !done[k][m] ? { ...st, weightKg: Math.max(0, v) } : st)) })));
  const setVal = (key: "reps" | "weightKg", v: number) => setValAt(ex, set, key, v);

  /** The first set not yet done, starting after (i, j) and wrapping round to the top. */
  const nextOpen = (d: boolean[][], i: number, j: number): [number, number] | null => {
    const order: [number, number][] = [];
    plan.forEach((e, k) => e.sets.forEach((_, m) => order.push([k, m])));
    const at = order.findIndex(([k, m]) => k === i && m === j);
    for (let n = 1; n <= order.length; n++) {
      const [k, m] = order[(at + n) % order.length];
      if (!d[k]?.[m]) return [k, m];
    }
    return null;
  };

  /** Tick a set done, or untick it. Ticking starts the rest timer and moves on to the next set. */
  const tick = (i: number, j: number) => {
    const d = done.map((r) => [...r]);
    if (d[i][j]) {
      d[i][j] = false;
      setDone(d);
      setEx(i);
      setSet(j);
      return;
    }
    if (holdStart && i === ex && j === set) {
      setValAt(i, j, "reps", Math.max(1, held));
      setHoldStart(null);
    }
    d[i][j] = true;
    setDone(d);
    const nxt = nextOpen(d, i, j);
    if (nxt) {
      const [k, m] = nxt;
      // A new exercise with no weight yet starts from the weight just used, on the same kind of kit:
      // the bar from squats is still loaded for rows.
      const used = plan[i].sets[j].weightKg;
      const sameKit = findExercise(plan[k].name)?.equipment === findExercise(plan[i].name)?.equipment;
      if (k !== i && used > 0 && sameKit && plan[k].sets.every((st) => !st.weightKg)) {
        setPlan((p) => p.map((e, n) => (n === k ? { ...e, sets: e.sets.map((st) => ({ ...st, weightKg: used })) } : e)));
      }
      setEx(k);
      setSet(m);
    }
    const restSecs = nxt ? restFor(plan[i].name, rests) : 0;
    setRestAfter({ name: plan[i].name, started: Date.now() });
    // 'No rest' goes straight on.
    setRestUntil(restSecs > 0 ? Date.now() + restSecs * 1000 : null);
    setNow(Date.now());
  };

  const addSet = (i: number) => {
    const lastSet = plan[i].sets[plan[i].sets.length - 1] ?? { reps: 10, weightKg: 0 };
    setPlan((p) => p.map((e, k) => (k === i ? { ...e, sets: [...e.sets, { ...lastSet }] } : e)));
    setDone((d) => d.map((r, k) => (k === i ? [...r, false] : r)));
    setTargets((t) => t.map((r, k) => (k === i ? [...r, lastSet.reps] : r)));
    if (done[ex]?.[set]) {
      setEx(i);
      setSet(plan[i].sets.length);
    }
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
  const fmtSet = (x: { reps: number; weightKg: number }, timed: boolean) => (timed ? `${x.reps} s` : x.weightKg ? `${x.reps} × ${x.weightKg}` : `${x.reps}`);
  const toggleHowTo = (i: number) => setHowTo((h) => { const n = new Set(h); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  return (
    <div className="fixed inset-0 z-50 mx-auto flex h-[100dvh] max-w-md flex-col bg-background pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between px-3">
        <Button variant="ghost" size="icon" onClick={() => (doneSets ? setFinished(true) : close())} aria-label={doneSets ? "Finish early" : "Close"}>
          <X className="h-5 w-5" />
        </Button>
        <span className="min-w-0 truncate text-sm text-muted-foreground">
          {session.name} · {doneSets} of {totalSets} sets · <span className="tabular-nums" aria-label="Time so far">{fmtClock(Math.floor((now - started.current) / 1000))}</span>
        </span>
        <Button variant="ghost" size="icon" onClick={onMinimise} aria-label="Minimise" disabled={!onMinimise}>
          <ChevronDown className="h-5 w-5" />
        </Button>
      </div>
      <div className="mx-5 mt-2 h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full bg-foreground transition-all" style={{ width: `${(doneSets / totalSets) * 100}%` }} />
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {plan.map((e, i) => {
          const info = findExercise(e.name);
          const timed = !!info?.timed;
          const weighted = info?.equipment !== "none";
          const prev = lastTimeFor(state.workouts, e.name);
          const sug = i === ex ? suggestion : null;
          const allDone = done[i].length > 0 && done[i].every(Boolean);
          const swaps = gymSwaps(e.name);
          return (
            <section key={i} ref={(el) => { cards.current[i] = el; }} aria-label={e.name} className={`rounded-2xl border bg-card p-3 ${i === ex && !allDone ? "border-primary shadow-sm" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-xl leading-tight">{e.name}</h2>
                <button className="shrink-0 rounded-full border px-2.5 py-1 text-xs" onClick={() => toggleHowTo(i)} aria-expanded={howTo.has(i)}>
                  {howTo.has(i) ? "Hide" : "How to"}
                </button>
              </div>
              {prev ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Last time: {describeLast(prev)}
                  {sug && premium && <span className="block">{sug.note}</span>}
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  {guess(e.name)
                    ? `First time: ${guess(e.name)} kg is a starting guess from your weight and experience. Go up if the last reps feel easy, down if your form slips.`
                    : "First time: pick a weight you could lift a few more times."}
                </p>
              )}
              {howTo.has(i) && (
                <div className="mt-2 rounded-xl bg-muted p-2.5">
                  {info && <ExerciseDemo name={e.name} className="mx-auto h-24 w-auto max-w-full" />}
                  {info && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{info.instructions}</p>}
                  <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    Rest after each set
                    <select
                      className="rounded-md border bg-card px-2 py-1"
                      aria-label={i === ex ? "Rest after each set" : `${e.name}: rest between sets`}
                      value={restFor(e.name, rests)}
                      onChange={(ev) => {
                        rememberRest(e.name, Number(ev.target.value));
                        setRests(rememberedRests());
                      }}
                    >
                      {REST_OPTIONS.map((r) => <option key={r} value={r}>{restLabel(r)}</option>)}
                    </select>
                  </label>
                </div>
              )}
              {swaps.length > 0 && !done[i].some(Boolean) && (
                <div className="mt-2">
                  <button className="flex items-center gap-1.5 text-xs underline underline-offset-2" onClick={() => setSwapOpen((o) => (o === i ? null : i))} aria-expanded={swapOpen === i}>
                    <ArrowLeftRight className="h-3 w-3" />{i === ex ? "Swap this exercise" : `Swap ${e.name.toLowerCase()}`}
                  </button>
                  {swapOpen === i && (
                    <div className="mt-2 flex flex-wrap gap-1.5" role="list" aria-label="Swap for">
                      {swaps.map((o) => (
                        <button key={o.name} role="listitem" className="rounded-full border bg-card px-3 py-1.5 text-left text-sm" onClick={() => swapTo(i, o.name)}>
                          {o.name} <span className="text-muted-foreground">· {o.equipment === "none" ? "no kit" : EQUIPMENT_LABELS[o.equipment as keyof typeof EQUIPMENT_LABELS].toLowerCase()}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3 grid grid-cols-[1.75rem_1fr_4.5rem_3.75rem_2.75rem] items-center gap-x-2 gap-y-1.5 text-sm" role="table" aria-label={`${e.name} sets`}>
                <span className="text-xs text-muted-foreground" role="columnheader">Set</span>
                <span className="text-xs text-muted-foreground" role="columnheader">Last time</span>
                <span className="text-center text-xs text-muted-foreground" role="columnheader">{weighted ? "kg" : ""}</span>
                <span className="text-center text-xs text-muted-foreground" role="columnheader">{timed ? "Sec" : "Reps"}</span>
                <span role="columnheader" />
                {e.sets.map((x, j) => {
                  const isDone = done[i][j];
                  const isNext = i === ex && j === set && !isDone;
                  const p = prev?.sets[Math.min(j, prev.sets.length - 1)];
                  const here = i === ex && j === set;
                  const tint = isDone ? "bg-[hsl(var(--d15-done)/0.12)]" : isNext ? "bg-muted" : "";
                  return (
                    <div key={j} role="row" className={`col-span-5 grid grid-cols-subgrid items-center rounded-lg py-1 ${tint}`}>
                      <span className="pl-1 tabular-nums font-medium">{j + 1}</span>
                      <span className="truncate tabular-nums text-muted-foreground">{p ? fmtSet(p, timed) : "–"}</span>
                      {weighted ? (
                        <Input type="number" inputMode="decimal" value={x.weightKg || ""} placeholder="0" onFocus={(ev) => ev.target.select()} onChange={(ev) => setValAt(i, j, "weightKg", Number(ev.target.value) || 0)} className="h-10 bg-background px-1 text-center text-base font-semibold tabular-nums" aria-label={here ? "Weight (kg)" : `${e.name}, set ${j + 1}, kg`} />
                      ) : (
                        <span className="text-center text-xs text-muted-foreground">body</span>
                      )}
                      <Input type="number" inputMode="numeric" value={x.reps || ""} placeholder={String(targets[i]?.[j] ?? "")} onFocus={(ev) => ev.target.select()} onChange={(ev) => setValAt(i, j, "reps", Number(ev.target.value) || 0)} className="h-10 bg-background px-1 text-center text-base font-semibold tabular-nums" aria-label={here ? (timed ? "Seconds" : "Reps") : `${e.name}, set ${j + 1}, ${timed ? "sec" : "count"}`} />
                      <button
                        onClick={() => tick(i, j)}
                        aria-pressed={isDone}
                        aria-label={here && !isDone ? "Done set" : isDone ? `Undo ${e.name} set ${j + 1}` : `Done ${e.name} set ${j + 1}`}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg border ${isDone ? "border-transparent bg-[hsl(var(--d15-done))] text-white" : isNext ? "border-primary text-primary" : "text-muted-foreground"}`}
                      >
                        <Check className="h-5 w-5" />
                      </button>
                    </div>
                  );
                })}
              </div>
              {timed && (() => {
                const open = done[i].findIndex((x) => !x);
                if (open < 0) return null;
                const live = holdStart !== null && i === ex;
                const target = i === ex && !done[i][set] ? s.reps : e.sets[open].reps;
                return (
                  <div className="mt-3 rounded-xl bg-muted p-3 text-center" aria-live="polite">
                    {live ? (
                      <>
                        <div className={`text-5xl font-semibold tabular-nums ${held >= target ? "text-[hsl(var(--d15-done))]" : ""}`}>
                          {held < target ? `${Math.floor((target - held) / 60)}:${String((target - held) % 60).padStart(2, "0")}` : `+${held - target}s`}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{held < target ? `Hold for ${target} seconds` : `Target done. Held ${held} seconds.`}</p>
                        <Button variant="outline" className="mt-2" onClick={() => { setVal("reps", Math.max(1, held)); setHoldStart(null); }}>Stop at {held} s</Button>
                      </>
                    ) : (
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          if (i !== ex || done[i][set]) {
                            keepHold.current = true;
                            setEx(i);
                            setSet(open);
                          }
                          primeCue();
                          setRestUntil(null);
                          setHoldSignalled(false);
                          setNow(Date.now());
                          setHoldStart(Date.now());
                        }}
                      >
                        <Play className="mr-1.5 h-4 w-4" />Start {target}-second timer
                      </Button>
                    )}
                  </div>
                );
              })()}
              <button className="mt-2 flex items-center gap-1 text-xs text-muted-foreground" onClick={() => addSet(i)}>
                <Plus className="h-3.5 w-3.5" />Add a set
              </button>
            </section>
          );
        })}
      </div>

      <div className="border-t px-4 pt-3">
        {restUntil ? (
          <div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Rest</p>
                <p className="text-3xl font-semibold tabular-nums" aria-live="polite">{mm}:{ss}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setRestUntil((u) => (u ? Math.max(Date.now(), u - 15000) : u))}>−15 s</Button>
              <Button variant="outline" size="sm" onClick={() => setRestUntil((u) => (u ? u + 15000 : u))}>+15 s</Button>
              <Button size="sm" onClick={() => setRestUntil(null)}>
                <SkipForward className="mr-1 h-4 w-4" />Skip
              </Button>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="truncate">Next: {current.name}, set {set + 1}</span>
              {restAfter && (
                <label className="flex shrink-0 items-center gap-1.5">
                  Rest after {restAfter.name.toLowerCase()}
                  <select
                    className="rounded-md border bg-card px-1.5 py-0.5"
                    aria-label={`Rest after ${restAfter.name.toLowerCase()}`}
                    value={restFor(restAfter.name, rests)}
                    onChange={(ev) => {
                      const secs = Number(ev.target.value);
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
          </div>
        ) : (
          <Button size="lg" className="w-full" variant={doneSets === totalSets ? "default" : "outline"} onClick={() => (doneSets ? setFinished(true) : close())}>
            {doneSets === totalSets ? "Finish workout" : doneSets ? "Finish workout early" : "Cancel workout"}
          </Button>
        )}
      </div>
    </div>
  );
}
