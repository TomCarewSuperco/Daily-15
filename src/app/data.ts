import type { DayKind, Nutrients, Reminder, RoutineExercise, RoutineMode } from "./types";

export const DEFAULT_ROUTINE: RoutineExercise[] = [
  {
    id: "march",
    name: "March or brisk walk",
    kind: "time",
    amount: 180,
    instructions:
      "March on the spot or walk briskly. Lift your knees to hip height if you can and swing your arms. Breathe steadily.",
  },
  {
    id: "squat",
    name: "Air squats",
    kind: "reps",
    amount: 15,
    instructions:
      "Feet shoulder-width apart. Push your hips back and bend your knees as if sitting on a chair. Keep your chest up and heels down. Stand fully between reps.",
  },
  {
    id: "pushup",
    name: "Push-ups",
    kind: "reps",
    amount: 10,
    instructions:
      "Hands slightly wider than shoulders. Keep a straight line from head to heels. Lower your chest towards the floor, then press up. Drop to your knees or use a wall if needed.",
  },
  {
    id: "bridge",
    name: "Glute bridges",
    kind: "reps",
    amount: 15,
    instructions:
      "Lie on your back, knees bent, feet flat. Squeeze your glutes and lift your hips until your body forms a line from shoulders to knees. Pause, then lower slowly.",
  },
  {
    id: "plank",
    name: "Plank",
    kind: "time",
    amount: 20,
    instructions:
      "Forearms on the floor, elbows under shoulders. Hold a straight line from head to heels. Brace your stomach and don't let your hips sag. Drop to your knees if needed.",
  },
  {
    id: "knees",
    name: "Standing knee raises",
    kind: "time",
    amount: 30,
    instructions:
      "Stand tall. Lift one knee towards your chest, lower it, then switch. Keep a steady pace and hold a wall for balance if needed.",
  },
  {
    id: "stretch",
    name: "Gentle stretching",
    kind: "time",
    amount: 120,
    instructions:
      "Hamstrings, quads, chest and shoulders. Hold each stretch for 20 to 30 seconds without bouncing. Stretch to mild tension, never pain.",
  },
];

/** Swaps for the daily routine. Each keeps roughly the same demand. */
export const SUBSTITUTES: Omit<RoutineExercise, "id">[] = [
  { name: "Step-ups", kind: "reps", amount: 15, instructions: "Step up onto a low, stable step with one foot, then the other. Step down and alternate the lead leg." },
  { name: "Wall push-ups", kind: "reps", amount: 12, instructions: "Hands on a wall at shoulder height. Lean in, bending your elbows, then push back. Easier on wrists and shoulders." },
  { name: "Knee push-ups", kind: "reps", amount: 10, instructions: "Standard push-up from your knees. Keep a straight line from head to knees." },
  { name: "Reverse lunges", kind: "reps", amount: 12, instructions: "Step one foot back and lower until both knees are bent at about 90 degrees. Push back up and alternate legs." },
  { name: "Chair sit-to-stand", kind: "reps", amount: 12, instructions: "Sit on a sturdy chair, stand without using your hands, sit back down with control." },
  { name: "Bird dog", kind: "time", amount: 30, instructions: "On all fours, extend the opposite arm and leg. Hold briefly, return and switch sides. Keep your back flat." },
  { name: "Dead bug", kind: "time", amount: 30, instructions: "Lie on your back, arms up, knees at 90 degrees. Lower the opposite arm and leg slowly, keeping your lower back on the floor." },
  { name: "Jumping jacks", kind: "time", amount: 30, instructions: "Jump your feet out while raising your arms, then return. Step side to side for a low-impact version." },
  { name: "Skater steps", kind: "time", amount: 30, instructions: "Like a speed skater. Hop sideways onto your right foot, bending the knee, and sweep your left foot behind your right ankle without putting it down. Swing your arms across. Then push off to the left and land on your left foot. To keep it low impact, step instead of hopping and tap the back foot down." },
  { name: "Shadow boxing", kind: "time", amount: 30, instructions: "Feet staggered, hands up by your chin. Throw alternate straight punches at shoulder height, turning through your hips, and stay light on your feet." },
  { name: "Mountain climbers", kind: "time", amount: 30, instructions: "Start in a high plank, hands under shoulders. Drive one knee towards your chest, then switch legs quickly, keeping your hips level. Slow it to a step for an easier version." },
  { name: "Burpees", kind: "reps", amount: 8, instructions: "Squat, put your hands on the floor and jump or step your feet back to a plank. Jump or step them back in, stand and reach up. Leave out the jump to make it easier." },
  { name: "Side plank", kind: "time", amount: 40, instructions: "On one forearm, feet stacked, lift your hips into a straight line. The time is split: one side, then the other." },
  // Glutes
  { name: "Single-leg glute bridges", kind: "reps", amount: 12, instructions: "Lie on your back, one foot flat and the other leg straight. Squeeze your glutes and lift your hips until they line up with the straight leg. Lower slowly. Switch legs halfway." },
  { name: "Glute bridge march", kind: "time", amount: 30, instructions: "Lift into a glute bridge and hold your hips level while you lift one knee towards your chest, then the other. Don't let your hips drop or twist." },
  { name: "Donkey kicks", kind: "reps", amount: 20, instructions: "On all fours, keep one knee bent at 90 degrees and push that foot up towards the ceiling, squeezing your glute. Keep your back flat. Switch legs halfway." },
  // Core
  { name: "Hollow hold", kind: "time", amount: 20, instructions: "Lie on your back, press your lower back into the floor, then lift your shoulders and legs slightly with arms reaching past your head. Bend your knees to make it easier." },
  { name: "Reverse crunches", kind: "reps", amount: 12, instructions: "Lie on your back, knees bent over your hips. Use your lower abs to curl your hips off the floor towards your chest, then lower with control. No swinging." },
  { name: "Lying leg raises", kind: "reps", amount: 12, instructions: "Lie on your back, hands under your hips. Keep your legs straight and lower them slowly towards the floor, stopping before your lower back lifts, then raise them again. Bend your knees to make it easier." },
  { name: "Bicycle crunches", kind: "reps", amount: 20, instructions: "Lie on your back, hands lightly behind your head. Bring one knee in as you turn the opposite elbow towards it, straightening the other leg. Alternate sides slowly." },
  // Harder bodyweight moves, for when the standard ones feel easy.
  { name: "Diamond push-ups", kind: "reps", amount: 8, instructions: "A push-up with your hands close together under your chest, thumbs and index fingers touching. Keep your elbows close to your sides." },
  { name: "Decline push-ups", kind: "reps", amount: 8, instructions: "A push-up with your feet up on a step, sofa or chair. Keep a straight line from head to heels. The higher the feet, the harder it is." },
  { name: "Pike push-ups", kind: "reps", amount: 8, instructions: "Start in an upside-down V, hips high. Bend your elbows to lower the top of your head towards the floor between your hands, then press back up. Works the shoulders." },
  { name: "Archer push-ups", kind: "reps", amount: 6, instructions: "Hands wide. Lower towards one hand while the other arm straightens out to the side, then press up and switch sides. Count each side as one." },
  { name: "Plank up-downs", kind: "time", amount: 30, instructions: "From a forearm plank, press up onto one hand, then the other, into a high plank. Lower back down one arm at a time. Keep your hips still." },
  { name: "Jump squats", kind: "reps", amount: 12, instructions: "Squat down, then jump up explosively. Land softly with bent knees and go straight into the next squat." },
  { name: "Bulgarian split squats", kind: "reps", amount: 16, instructions: "Back foot up on a chair or step, front foot well forward. Lower until the front thigh is about level, then push up through the front heel. Half the reps on each leg." },
  { name: "Jumping lunges", kind: "reps", amount: 16, instructions: "From a lunge, jump and switch legs in the air, landing softly in a lunge on the other side. Step through instead of jumping to make it easier." },
  { name: "Cossack squats", kind: "reps", amount: 12, instructions: "Feet very wide. Sit down over one leg, keeping the other straight with toes up, then shift across to the other side. Go only as low as is comfortable." },
  { name: "Wall sit", kind: "time", amount: 45, instructions: "Back against a wall, slide down until your thighs are about level and knees over ankles. Hold, breathing steadily." },
  { name: "Single-leg hip thrusts", kind: "reps", amount: 16, instructions: "Shoulders on the edge of a sofa, one foot flat, the other leg lifted. Drive through the heel to lift your hips level, squeeze, lower. Half the reps on each leg." },
  { name: "Single-leg Romanian deadlifts", kind: "reps", amount: 16, instructions: "Stand on one leg with a soft knee. Hinge forward, reaching towards the floor as the other leg lifts behind you, back flat. Stand tall. Half on each leg." },
  { name: "V-ups", kind: "reps", amount: 10, instructions: "Lie flat, arms overhead. Lift your legs and upper body together to touch your toes, then lower with control. Bend your knees to make it easier." },
  { name: "Plank shoulder taps", kind: "time", amount: 30, instructions: "In a high plank, feet a little wide, tap one shoulder with the opposite hand, then switch. Keep your hips from rocking." },
  { name: "Squat thrusts", kind: "time", amount: 30, instructions: "Squat, hands to the floor, jump your feet back to a high plank, jump them back in and stand. Keep a steady pace." },
  { name: "Tuck jumps", kind: "reps", amount: 10, instructions: "Jump up and pull your knees towards your chest, then land softly on bent knees. Reset between jumps if you need to." },
];

/** Exercises made of several moves done in turn, splitting the time equally. */
export interface ExerciseStep {
  name: string;
  instructions: string;
}

const STRETCH: Record<string, ExerciseStep> = {
  hamstrings: { name: "Hamstrings", instructions: "Put one heel forward with the leg straight and toes up. Hinge at the hips with a straight back until you feel the back of the thigh. Switch legs halfway." },
  calves: { name: "Calves", instructions: "Hands on a wall, one foot back with the leg straight and the heel down, front knee bent. Lean in until you feel the calf. Switch legs halfway." },
  quads: { name: "Quads", instructions: "Face a wall with one hand on it. Hold the other ankle behind you, knees together and hips pushed slightly forward. Switch legs halfway." },
  hipFlexors: { name: "Hip flexors", instructions: "Kneel on one knee with the other foot flat in front. Tuck your hips under and ease them forward until you feel the front of the back hip. Switch sides halfway." },
  chest: { name: "Chest", instructions: "Clasp your hands behind your back, straighten your arms and lift them gently while opening your chest. Keep your shoulders down." },
  shoulders: { name: "Shoulders", instructions: "Bring one arm across your chest and hold it above the elbow with the other hand. Keep the shoulder down. Switch arms halfway." },
  upperBack: { name: "Upper back", instructions: "Reach both arms forward with your hands together and round your upper back, pushing your hands away. Let your head drop gently." },
};

/*
 * The cool-down stretch covers the whole body every day, one stretch from each area,
 * rotating so the same pair of legs stretches doesn't come up day after day:
 * back of the legs, front of the hips and thighs, chest, and shoulders or upper back.
 */
const STRETCH_SLOTS: (keyof typeof STRETCH)[][] = [
  ["hamstrings", "calves"],
  ["quads", "hipFlexors"],
  ["chest"],
  ["shoulders", "upperBack"],
];

/** The moves inside a combined exercise, such as today's stretches. `date` is YYYY-MM-DD. */
/*
 * Warm-ups that build with fitness: the same three minutes, raising the heart rate a little more as the
 * level goes up. For review by a PT.
 */
export const WARM_UP_STEPS: Record<string, ExerciseStep[]> = {
  "Warm-up: march to star jumps": [
    { name: "March or brisk walk", instructions: "March on the spot, knees to hip height, arms swinging." },
    { name: "Arm circles", instructions: "Keep marching gently and circle your arms forwards, then backwards." },
    { name: "Jumping jacks", instructions: "Star jumps: jump your feet out while raising your arms, then back. Step side to side for a low-impact version." },
  ],
  "Warm-up: march, star jumps and skaters": [
    { name: "March or brisk walk", instructions: "March on the spot, knees to hip height, arms swinging." },
    { name: "Jumping jacks", instructions: "Star jumps at a steady pace. Step side to side for a low-impact version." },
    { name: "Skater steps", instructions: "Like a speed skater: hop sideways onto one foot, sweep the other foot behind it without putting it down, then push off back the other way. Swing your arms across. Step instead of hopping to start, and build up the pace." },
  ],
};

/** Yoga poses done as a pair, splitting the time. */
/** One-sided holds: the time is split, left side then right, with a cue to switch. */
const SIDE_STEPS: Record<string, ExerciseStep[]> = {
  "Side plank": [
    { name: "Left side", instructions: "On your left forearm, elbow under your shoulder, feet stacked. Lift your hips into a straight line and hold." },
    { name: "Right side", instructions: "Switch to your right forearm, elbow under your shoulder, feet stacked. Lift your hips into a straight line and hold." },
  ],
};

const FLOW_STEPS: Record<string, ExerciseStep[]> = {
  "Warrior I and II": [
    { name: "Warrior I", instructions: "Front knee bent over the ankle, back foot turned out a little, hips facing forward. Reach both arms up. Thirty seconds, then switch legs." },
    { name: "Warrior II", instructions: "Open your hips and chest to the side, arms out level with your shoulders, looking past your front hand. Front knee over the ankle. Thirty seconds, then switch legs." },
  ],
};

export function stepsFor(exerciseName: string, date?: string): ExerciseStep[] | null {
  if (WARM_UP_STEPS[exerciseName]) return WARM_UP_STEPS[exerciseName];
  if (FLOW_STEPS[exerciseName]) return FLOW_STEPS[exerciseName];
  if (SIDE_STEPS[exerciseName]) return SIDE_STEPS[exerciseName];
  if (exerciseName.trim().toLowerCase() !== "gentle stretching") return null;
  const d = date ? new Date(`${date}T12:00:00`) : new Date();
  const day = Math.floor(d.getTime() / 86_400_000);
  // Offsets differ per slot so the pairs don't always change together.
  return STRETCH_SLOTS.map((options, i) => STRETCH[options[(day + Math.floor(day / 2) * i) % options.length]]);
}

export const MOBILITY_ROUTINE: Omit<RoutineExercise, "id">[] = [
  { name: "Cat-cow", kind: "time", amount: 60, instructions: "On all fours, alternate arching and rounding your back slowly with your breath." },
  { name: "Hip circles", kind: "time", amount: 60, instructions: "Hands on hips, draw slow circles in each direction." },
  { name: "Thoracic rotations", kind: "time", amount: 60, instructions: "On all fours, hand behind head, rotate your elbow up towards the ceiling then down. Switch sides halfway." },
  { name: "World's greatest stretch", kind: "time", amount: 60, instructions: "Lunge forward, place both hands inside the front foot, then rotate the inside arm to the ceiling. Switch sides halfway." },
  { name: "Child's pose", kind: "time", amount: 60, instructions: "Kneel, sit back on your heels and reach your arms forward. Breathe slowly." },
];

/*
 * Pilates and yoga days: one round each, about 15 minutes, on a mat. Sequences follow common
 * beginner mat classes. For review by a qualified Pilates or yoga instructor before release.
 */
export const PILATES_ROUTINE: Omit<RoutineExercise, "id">[] = [
  { name: "Pilates breathing", kind: "time", amount: 60, instructions: "Lie on your back, knees bent, feet flat. Breathe in through your nose into the sides of your ribs, then breathe out slowly and gently draw your belly button towards your spine. Keep your lower back relaxed on the mat." },
  { name: "The hundred", kind: "time", amount: 60, instructions: "Knees bent over your hips, curl your head and shoulders up. Pump your straight arms up and down by your sides, breathing in for five pumps and out for five. Keep your head down and knees bent to make it easier." },
  { name: "Roll-up", kind: "reps", amount: 6, instructions: "Lie with your legs straight and arms overhead. Bring your arms up, curl your chin to your chest and roll up one bone at a time to reach towards your toes, then roll back down slowly. Bend your knees, or roll only halfway, to make it easier." },
  { name: "Single-leg stretch", kind: "reps", amount: 16, instructions: "Head and shoulders curled up, pull one knee in with both hands as the other leg reaches out long. Switch legs with control. Keep your lower back on the mat." },
  { name: "Double-leg stretch", kind: "reps", amount: 8, instructions: "Curl up holding both shins. Breathe in and reach your arms past your ears and legs out long, then breathe out, circle your arms round and hug your knees back in." },
  { name: "Criss-cross", kind: "reps", amount: 16, instructions: "Hands behind your head, curl up and turn your ribs towards one knee as the other leg reaches out. Switch sides slowly. The turn comes from your waist, not your elbows." },
  { name: "Shoulder bridge", kind: "reps", amount: 8, instructions: "Lie on your back, knees bent. Tilt your pelvis and peel your spine off the mat one bone at a time until your hips are up, then roll back down from the top of your back to your tailbone." },
  { name: "Side-lying leg lifts", kind: "time", amount: 60, instructions: "Lie on one side, head on your arm, legs long and stacked. Lift the top leg to hip height and lower it slowly without letting your hips roll back. Switch sides halfway." },
  { name: "Swimming", kind: "time", amount: 30, instructions: "Lie on your front, arms and legs long. Lift your head, arms and legs slightly and flutter opposite arm and leg in small, quick movements. Keep your neck long and breathe steadily." },
  { name: "Swan", kind: "reps", amount: 6, instructions: "Lie on your front, hands under your shoulders. Press gently through your hands to lift your head and chest, keeping your hips on the mat, then lower slowly. Only go as high as feels comfortable for your lower back." },
  { name: "Saw", kind: "reps", amount: 8, instructions: "Sit tall, legs wide, arms out to the sides. Turn to one side and reach your opposite hand past your little toe, as if sawing it off. Sit back up and turn the other way. Bend your knees if your hamstrings are tight." },
  { name: "Spine stretch forward", kind: "reps", amount: 6, instructions: "Sit tall, legs straight and a little apart, arms forward. Breathe out and round forward from the top of your head, reaching for your feet, then roll back up to sitting." },
  { name: "Child's pose", kind: "time", amount: 60, instructions: "Kneel, sit back on your heels and reach your arms forward. Breathe slowly." },
];

export const YOGA_ROUTINE: Omit<RoutineExercise, "id">[] = [
  { name: "Seated breathing", kind: "time", amount: 60, instructions: "Sit cross-legged, on a cushion if your hips are tight. Sit tall, relax your shoulders and breathe slowly through your nose, letting the breath out be a little longer than the breath in." },
  { name: "Cat-cow", kind: "time", amount: 60, instructions: "On all fours, alternate arching and rounding your back slowly with your breath." },
  { name: "Downward dog", kind: "time", amount: 45, instructions: "From all fours, tuck your toes and lift your hips up and back into an upside-down V. Bend your knees as much as you need to keep your back long. Pedal your heels gently." },
  { name: "Sun salutations", kind: "reps", amount: 4, instructions: "Stand tall, then reach up. Fold forward, half lift, then step back to a plank. Lower to the floor and lift into a low cobra, then push back to downward dog. Step forward, fold, and rise up to standing. One breath for each move." },
  { name: "Warrior I and II", kind: "time", amount: 120, instructions: "Take a long step forward and bend your front knee over your ankle. Do both poses on one side, then switch sides." },
  { name: "Triangle pose", kind: "time", amount: 60, instructions: "Feet wide, front foot turned out. Reach forward over your front leg, then lower that hand to your shin or a block and reach the other arm up. Keep both sides of your waist long. Switch sides halfway." },
  { name: "Chair pose", kind: "time", amount: 30, instructions: "Feet together or hip-width apart, bend your knees and sit back as if into a chair. Reach your arms up beside your ears and keep your weight in your heels." },
  { name: "Tree pose", kind: "time", amount: 60, instructions: "Stand on one leg and place the other foot on your inner calf or thigh, never on the knee. Hands at your chest or overhead. Fix your eyes on one spot. Switch legs halfway. Keep a hand on a wall if you need to." },
  { name: "Low lunge", kind: "time", amount: 60, instructions: "Step one foot forward and lower the back knee to the mat. Ease your hips forward until you feel the front of the back hip, and reach your arms up if comfortable. Switch sides halfway." },
  { name: "Pigeon pose", kind: "time", amount: 60, instructions: "From all fours, bring one knee forward behind your wrist and lay the shin across the mat, back leg long behind you. Stay upright or fold forward. Switch sides halfway. If your knee complains, lie on your back and cross one ankle over the other knee instead." },
  { name: "Bridge pose", kind: "time", amount: 30, instructions: "Lie on your back, knees bent, feet flat. Press through your feet to lift your hips and hold, shoulders relaxed and arms long by your sides." },
  { name: "Supine twist", kind: "time", amount: 60, instructions: "Lie on your back, knees bent, and let both knees fall slowly to one side, arms out wide and shoulders on the mat. Switch sides halfway." },
  { name: "Final rest", kind: "time", amount: 60, instructions: "Lie on your back, legs long and arms by your sides, palms up. Let your whole body get heavy and breathe naturally." },
];

/*
 * Breathwork: slow, paced breathing. The app paces each breath in, hold and breath out.
 * No fast breathing or long breath holds. Stop and breathe normally if you feel dizzy.
 */
export interface BreathPattern {
  inhale: number;
  hold: number;
  exhale: number;
  /** Hold after breathing out. */
  holdOut: number;
}

export const BREATHWORK: (Omit<RoutineExercise, "id"> & { pattern: BreathPattern; use: string })[] = [
  { name: "Slow breathing", kind: "time", amount: 180, use: "Any time. About six breaths a minute.", pattern: { inhale: 5, hold: 0, exhale: 5, holdOut: 0 }, instructions: "Sit or lie comfortably. Breathe in through your nose as the circle grows and out as it shrinks, slow and smooth. Stop and breathe normally if you feel dizzy." },
  { name: "Box breathing", kind: "time", amount: 180, use: "To steady yourself before something stressful.", pattern: { inhale: 4, hold: 4, exhale: 4, holdOut: 4 }, instructions: "Breathe in for four, hold for four, out for four, hold for four. Keep the holds relaxed, without straining. Stop and breathe normally if you feel dizzy." },
  { name: "4-7-8 breathing", kind: "time", amount: 120, use: "In the evening, to wind down.", pattern: { inhale: 4, hold: 7, exhale: 8, holdOut: 0 }, instructions: "Breathe in through your nose for four, hold for seven, then breathe out slowly through your mouth for eight. If the hold is uncomfortable, shorten it. Stop and breathe normally if you feel dizzy." },
];

export function breathPatternFor(name: string): BreathPattern | null {
  return BREATHWORK.find((b) => b.name === name)?.pattern ?? null;
}

const SLOW_BREATHING = BREATHWORK[0];
const asExercise = ({ name, kind, amount, instructions }: Omit<RoutineExercise, "id">): Omit<RoutineExercise, "id"> => ({ name, kind, amount, instructions });

/** Recovery: mobility, then a few minutes of slow breathing. */
export const RECOVERY_ROUTINE: Omit<RoutineExercise, "id">[] = [...MOBILITY_ROUTINE, asExercise(SLOW_BREATHING)];
/** Light days finish with two minutes of slow breathing after the stretch. */
export const LIGHT_FINISH: Omit<RoutineExercise, "id"> = { ...asExercise(SLOW_BREATHING), amount: 120 };

export const MODE_INFO = {
  standard: { label: "Strength", note: "The full 15." },
  light: { label: "Strength, short", note: "Half the reps and time, with a breathing finish. For busy or low-energy days." },
  recovery: { label: "Recovery", note: "Five minutes of mobility, then slow breathing. For sore days or after a hard session." },
  pilates: { label: "Pilates", note: "Core, back and hips on the mat. Slow and controlled." },
  "pilates-short": { label: "Pilates, short", note: "Half the Pilates, for a busy day." },
  yoga: { label: "Yoga", note: "Flow, balance and stretch. Move with your breath." },
  "yoga-short": { label: "Yoga, short", note: "Half the yoga, for a busy day." },
  breathe: { label: "Breathwork", note: "A few minutes of paced breathing." },
} as const;

export const DAY_KINDS: { kind: DayKind; label: string }[] = [
  { kind: "strength", label: "Strength" },
  { kind: "pilates", label: "Pilates" },
  { kind: "yoga", label: "Yoga" },
  { kind: "recovery", label: "Recovery" },
];

/** The mode for a kind of day and whether it's the short version. Recovery has no short version. */
export function modeFor(kind: DayKind, short: boolean): RoutineMode {
  if (kind === "strength") return short ? "light" : "standard";
  if (kind === "recovery") return "recovery";
  return short ? `${kind}-short` : kind;
}

export function kindOf(mode: RoutineMode): DayKind | null {
  if (mode === "standard" || mode === "light") return "strength";
  if (mode === "pilates" || mode === "pilates-short") return "pilates";
  if (mode === "yoga" || mode === "yoga-short") return "yoga";
  if (mode === "recovery") return "recovery";
  return null;
}

export const isShort = (mode: RoutineMode) => mode === "light" || mode.endsWith("-short");

export const WORKOUT_CATEGORIES = [
  "HIIT",
  "Circuit training",
  "Weight training",
  "Running",
  "Cycling",
  "Swimming",
  "Walking",
  "Stair climber",
  "Cross-trainer",
  "Rowing machine",
  "Boxing",
  "Yoga",
  "Pilates",
  "Home workout",
  "Sport or other",
] as const;

export const DISTANCE_CATEGORIES = new Set(["Running", "Cycling", "Swimming", "Walking", "Rowing machine"]);
export const STRENGTH_CATEGORIES = new Set(["Weight training", "Circuit training", "Home workout", "HIIT"]);

export { FOOD_DB, type FoodItem, type FoodUnit } from "./foods";

export const DEFAULT_REMINDERS: Reminder[] = [
  { type: "workout", enabled: true, time: "07:30" },
  { type: "food", enabled: false, time: "20:00" },
  { type: "steps", enabled: false, time: "18:00" },
  { type: "water", enabled: false, time: "12:00" },
  // Three mornings a week gives a reliable trend without daily ups and downs.
  { type: "weigh-in", enabled: false, time: "07:00", days: [1, 3, 5] },
  { type: "weekly-review", enabled: true, time: "19:00", weekday: 0 },
  // Waist and other measurements move slowly: once a month is enough.
  { type: "measure", enabled: false, time: "08:00", monthDay: 1 },
];

/** Reminders as stored, plus any added since the user's state was created, in the default order. */
export function allReminders(saved: Reminder[]): Reminder[] {
  return DEFAULT_REMINDERS.map((d) => saved.find((r) => r.type === d.type) ?? d);
}

/** Whether a reminder is due on this date. */
export function reminderDueOn(r: Reminder, date: Date): boolean {
  if (r.monthDay !== undefined) return date.getDate() === r.monthDay;
  if (r.days) return r.days.includes(date.getDay());
  if (r.weekday !== undefined) return date.getDay() === r.weekday;
  return true;
}

export const REMINDER_LABELS: Record<Reminder["type"], string> = {
  workout: "Daily workout",
  food: "Food logging",
  steps: "Step goal",
  water: "Water",
  "weigh-in": "Weigh-in",
  "weekly-review": "Weekly review",
  measure: "Measurements",
};

export const REMINDER_MESSAGES: Record<Reminder["type"], string> = {
  workout: "Your 15 is ready when you are. Shorter than most meetings.",
  food: "A minute to log today's food. Rough is fine: nobody's marking it.",
  steps: "A ten-minute walk now is about 1,000 steps, and a change of scene.",
  water: "Time for a glass of water. Tea counts too.",
  "weigh-in": "Weigh-in: first thing, after the loo, before breakfast. The trend matters, not today's number.",
  "weekly-review": "Your weekly review is ready. It starts with what went well.",
  measure: "Measurement day. Waist first, at the same spot as last time: two minutes with a tape.",
};
