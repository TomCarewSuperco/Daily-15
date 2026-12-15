import { useEffect, useState } from "react";
import { tick } from "../native/haptics";

/*
 * Quarter brand pieces. The mark is a clock face with the fifteen minutes from
 * 12 to 3 filled in red; the ring's stroke is 42% of its radius, square ends,
 * always upright. The smile is the quarter swung clockwise to the bottom, with
 * two eyes, and only ever appears after real activity or on a rest day.
 */

export const BRAND = {
  electric: "#1F48FF",
  signal: "#FF4A1C",
  sun: "#FFD23F",
  deep: "#1A2FB8",
  mist: "#F3F5FE",
};

const R = 38; // centreline radius in a 100 x 100 box
const W = 20; // stroke: about 42% of the outer radius (48)

const polar = (deg: number, r = R): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
};

/** An arc on the dial, in degrees clockwise from 12 o'clock. */
export function arcPath(fromDeg: number, sweepDeg: number, r = R): string {
  const sweep = Math.max(0.01, Math.min(359.99, sweepDeg));
  const [x1, y1] = polar(fromDeg, r);
  const [x2, y2] = polar(fromDeg + sweep, r);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** The mark. On blue grounds the ring is white; on red the quarter turns blue. */
export function QuarterMark({ size = 32, ground = "light", className = "", title }: { size?: number; ground?: "light" | "blue" | "red"; className?: string; title?: string }) {
  const ring = ground === "light" ? BRAND.deep : "#FFFFFF";
  const quarter = ground === "red" ? BRAND.deep : BRAND.signal;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <circle cx="50" cy="50" r={R} fill="none" stroke={ring} strokeWidth={W} />
      <path d={arcPath(0, 90)} fill="none" stroke={quarter} strokeWidth={W} strokeLinecap="butt" />
    </svg>
  );
}

/** Mark and lowercase wordmark side by side. */
export function QuarterLogo({ size = 28, ground = "light", className = "" }: { size?: number; ground?: "light" | "blue" | "red"; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} aria-label="Quarter">
      <QuarterMark size={size} ground={ground} />
      <span className={`font-display lowercase leading-none ${ground === "light" ? "text-primary" : "text-white"}`} style={{ fontSize: size * 0.95, letterSpacing: "-0.04em" }} aria-hidden>
        quarter
      </span>
    </span>
  );
}

/**
 * A day's dial: the quarter sits where the minute hand was when you started and
 * fills for the minutes done, up to fifteen. Rest days are a full yellow ring;
 * missed days stay empty, never red.
 */
export function DayDial({ size = 36, startMinute, minutes, rest, today }: { size?: number; startMinute?: number; minutes: number; rest?: boolean; today?: boolean }) {
  const track = rest ? BRAND.sun : "#DDE2F7";
  const start = ((startMinute ?? 0) % 60) * 6;
  const sweep = Math.min(15, minutes) * 6;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r={R} fill="none" stroke={track} strokeWidth={14} />
      {!rest && minutes > 0 && <path d={arcPath(start, sweep)} fill="none" stroke={BRAND.signal} strokeWidth={14} strokeLinecap="round" />}
      {today && !rest && minutes === 0 && <circle cx={polar(start)[0]} cy={polar(start)[1]} r={6} fill={BRAND.signal} />}
    </svg>
  );
}

/**
 * The smile, still: the quarter at the bottom with two eyes. On Home once today's 15 is done, and
 * on the app icon. On blue the eyes are white over a faint ring; on white they're deep blue.
 */
export function SmileMark({ size = 48, ground = "blue", title }: { size?: number; ground?: "blue" | "light"; title?: string }) {
  const ring = ground === "blue" ? "rgba(255,255,255,0.35)" : "#DDE2F7";
  const eye = ground === "blue" ? "#FFFFFF" : BRAND.deep;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <circle cx="50" cy="50" r={R} fill="none" stroke={ring} strokeWidth={14} />
      <path d={arcPath(135, 90)} fill="none" stroke={BRAND.signal} strokeWidth={14} strokeLinecap="round" />
      <circle cx="39" cy="40" r="6" fill={eye} />
      <circle cx="61" cy="40" r="6" fill={eye} />
    </svg>
  );
}

function reducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * The earned smile: the quarter fills from where the minute hand started, then
 * swings clockwise to the bottom (900 ms, a slight overshoot, one haptic tick)
 * and the eyes pop in last. Drawn on the red session screen.
 */
export function Smile({ size = 200, startMinute = 0, minutes = 15 }: { size?: number; startMinute?: number; minutes?: number }) {
  const still = reducedMotion();
  const start = (startMinute % 60) * 6;
  const sweep = Math.max(6, Math.min(15, minutes) * 6);
  const [fill, setFill] = useState(still ? sweep : 0);
  const [turned, setTurned] = useState(still);
  const [eyes, setEyes] = useState(still);
  useEffect(() => {
    if (still) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 700);
      setFill(sweep * p);
      if (p < 1) raf = requestAnimationFrame(step);
      else {
        setTimeout(() => setTurned(true), 150);
        setTimeout(() => {
          setEyes(true);
          void tick();
        }, 150 + 900);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [still, sweep]);
  // Clockwise to the bottom: centre the arc on 6 o'clock (180 degrees).
  const centre = start + 45;
  const turn = (((180 - centre) % 360) + 360) % 360;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="A smile: that's your 15">
      <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={14} />
      <g style={{ transform: `rotate(${turned ? turn : 0}deg)`, transformOrigin: "50px 50px", transition: still ? undefined : "transform 900ms cubic-bezier(0.34, 1.4, 0.64, 1)" }}>
        <path d={arcPath(start, turned ? 90 : fill)} fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="round" />
      </g>
      {eyes && (
        <g fill="#FFFFFF" className={still ? "" : "animate-in zoom-in-50 duration-200"}>
          <circle cx="40" cy="40" r="5.5" />
          <circle cx="60" cy="40" r="5.5" />
        </g>
      )}
    </svg>
  );
}
