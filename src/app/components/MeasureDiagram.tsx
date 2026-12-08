import type { MeasurementEntry } from "../types";

export type MeasureKey = keyof Pick<MeasurementEntry, "waistCm" | "chestCm" | "hipsCm" | "armCm" | "thighCm">;

/** Where to put the tape, one line each. */
export const MEASURE_HOW: Record<MeasureKey, string> = {
  waistCm: "Waist: halfway between your lowest rib and the top of your hip bone.",
  chestCm: "Chest: around the fullest part, just under the armpits, arms by your sides.",
  hipsCm: "Hips: around the widest part of your bottom, feet together.",
  armCm: "Upper arm: halfway between shoulder and elbow, arm hanging loose. Same arm each time.",
  thighCm: "Thigh: around the widest part, just below your bottom. Same leg each time.",
};

/** The waist is easy to get wrong, so it gets steps and a warning. */
const WAIST_STEPS = [
  "Press into your side to find the bottom of your lowest rib.",
  "Find the top of your hip bone, the bony ridge at your side.",
  "Put the tape halfway between them. For most people that's at or just above the belly button.",
  "Keep it level all the way round. Breathe out normally; don't pull your stomach in.",
];
const WAIST_WARNING =
  "Not the widest part of your stomach, and not over your love handles. Those sit lower and read a few centimetres higher, so the number won't match the health ranges or your earlier measurements.";

/** Tape lines on a simple front-view outline: [x1, y1, x2, y2]. */
const LINES: Record<MeasureKey, [number, number, number, number]> = {
  chestCm: [38, 58, 82, 58],
  waistCm: [40, 80, 80, 80],
  hipsCm: [37, 100, 83, 100],
  armCm: [84.5, 70, 92, 70],
  thighCm: [38.5, 125, 57.5, 125],
};

const BODY =
  "M52,32 L68,32 L70,38 L84,42 Q90,44 90,52 L95,94 L88,96 L83,62 L81,64 L80,80 L83,100 L78,186 L66,186 L62,112 L58,112 L54,186 L42,186 L37,100 L40,80 L39,64 L37,62 L32,96 L25,94 L30,52 Q30,44 36,42 L50,38 Z";

export function MeasureDiagram({ active }: { active: MeasureKey }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-muted p-3">
      <Figure active={active} className="h-48 w-auto shrink-0" />
      <div className="text-sm" aria-live="polite">
        <p>{MEASURE_HOW[active]}</p>
        {active === "waistCm" && (
          <>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              {WAIST_STEPS.map((t) => <li key={t}>{t}</li>)}
            </ol>
            <p className="mt-2 rounded-lg border border-copper/40 bg-background p-2 font-medium">{WAIST_WARNING}</p>
          </>
        )}
      </div>
    </div>
  );
}

function Figure({ active, className, mini = false }: { active: MeasureKey; className: string; mini?: boolean }) {
  return (
  // The small version shows the torso only, with the waist line alone and larger labels.
  <svg viewBox={mini ? "22 34 76 74" : "8 6 92 184"} className={className} role="img" aria-label={active === "waistCm" ? "Torso with the waist tape halfway between the lowest rib and the top of the hip bone" : "Where to measure"}>
      <circle cx="60" cy="20" r="11" className="fill-background stroke-muted-foreground" strokeWidth="1.2" />
      <path d={BODY} className="fill-background stroke-muted-foreground" strokeWidth="1.2" strokeLinejoin="round" />
      {active === "waistCm" && mini && (
        // Inside the torso, clear of the arm: dashed marks at the rib and hip, labelled.
        <g className="fill-muted-foreground" fontSize="8">
          <line x1="41" y1="70" x2="79" y2="70" strokeWidth="0.8" strokeDasharray="1.5 1.5" className="stroke-muted-foreground" />
          <text x="60" y="67.5" textAnchor="middle">lowest rib</text>
          <line x1="41" y1="91" x2="81" y2="91" strokeWidth="0.8" strokeDasharray="1.5 1.5" className="stroke-muted-foreground" />
          <text x="60" y="98.5" textAnchor="middle">hip bone</text>
        </g>
      )}
      {active === "waistCm" && !mini && (
        <g className="fill-muted-foreground" fontSize="7">
          <line x1="33" y1="70" x2="40" y2="70" strokeWidth="1" className="stroke-muted-foreground" />
          <text x="29" y="72" textAnchor="end">rib</text>
          <line x1="33" y1="91" x2="40" y2="91" strokeWidth="1" className="stroke-muted-foreground" />
          <text x="29" y="93" textAnchor="end">hip</text>
        </g>
      )}
      {(Object.keys(LINES) as MeasureKey[]).filter((k) => !mini || k === active).map((k) => {
        const [x1, y1, x2, y2] = LINES[k];
        const on = k === active;
        // Torso lines run a little past the body, like a tape; limb lines stay on the limb.
        const over = k === "armCm" || k === "thighCm" ? 0.5 : 2;
        return (
          <line
            key={k}
            x1={x1 - over}
            y1={y1}
            x2={x2 + over}
            y2={y2}
            strokeLinecap="round"
            strokeWidth={on ? 3 : 1.5}
            strokeDasharray={on ? undefined : "2 2.5"}
            className={on ? "stroke-copper" : "stroke-muted-foreground/50"}
          />
        );
      })}
    </svg>
  );
}

/** A small reminder of where the waist goes, for the Measurements card. */
export function WaistReminder() {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-muted p-2.5">
      <Figure active="waistCm" mini className="h-24 w-auto shrink-0" />
      <p className="text-xs leading-relaxed">
        <span className="font-medium">Measure your waist at the same spot each time:</span> halfway between your lowest rib and the top of your hip bone. Not the widest part of your stomach or over your love handles, which read a few centimetres higher.
      </p>
    </div>
  );
}
