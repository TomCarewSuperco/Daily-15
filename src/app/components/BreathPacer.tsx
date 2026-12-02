import { useEffect, useRef, useState } from "react";
import type { BreathPattern } from "../data";
import { tick } from "../native/haptics";

type Phase = "in" | "hold" | "out" | "holdOut";

const LABEL: Record<Phase, string> = { in: "Breathe in", hold: "Hold", out: "Breathe out", holdOut: "Hold" };

/** Where in the breath cycle `t` seconds falls, and how far through that phase. */
export function phaseAt(p: BreathPattern, t: number): { phase: Phase; secondsLeft: number; size: number } {
  const cycle = p.inhale + p.hold + p.exhale + p.holdOut;
  let x = ((t % cycle) + cycle) % cycle;
  const parts: [Phase, number][] = [["in", p.inhale], ["hold", p.hold], ["out", p.exhale], ["holdOut", p.holdOut]];
  for (const [phase, len] of parts) {
    if (!len) continue;
    if (x < len) {
      const f = x / len;
      // Size runs 0 (empty) to 1 (full), eased so the circle moves like a breath.
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * f);
      const size = phase === "in" ? ease : phase === "hold" ? 1 : phase === "out" ? 1 - ease : 0;
      return { phase, secondsLeft: Math.ceil(len - x), size };
    }
    x -= len;
  }
  return { phase: "in", secondsLeft: p.inhale, size: 0 };
}

/**
 * A circle that grows as you breathe in and shrinks as you breathe out, with the phase and a count.
 * Runs off the clock while `running`, from `elapsed` seconds already done. A haptic tick marks each change.
 */
export function BreathPacer({ pattern, running, elapsed }: { pattern: BreathPattern; running: boolean; elapsed: number }) {
  const [t, setT] = useState(elapsed);
  const base = useRef({ at: performance.now(), from: elapsed });
  const frame = useRef<number>();
  const lastPhase = useRef<Phase | null>(null);

  useEffect(() => {
    base.current = { at: performance.now(), from: elapsed };
    setT(elapsed);
    if (!running) return;
    const loop = (now: number) => {
      setT(base.current.from + (now - base.current.at) / 1000);
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame.current!);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  const { phase, secondsLeft, size } = phaseAt(pattern, t);
  useEffect(() => {
    if (running && lastPhase.current && lastPhase.current !== phase) void tick();
    lastPhase.current = phase;
  }, [phase, running]);

  const scale = 0.45 + 0.55 * size;
  return (
    <div className="flex flex-col items-center" aria-live="polite">
      <div className="relative flex h-56 w-56 items-center justify-center">
        <div className="absolute inset-0 rounded-full border-2 border-[hsl(var(--border))]" aria-hidden />
        <div className="absolute inset-0 rounded-full bg-[hsl(var(--primary)/0.15)]" style={{ transform: `scale(${scale})` }} aria-hidden />
        <div className="absolute inset-0 rounded-full border-[3px] border-primary" style={{ transform: `scale(${scale})` }} aria-hidden />
        <div className="relative text-center">
          <div className="text-xl font-semibold">{running ? LABEL[phase] : "Ready"}</div>
          {running && <div className="text-3xl tabular-nums">{secondsLeft}</div>}
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        In {pattern.inhale}{pattern.hold ? `, hold ${pattern.hold}` : ""}, out {pattern.exhale}{pattern.holdOut ? `, hold ${pattern.holdOut}` : ""}
      </p>
    </div>
  );
}
