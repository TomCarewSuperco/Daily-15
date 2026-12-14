import { usePremium } from "../premium/PremiumProvider";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, ArrowUp, Check, Dumbbell, EyeOff, Heart, Minus, Plus, ChevronDown, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from "lucide-react";
import { toast } from "../notify";
import { Button } from "@/components/ui/button";
import { breathPatternFor, MODE_INFO, stepsFor } from "../data";
import { BreathPacer } from "./BreathPacer";
import { suggestedIntentions } from "../intentions";
import { MAX_ROUNDS, TARGET_MINUTES, breathworkSession, finishLine, sessionSummary, type SummaryRow, buildRoutine, mainOnce, proposeAfter, settingsForDay, settingsOf, shownAmount, swapOptions, rotates, recordSwap, toggleHidden, hiddenOptions, harderThan, markTooEasy, difficultyOf, type Proposal } from "../routine";
import type { Feeling, RoutineSettings } from "../types";
import { addDays, todayKey } from "../calc";
import { useDaily15 } from "../store";
import { ExerciseDemo } from "../demos/ExerciseDemo";
import { DayDial, QuarterMark, Smile } from "./Brand";
import { cue, primeCue } from "../cue";
import { useWakeLock } from "../wakeLock";
import { useSessionStatus } from "../session";
import { exerciseWarning, lifeStageOf } from "../pregnancy";
import { hasDemo } from "../exercises";
import type { RoutineExercise, RoutineMode } from "../types";

export function routineFor(base: RoutineExercise[], mode: RoutineMode, settings: RoutineSettings, date?: string, breath?: string): RoutineExercise[] {
  if (mode === "breathe") return breathworkSession(breath ?? "Slow breathing");
  return buildRoutine(base, mode, settings, date);
}

export function fmtAmount(e: Pick<RoutineExercise, "kind" | "amount">): string {
  if (e.kind === "reps") return `${e.amount} reps`;
  if (e.amount >= 60) {
    const m = Math.floor(e.amount / 60);
    const s = e.amount % 60;
    return s ? `${m} min ${s} s` : `${m} min`;
  }
  return `${e.amount} s`;
}

/** Full-screen guided routine: one exercise at a time with a timer or rep counter. */
export function RoutinePlayer({ mode, breath, onClose, minimised = false, onMinimise }: { mode: RoutineMode; breath?: string; onClose: () => void; minimised?: boolean; onMinimise?: () => void }) {
  const { state, update } = useDaily15();
  const today = todayKey();
  const settings = settingsOf(state);
  const daySettings = settingsForDay(state, today, mode);
  const baseList = useMemo(() => routineFor(state.routine, mode, daySettings, today, breath), [breath, state.routine, mode, daySettings.level, daySettings.rounds, settings.variety, today, (settings.hidden ?? []).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  // Swaps made during this session, by slot, so every round of that slot changes together.
  const [swaps, setSwaps] = useState<Record<string, Omit<RoutineExercise, "id">>>({});
  const [swapOpen, setSwapOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [allSwaps, setAllSwaps] = useState(false);
  const [addingWeight, setAddingWeight] = useState(false);
  // Targets changed during this session (more or fewer push-ups), by slot, so every round changes together.
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const list = useMemo(
    () =>
      baseList.map((e) => {
        const slot = e.id.split("~")[0];
        const sw = swaps[slot];
        const item = sw ? { ...sw, id: e.id, round: e.round, amount: shownAmount({ ...sw, id: slot }, settings) } : e;
        return amounts[slot] ? { ...item, amount: amounts[slot] } : item;
      }),
    [baseList, swaps, amounts], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [finishedScreen, setFinishedScreen] = useState(false);
  const log = state.routineLogs[today];
  // A second session on a day already done (breathwork in the evening, yoga after strength) is
  // recorded alongside the day's main one, never over it. Its progress is kept here.
  const [secondary] = useState(() => !!log?.finished && log.mode !== mode && log.mode !== "breathe");
  const secondaryDone = useRef(new Set<string>());
  const done = secondary ? secondaryDone.current : new Set(log?.mode === mode ? log.completedIds : []);
  const firstOpen = list.findIndex((e) => !done.has(e.id));
  const [idx, setIdx] = useState(firstOpen < 0 ? 0 : firstOpen);
  const ex = list[idx];

  const [left, setLeft] = useState(ex.kind === "time" ? ex.amount : 0);
  const [running, setRunning] = useState(false);
  const [reps, setReps] = useState(0);
  const tick = useRef<number>();
  const lastStep = useRef(0);
  // Time spent in this session, shown at the top and saved on the day's log.
  const started = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - started.current) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const priorSeconds = useRef(log?.mode === mode && !secondary ? log.seconds ?? 0 : 0);
  // Only time spent on the exercises counts: each one is credited at most its own length plus a
  // minute and a half, so leaving the player open (or forgetting to finish) doesn't add up to an hour.
  const credited = useRef(0);
  const lastMark = useRef(Date.now());
  const capFor = (e: RoutineExercise) => (e.kind === "time" ? e.amount : e.amount * 4) + 90;
  // Pausing stops the session clock and any countdown. Time paused never counts.
  const [paused, setPaused] = useState(false);
  const pausedAt = useRef(0);
  const wasRunning = useRef(false);
  function pause() {
    if (paused) return;
    pausedAt.current = Date.now();
    wasRunning.current = running;
    setRunning(false);
    setPaused(true);
  }
  function resume() {
    lastMark.current += Date.now() - pausedAt.current;
    setPaused(false);
    if (wasRunning.current) setRunning(true);
  }
  useWakeLock();

  // Stop the page behind from scrolling while the workout is open, so it can't show through on iPhone.
  // Drop focus from any text box so iOS has less to offer to 'undo' when the phone moves.
  useEffect(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);
  useEffect(() => {
    if (minimised) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => {
      document.body.style.overflow = prev;
    };
  }, [minimised]);

  // What the minimised bar shows.
  const setStatus = useSessionStatus();
  useEffect(() => {
    setStatus(`${ex.name} · ${ex.kind === "time" ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}${running ? "" : " paused"}` : fmtAmount(ex)}`);
  }, [ex, left, running, setStatus]);

  useEffect(() => {
    setLeft(ex.kind === "time" ? ex.amount : 0);
    setRunning(false);
    setReps(0);
    setSwapOpen(false);
  }, [idx, ex.kind, ex.name]); // eslint-disable-line react-hooks/exhaustive-deps
  /** More or fewer reps or seconds for this exercise, today only. A running countdown keeps going with the change. */
  const changeAmount = (dir: 1 | -1) => {
    const stepBy = ex.kind === "reps" ? 1 : ex.amount >= 60 ? 15 : 5;
    const min = ex.kind === "reps" ? 1 : 10;
    const amount = Math.max(min, ex.amount + dir * stepBy);
    if (amount === ex.amount) return;
    if (ex.kind === "time") setLeft((l) => Math.max(0, l + (amount - ex.amount)));
    setAmounts((a) => ({ ...a, [ex.id.split("~")[0]]: amount }));
  };

  // The countdown runs off the clock, not a tick count, so time away from the app
  // (another app, the screen locked) still counts.
  useEffect(() => {
    if (!running) return;
    const endAt = Date.now() + left * 1000;
    const update = () => setLeft(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
    tick.current = window.setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(tick.current);
      document.removeEventListener("visibilitychange", update);
    };
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (running && left === 0) {
      setRunning(false);
      cue();
      markDone();
    }
  }, [left, running]); // eslint-disable-line react-hooks/exhaustive-deps

  function markDone() {
    const prev = state.routineLogs[today];
    if (secondary && prev) {
      secondaryDone.current.add(ex.id);
      lastMark.current = Date.now();
      if (list.every((e) => secondaryDone.current.has(e.id))) {
        update((s) => {
          const p = s.routineLogs[today];
          return p ? { ...s, routineLogs: { ...s.routineLogs, [today]: { ...p, extras: [...(p.extras ?? []), mode] } } } : s;
        });
        setFinishedScreen(true);
        return;
      }
      const after = list.findIndex((e, i) => i > idx && !secondaryDone.current.has(e.id));
      setIdx(after >= 0 ? after : Math.min(idx + 1, list.length - 1));
      return;
    }
    // Breathwork done earlier in the day gives way to a full session, and is kept as an extra.
    const replacedBreath = prev?.mode === "breathe" && mode !== "breathe" ? ["breathe" as RoutineMode] : [];
    const ids = new Set(prev && prev.mode === mode ? prev.completedIds : []);
    ids.add(ex.id);
    const finished = list.every((e) => ids.has(e.id));
    const finishedNow = finished && !(prev?.mode === mode && prev?.finished);
    const now = Date.now();
    credited.current += Math.min((now - lastMark.current) / 1000, capFor(ex));
    lastMark.current = now;
    const seconds = priorSeconds.current + Math.floor(credited.current);
    // Record what today was done with, so a round or level added afterwards starts tomorrow.
    const snapshot = prev?.mode === mode && prev.settings ? prev.settings : { level: settings.level, rounds: settings.rounds, bias: settings.bias };
    const startedAt = prev?.startedAt ?? new Date(started.current - priorSeconds.current * 1000).toISOString();
    const kg = settings.weights?.[ex.name];
    const weights = kg ? { ...(prev?.mode === mode ? prev?.weights : undefined), [ex.name]: kg } : prev?.mode === mode ? prev?.weights : undefined;
    const extras = [...(prev?.extras ?? []), ...replacedBreath];
    // What was actually done: reps counted, or the target if not counted; seconds on the clock.
    const actual = ex.kind === "reps" ? (reps > 0 ? reps : ex.amount) : left > 0 && left < ex.amount ? ex.amount - left : ex.amount;
    const doneMap = { ...(prev?.mode === mode ? prev?.done : undefined), [ex.id]: { name: ex.name, kind: ex.kind, amount: actual } };
    const entry = { ...(prev?.mode === mode ? prev : {}), date: today, mode, completedIds: [...ids], finished: finished || (prev?.mode === mode && !!prev?.finished), seconds, startedAt, done: doneMap, ...(extras.length ? { extras } : {}), ...(weights ? { weights } : {}), ...(finished ? { settings: snapshot } : {}) };
    update((s) => ({ ...s, routineLogs: { ...s.routineLogs, [today]: entry } }));
    if (finishedNow) {
      setFinishedScreen(true);
      return;
    }
    const next = list.findIndex((e, i) => i > idx && !ids.has(e.id));
    if (next >= 0) setIdx(next);
    else if (idx < list.length - 1) setIdx(idx + 1);
  }

  if (finishedScreen) return <FinishScreen mode={mode} extra={secondary} onClose={onClose} />;
  // 'elapsed' ticks every second to keep this current.
  const clockNow = paused ? pausedAt.current : Date.now();
  const total = elapsed >= 0 ? priorSeconds.current + Math.floor(credited.current + Math.min(Math.max(0, clockNow - lastMark.current) / 1000, capFor(ex))) : 0;

  // Multi-move exercises (the stretches): split the time equally and show the current move.
  const steps = stepsFor(ex.name);
  const stepIdx = steps && ex.kind === "time" ? Math.min(steps.length - 1, Math.floor(((ex.amount - left) / ex.amount) * steps.length)) : 0;
  const step = steps ? steps[stepIdx] : null;
  const stepSeconds = steps ? Math.round(ex.amount / steps.length) : 0;
  // Seconds left in the current move: the last move takes whatever is left of the block.
  const stepLeft = steps ? (stepIdx === steps.length - 1 ? left : Math.max(0, (stepIdx + 1) * stepSeconds - (ex.amount - left))) : 0;
  if (steps && running && stepIdx !== lastStep.current) {
    lastStep.current = stepIdx;
    if (stepIdx > 0) {
      cue();
    }
  }

  const kept = settings.keep?.[ex.id.split("~")[0]] === ex.name;
  const pattern = ex.kind === "time" ? breathPatternFor(ex.name) : null;
  // Weights: for strength moves done by reps, not the warm-up, cardio or stretches.
  const canWeight = (mode === "standard" || mode === "light") && ex.kind === "reps" && !steps && !/jacks|skater|boxing|march|walk/i.test(ex.name);
  const weightKg = settings.weights?.[ex.name] ?? 0;
  const setWeight = (kg: number) => {
    const weights = { ...(settings.weights ?? {}) };
    if (kg > 0) weights[ex.name] = Math.round(kg * 10) / 10;
    else delete weights[ex.name];
    update((s) => ({ ...s, routineSettings: { ...settingsOf(s), weights } }));
  };
  // The quarter fills live from where the minute hand was when the day's 15 began.
  const startMinute = new Date(state.routineLogs[today]?.startedAt ?? started.current - priorSeconds.current * 1000).getMinutes();
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 z-50 mx-auto flex h-[100dvh] max-w-md flex-col bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      {paused && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background px-8 text-center" role="dialog" aria-label="Paused">
          <p className="text-sm text-muted-foreground">Paused at {fmtClock(total)}. The clock has stopped.</p>
          <h2 className="mt-2 text-5xl">Paused</h2>
          <p className="mt-3 text-muted-foreground">Next up: {ex.name}, {fmtAmount(ex)}.</p>
          <Button size="lg" className="mt-8 w-full max-w-xs" onClick={resume}>
            <Play className="mr-2 h-4 w-4" />Resume
          </Button>
          <button className="mt-4 text-sm underline underline-offset-2" onClick={() => { setPaused(false); onClose(); }}>Finish later</button>
        </div>
      )}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
          <X className="h-5 w-5" />
        </Button>
        <div className="flex min-w-0 flex-col items-center text-sm text-muted-foreground">
          <span className="truncate">
            {MODE_INFO[mode].label} · {idx + 1} of {list.length}
            {ex.round ? ` · round ${ex.round}` : ""}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap">
            <DayDial size={16} startMinute={startMinute} minutes={total / 60} />
            <span className="tabular-nums" aria-label="Time so far">{fmtClock(total)}</span>
            <button className="-my-2 flex h-9 w-9 items-center justify-center rounded-full text-foreground" onClick={pause} aria-label="Pause workout">
              <Pause className="h-4 w-4" />
            </button>
          </span>
        </div>
        <Button variant="ghost" size="icon" onClick={onMinimise} aria-label="Minimise" disabled={!onMinimise}>
          <ChevronDown className="h-5 w-5" />
        </Button>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {list.map((e, i) => (
          <div key={e.id} className={`h-1 flex-1 rounded-full ${done.has(e.id) ? "bg-[hsl(var(--d15-done))]" : i === idx ? "bg-foreground" : "bg-muted"}`} />
        ))}
      </div>

      <div className="flex flex-1 flex-col overflow-y-auto py-4">
        {!pattern && <ExerciseDemo key={step && hasDemo(step.name) ? step.name : ex.id} name={step && hasDemo(step.name) ? step.name : ex.name} className="mx-auto mb-2 h-36 w-auto max-w-full" />}
        {step || pattern ? (
          <p className="text-sm text-muted-foreground">{step ? `${ex.name} · ${stepIdx + 1} of ${steps!.length} · ${stepSeconds} s each` : fmtAmount(ex)}</p>
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <button className="flex h-8 w-8 items-center justify-center rounded-full border text-foreground" onClick={() => changeAmount(-1)} aria-label={ex.kind === "reps" ? "Fewer reps" : "Less time"}>
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[4.5rem] text-center tabular-nums" aria-live="polite">{fmtAmount(ex)}</span>
            <button className="flex h-8 w-8 items-center justify-center rounded-full border text-foreground" onClick={() => changeAmount(1)} aria-label={ex.kind === "reps" ? "More reps" : "More time"}>
              <Plus className="h-3.5 w-3.5" />
            </button>
            {weightKg ? <span>· holding {weightKg} kg</span> : null}
          </div>
        )}
        <h2 className="mt-1 text-4xl leading-tight">{step ? step.name : ex.name}</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{step ? step.instructions : ex.instructions}</p>
        {canWeight && !running && (
          <div className="mt-3">
            {weightKg || addingWeight ? (
              <div className="flex items-center gap-2 text-sm">
                <span>Weight</span>
                <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Less weight" onClick={() => setWeight(Math.max(0, (weightKg || 0) - (weightKg > 10 ? 2 : 1)))}>
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-14 text-center font-medium tabular-nums">{weightKg || 0} kg</span>
                <Button variant="outline" size="icon" className="h-8 w-8" aria-label="More weight" onClick={() => setWeight((weightKg || 0) + (weightKg >= 10 ? 2 : 1))}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
                <button className="ml-1 text-xs underline underline-offset-2" onClick={() => { setWeight(0); setAddingWeight(false); }}>No weight</button>
              </div>
            ) : (
              <button className="flex items-center gap-1.5 text-sm underline underline-offset-2" onClick={() => { setAddingWeight(true); setWeight(4); }}>
                <Dumbbell className="h-3.5 w-3.5" />Add weight
              </button>
            )}
            {(weightKg > 0) && <p className="mt-1 text-xs text-muted-foreground">Total weight held: two 4 kg dumbbells is 8 kg. Remembered for next time.</p>}
          </div>
        )}
        {settings.variety && rotates(ex.id) && !running && (
          <button
            className="mt-3 flex items-center gap-1.5 text-sm underline underline-offset-2"
            onClick={() => {
              const slot = ex.id.split("~")[0];
              const keep = { ...(settings.keep ?? {}) };
              if (kept) delete keep[slot];
              else keep[slot] = ex.name;
              update((s) => ({ ...s, routineSettings: { ...settingsOf(s), keep } }));
              toast.success(kept ? "Back to rotating from tomorrow" : `${ex.name} every day from tomorrow`);
            }}
            aria-pressed={kept}
          >
            <Heart className={`h-3.5 w-3.5 ${kept ? "fill-current" : ""}`} />
            {kept ? "Kept every day. Tap to rotate again" : "Keep this one every day"}
          </button>
        )}
        {swapOptions(ex, settings).length > 0 && !running && (
          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button className="flex items-center gap-1.5 text-sm underline underline-offset-2" onClick={() => { setSwapOpen((o) => !o); setRemoving(false); setAllSwaps(false); }} aria-expanded={swapOpen}>
                <ArrowLeftRight className="h-3.5 w-3.5" />Swap this exercise
              </button>
              <button
                className="flex items-center gap-1.5 text-sm text-muted-foreground underline underline-offset-2"
                onClick={() => {
                  const slot = ex.id.split("~")[0];
                  const name = ex.name;
                  const alt = swapOptions(ex, toggleHidden(settings, name))[0];
                  update((s) => ({ ...s, routineSettings: toggleHidden(settingsOf(s), name) }));
                  if (alt) setSwaps((x) => ({ ...x, [slot]: alt }));
                  toast.success(alt ? `${name} won't come up again. Swapped for ${alt.name}.` : `${name} won't come up again`);
                }}
              >
                <EyeOff className="h-3.5 w-3.5" />Not for me
              </button>
              <button
                className="flex items-center gap-1.5 text-sm underline underline-offset-2"
                onClick={() => {
                  const slot = ex.id.split("~")[0];
                  const from = ex.name;
                  const alt = harderThan(ex, settings);
                  update((s) => ({ ...s, routineSettings: markTooEasy(settingsOf(s), slot, from, alt?.name ?? null) }));
                  if (alt) setSwaps((x) => ({ ...x, [slot]: alt }));
                  else setAmounts((a) => ({ ...a, [slot]: Math.round(ex.amount * 1.2) }));
                  toast.success(alt ? `Swapped for ${alt.name}. Harder ones come up more here from now on.` : `This is the hardest of its kind here, so more ${ex.kind === "reps" ? "reps" : "time"} today, and from now on.`);
                }}
              >
                <ArrowUp className="h-3.5 w-3.5" />Too easy
              </button>
            </div>
            {swapOpen && (
              <div className="mt-2 flex flex-wrap gap-1.5" role="list" aria-label={removing ? "Tap to remove" : "Swap for"}>
                {swapOptions(ex, settings).slice(0, allSwaps ? undefined : 8).map((o) => (
                  <button
                    key={o.name}
                    role="listitem"
                    className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm ${removing ? "border-dashed text-muted-foreground" : "bg-card"}`}
                    onClick={() => {
                      if (removing) {
                        update((s) => ({ ...s, routineSettings: toggleHidden(settingsOf(s), o.name) }));
                        return;
                      }
                      const slot = ex.id.split("~")[0];
                      const from = ex.name;
                      setSwaps((x) => ({ ...x, [slot]: o }));
                      update((s) => ({ ...s, routineSettings: recordSwap(settingsOf(s), slot, from, o.name) }));
                      setSwapOpen(false);
                    }}
                  >
                    {removing && <X className="h-3 w-3" />}
                    {o.name}
                    {!removing && difficultyOf(o.name) !== difficultyOf(ex.name) && (
                      <span className="text-xs text-muted-foreground">{difficultyOf(o.name) > difficultyOf(ex.name) ? "harder" : "easier"}</span>
                    )}
                  </button>
                ))}
                {!allSwaps && swapOptions(ex, settings).length > 8 && (
                  <button className="rounded-full px-3 py-1.5 text-sm underline underline-offset-2" onClick={() => setAllSwaps(true)}>
                    {swapOptions(ex, settings).length - 8} more
                  </button>
                )}
                <p className="w-full text-xs text-muted-foreground">
                  {removing
                    ? "Tap any you never want to see. They won't be offered or rotated in."
                    : "Remembered: what you swap in comes up more often, what you swap out less."}{" "}
                  <button className="underline underline-offset-2" onClick={() => setRemoving((r) => !r)}>{removing ? "Done" : "Remove some"}</button>
                </p>
                {hiddenOptions(ex, settings).length > 0 && (
                  <div className="flex w-full flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span>Hidden:</span>
                    {hiddenOptions(ex, settings).map((n) => (
                      <button key={n} className="rounded-full border border-dashed px-2 py-0.5" onClick={() => update((s) => ({ ...s, routineSettings: toggleHidden(settingsOf(s), n) }))} aria-label={`Bring back ${n}`}>
                        {n} <span aria-hidden>+</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {steps && (
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {steps.map((st, i) => (
              <span key={st.name} className={`rounded-full px-2 py-0.5 text-[11px] ${i === stepIdx ? "bg-foreground text-background" : i < stepIdx ? "bg-muted text-muted-foreground line-through" : "bg-muted text-muted-foreground"}`}>{st.name}</span>
            ))}
          </div>
        )}
        {exerciseWarning(lifeStageOf(state.profile), ex.name) && <p className="mt-3 rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">{exerciseWarning(lifeStageOf(state.profile), ex.name)}</p>}

        <div className="mt-6 flex flex-col items-center">
          {ex.kind === "time" ? (
            <>
              {pattern ? (
                <>
                  <BreathPacer key={ex.id} pattern={pattern} running={running} elapsed={ex.amount - left} />
                  <div className="mt-2 text-2xl font-semibold tabular-nums">{mm}:{ss}</div>
                </>
              ) : (
                step ? (
                  <>
                    {/* A block of moves: the big clock counts down this move; the block's time left is underneath. */}
                    <div className="text-7xl font-semibold tabular-nums" aria-live="polite" aria-label="This move">{fmtClock(stepLeft)}</div>
                    {stepIdx < steps!.length - 1 && <p className="mt-1 text-sm text-muted-foreground tabular-nums">{mm}:{ss} left in {ex.name.split(":")[0].toLowerCase()}</p>}
                  </>
                ) : (
                  <div className="text-7xl font-semibold tabular-nums" aria-live="polite">{mm}:{ss}</div>
                )
              )}
              <div className="mt-6 flex gap-3">
                <Button size="lg" onClick={() => { primeCue(); setRunning((r) => !r); }} disabled={left === 0}>
                  {running ? <Pause className="mr-1.5 h-4 w-4" /> : <Play className="mr-1.5 h-4 w-4" />}
                  {running ? "Pause" : left < ex.amount ? "Resume" : "Start timer"}
                </Button>
                <Button size="lg" variant="outline" onClick={() => { setRunning(false); setLeft(ex.amount); }} aria-label="Reset timer">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : (
            <>
              <button
                className="flex h-40 w-40 flex-col items-center justify-center rounded-full border-4 border-foreground text-6xl font-semibold tabular-nums active:scale-95"
                onClick={() => setReps((r) => Math.min(ex.amount, r + 1))}
                aria-label="Count a rep"
              >
                {reps}
                <span className="text-xs font-normal text-muted-foreground">of {ex.amount}</span>
              </button>
              <p className="mt-3 text-xs text-muted-foreground">Tap to count each rep, or mark done when finished.</p>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" disabled={idx === 0} onClick={() => setIdx(idx - 1)} aria-label="Previous exercise">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button className="flex-1" size="lg" onClick={markDone}>
          <Check className="mr-1.5 h-4 w-4" />
          {done.has(ex.id) ? "Done" : "Mark done"}
        </Button>
        <Button variant="outline" size="icon" disabled={idx === list.length - 1} onClick={() => setIdx(idx + 1)} aria-label="Next exercise">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Stop if you feel sharp pain, dizziness or chest discomfort.</p>
    </div>
  );
}

export function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${m}:${String(sec % 60).padStart(2, "0")}`;
}

export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m} min ${s} s` : `${s} s`;
}

/** Shown when the routine is finished: how did it feel, and what to change next time. */
function FinishScreen({ mode, extra, onClose }: { mode: RoutineMode; extra?: boolean; onClose: () => void }) {
  const { state, update } = useDaily15();
  const today = todayKey();
  const settings = settingsOf(state);
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  // The earned moment: the session screen turns full red and the quarter becomes a smile.
  const [celebrating, setCelebrating] = useState(true);
  // First what you did, exercise by exercise, then the smile.
  const [summarising, setSummarising] = useState(true);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [choice, setChoice] = useState(0);
  // Per-exercise tweaks on top of the proposal, e.g. push-ups up faster than the rest.
  const [bias, setBias] = useState<Record<string, number>>(settings.bias ?? {});
  const seconds = state.routineLogs[today]?.seconds;
  const { premium, openPaywall } = usePremium();
  // After the feedback, one food choice for the day (the habit stack), unless already chosen.
  const [askIntention, setAskIntention] = useState(false);
  const [custom, setCustom] = useState("");
  const finish = () => (state.intentions?.[today] ? onClose() : setAskIntention(true));
  const chooseIntention = (id: string, text: string) => {
    update((s) => ({ ...s, intentions: { ...s.intentions, [today]: { id, text } } }));
    toast.success("Today's food choice set. We'll check in this evening.");
    onClose();
  };

  const rate = (f: Feeling) => {
    setFeeling(f);
    const logs = Object.values({ ...state.routineLogs, [today]: { ...state.routineLogs[today], feeling: f } }).sort((a, b) => a.date.localeCompare(b.date));
    update((s) => ({ ...s, routineLogs: { ...s.routineLogs, [today]: { ...s.routineLogs[today], feeling: f } } }));
    setProposal(mode === "standard" && premium ? proposeAfter(f, settings, logs, seconds && seconds >= 120 ? seconds : undefined) : null);
    setChoice(0);
  };

  const apply = (next: RoutineSettings, message: string) => {
    update((s) => ({ ...s, routineSettings: next }));
    toast.success(message);
    finish();
  };

  // Preview tomorrow's actual exercises, since variety may rotate them.
  const tomorrow = addDays(today, 1);
  const chosen = proposal ? proposal.options?.[choice] ?? proposal : null;
  const next: RoutineSettings | null = chosen ? { ...chosen.settings, bias } : null;
  const preview = next ? mainOnce(buildRoutine(state.routine, "standard", next, tomorrow)) : [];
  const nudge = (id: string, by: number) =>
    setBias((b) => {
      const v = Math.max(-3, Math.min(3, (b[id] ?? 0) + by));
      const out = { ...b, [id]: v };
      if (!v) delete out[id];
      return out;
    });
  const current = mainOnce(buildRoutine(state.routine, "standard", settings, tomorrow));

  const log = state.routineLogs[today];
  // A second session on a day already done, or breathwork: a quieter finish, no rating.
  if (extra || mode === "breathe") {
    return (
      <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col items-center justify-center bg-background px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] text-center">
        <QuarterMark size={56} />
        <h2 className="mt-6 text-4xl">{mode === "breathe" ? "Breathwork done." : `${MODE_INFO[mode].label} done.`}</h2>
        <p className="mt-3 text-muted-foreground">{extra ? "Added to today, on top of your 15." : "That counts as today's something purposeful."}</p>
        <Button className="mt-10 h-12 w-full max-w-xs rounded-full" onClick={onClose}>Done</Button>
      </div>
    );
  }
  if (summarising) {
    const { rows, reps } = sessionSummary(log);
    const unit = (r: SummaryRow, n: number) => (r.kind === "reps" ? `${n}` : fmtAmount({ kind: "time", amount: n }));
    return (
      <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-primary"><QuarterMark size={18} />{MODE_INFO[mode].label}</p>
        <h2 className="mt-2 text-4xl">What you did</h2>
        <p className="mt-1 text-muted-foreground">
          {[log?.seconds ? fmtDuration(log.seconds) : null, reps ? `${reps} reps` : null, `${rows.length} exercises`].filter(Boolean).join(" · ")}
        </p>
        <ul className="mt-4 min-h-0 flex-1 divide-y overflow-y-auto" aria-label="Session summary">
          {rows.map((r) => (
            <li key={`${r.name}-${r.kind}`} className="flex items-baseline justify-between gap-3 py-2.5">
              <span className="min-w-0">
                {r.name}
                {r.kg ? <span className="text-sm text-muted-foreground"> · {r.kg} kg</span> : null}
              </span>
              <span className="shrink-0 text-right tabular-nums">
                {r.sets.length > 1 && <span className="text-sm text-muted-foreground">{r.sets.map((n) => unit(r, n)).join(" + ")} = </span>}
                <span className="font-medium">{r.kind === "reps" ? `${r.total} reps` : fmtAmount({ kind: "time", amount: r.total })}</span>
              </span>
            </li>
          ))}
        </ul>
        {rows.some((r) => r.kind === "reps") && <p className="mt-2 text-xs text-muted-foreground">Reps you counted with the tap counter, otherwise the target.</p>}
        <Button className="mt-4 h-12 w-full rounded-full" onClick={() => setSummarising(false)}>Finish</Button>
      </div>
    );
  }
  if (celebrating) {
    const startMinute = log?.startedAt ? new Date(log.startedAt).getMinutes() : new Date().getMinutes();
    return (
      <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col items-center justify-center bg-signal px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] text-center text-white">
        <Smile size={190} startMinute={startMinute} minutes={(log?.seconds ?? 900) / 60} />
        <h2 className="mt-8 text-5xl">That's your 15.</h2>
        <p className="mt-3 text-xl font-medium">{finishLine(new Date().getHours())}</p>
        <Button className="mt-10 h-12 w-full max-w-xs rounded-full bg-electric text-base text-white hover:bg-electric/90" onClick={() => setCelebrating(false)}>
          Done
        </Button>
      </div>
    );
  }
  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-primary"><QuarterMark size={18} />Done</p>
      <h2 className="mt-2 text-4xl">Another day done.</h2>
      {state.routineLogs[today]?.seconds != null ? (
        <p className="mt-2 text-muted-foreground">
          Time: <span className="tabular-nums text-foreground">{fmtDuration(state.routineLogs[today].seconds!)}</span>
          {mode === "standard" && <span> · aiming for {TARGET_MINUTES} min a day</span>}
        </p>
      ) : null}

      {askIntention ? (
        <div className="mt-6 flex min-h-0 flex-1 flex-col overflow-y-auto">
          <p className="text-lg font-medium">One food choice for today</p>
          <p className="mt-1 text-muted-foreground">You've done your 15. Pick one thing to carry into the rest of the day; we'll ask this evening how it went.</p>
          <div className="mt-4 grid gap-2">
            {suggestedIntentions(state).map((o) => (
              <button key={o.id} onClick={() => chooseIntention(o.id, o.text)} className="rounded-2xl border bg-card p-4 text-left font-medium">
                {o.text}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Or write your own" maxLength={80} className="h-11 flex-1 rounded-xl border bg-background px-3 text-base" />
            <Button className="h-11" disabled={!custom.trim()} onClick={() => chooseIntention("custom", custom.trim())}>Set</Button>
          </div>
          <Button variant="ghost" className="mt-auto" onClick={onClose}>Not today</Button>
        </div>
      ) : !feeling ? (
        <>
          <p className="mt-6 text-lg">How did that feel?</p>
          <div className="mt-3 grid gap-2">
            {([
              ["easy", "Too easy", "I could have done a lot more"],
              ["right", "About right", "Hard work, but manageable"],
              ["hard", "Too hard", "I struggled to finish"],
            ] as const).map(([f, label, sub]) => (
              <button key={f} onClick={() => rate(f)} className="rounded-2xl border bg-card p-4 text-left">
                <div className="font-medium">{label}</div>
                <div className="text-sm text-muted-foreground">{sub}</div>
              </button>
            ))}
          </div>
          {mode === "standard" && !!seconds && seconds < (TARGET_MINUTES - 1) * 60 && settings.rounds < MAX_ROUNDS && (
            <Button
              variant="outline"
              className="mt-4 h-auto whitespace-normal py-3"
              onClick={() => apply({ ...settings, rounds: settings.rounds + 1, bias }, `${settings.rounds + 1} rounds from tomorrow`)}
            >
              Finished early? Add a round tomorrow (about {Math.round((seconds * (1 + 0.85 / settings.rounds)) / 60)} min)
            </Button>
          )}
          <Button variant="ghost" className="mt-2" onClick={finish}>Skip</Button>
        </>
      ) : proposal && chosen && next ? (
        <div className="mt-6 flex min-h-0 flex-1 flex-col overflow-y-auto">
          <p className="text-lg font-medium">{proposal.headline}</p>
          <p className="mt-1 text-muted-foreground">{proposal.detail}</p>
          {proposal.options && proposal.options.length > 1 && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {proposal.options.map((o, i) => (
                <button key={o.label} onClick={() => setChoice(i)} className={`rounded-2xl border p-3 text-left ${i === choice ? "border-foreground bg-foreground text-background" : "bg-card"}`}>
                  <div className="text-sm font-medium">{o.label}</div>
                  {o.minutes !== undefined && <div className={`text-xs ${i === choice ? "opacity-80" : "text-muted-foreground"}`}>About {o.minutes} min</div>}
                </button>
              ))}
            </div>
          )}
          <div className="mt-4 rounded-2xl border bg-card p-4 text-sm">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tomorrow</p>
            {next.rounds !== settings.rounds && <p className="mb-2">{next.rounds} rounds instead of {settings.rounds}</p>}
            <ul className="space-y-1.5">
              {preview.map((e, i) => (
                <li key={e.id} className="flex items-center justify-between gap-2">
                  <span className="flex-1">{e.name}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {current[i] && current[i].amount !== e.amount && <span className="mr-1 line-through opacity-60">{fmtAmount(current[i])}</span>}
                    <span className="text-foreground">{fmtAmount(e)}</span>
                  </span>
                  <span className="flex gap-1">
                    <button className="h-7 w-7 rounded-full border text-sm leading-none" onClick={() => nudge(e.id, -1)} aria-label={`Less ${e.name}`}>−</button>
                    <button className="h-7 w-7 rounded-full border text-sm leading-none" onClick={() => nudge(e.id, 1)} aria-label={`More ${e.name}`}>+</button>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Use − and + to move one exercise faster or slower than the rest.</p>
          </div>
          <div className="mt-auto grid gap-2 pt-6">
            <Button size="lg" onClick={() => apply(next, "Next session updated")}>Sounds good</Button>
            <Button size="lg" variant="outline" onClick={finish}>Keep it the same</Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-1 flex-col">
          {!premium && mode === "standard" && feeling !== "right" && (
            <button className="mb-3 rounded-xl border border-dashed p-3 text-left text-sm" onClick={openPaywall}>
              <span className="font-medium">Smart progression is part of Premium.</span> It adjusts reps, rounds and time to how it felt and how long it took.
            </button>
          )}
          <p className="text-lg">{feeling === "right" ? "Good. Keep it as it is for now." : !premium ? "Noted. You can change rounds and difficulty yourself in Workouts." : feeling === "easy" ? "You're at the top level. Try adding a round in Workouts." : "You're at the easiest setting. Try the short version, or Pilates or yoga, on tougher days."}</p>
          <div className="mt-auto grid gap-2 pt-6">
            {settings.rounds < 3 && mode === "standard" && (
              <Button size="lg" variant="outline" onClick={() => apply({ ...settings, rounds: settings.rounds + 1 }, `${settings.rounds + 1} rounds from next time`)}>Felt short? Add a round</Button>
            )}
            <Button size="lg" onClick={finish}>Done</Button>
          </div>
        </div>
      )}
    </div>
  );
}
