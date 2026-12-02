import type { Nutrients, Reminder, RoutineExercise } from "./types";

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
  { name: "Skater steps", kind: "time", amount: 30, instructions: "Step wide to one side and bring the other foot behind you, then step back the other way. Add a small hop to make it harder, or keep it low impact." },
  { name: "Shadow boxing", kind: "time", amount: 30, instructions: "Feet staggered, hands up by your chin. Throw alternate straight punches at shoulder height, turning through your hips, and stay light on your feet." },
  { name: "Mountain climbers", kind: "time", amount: 30, instructions: "Start in a high plank, hands under shoulders. Drive one knee towards your chest, then switch legs quickly, keeping your hips level. Slow it to a step for an easier version." },
  { name: "Burpees", kind: "reps", amount: 8, instructions: "Squat, put your hands on the floor and jump or step your feet back to a plank. Jump or step them back in, stand and reach up. Leave out the jump to make it easier." },
  { name: "Side plank", kind: "time", amount: 20, instructions: "On one forearm, feet stacked, lift your hips. Split the time between sides." },
  // Glutes
  { name: "Single-leg glute bridges", kind: "reps", amount: 12, instructions: "Lie on your back, one foot flat and the other leg straight. Squeeze your glutes and lift your hips until they line up with the straight leg. Lower slowly. Switch legs halfway." },
  { name: "Glute bridge march", kind: "time", amount: 30, instructions: "Lift into a glute bridge and hold your hips level while you lift one knee towards your chest, then the other. Don't let your hips drop or twist." },
  { name: "Donkey kicks", kind: "reps", amount: 20, instructions: "On all fours, keep one knee bent at 90 degrees and push that foot up towards the ceiling, squeezing your glute. Keep your back flat. Switch legs halfway." },
  // Core
  { name: "Hollow hold", kind: "time", amount: 20, instructions: "Lie on your back, press your lower back into the floor, then lift your shoulders and legs slightly with arms reaching past your head. Bend your knees to make it easier." },
  { name: "Reverse crunches", kind: "reps", amount: 12, instructions: "Lie on your back, knees bent over your hips. Use your lower abs to curl your hips off the floor towards your chest, then lower with control. No swinging." },
  { name: "Lying leg raises", kind: "reps", amount: 12, instructions: "Lie on your back, hands under your hips. Keep your legs straight and lower them slowly towards the floor, stopping before your lower back lifts, then raise them again. Bend your knees to make it easier." },
  { name: "Bicycle crunches", kind: "reps", amount: 20, instructions: "Lie on your back, hands lightly behind your head. Bring one knee in as you turn the opposite elbow towards it, straightening the other leg. Alternate sides slowly." },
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
    { name: "Skater steps", instructions: "Step or hop side to side, swinging your arms across. Build up the pace." },
  ],
};

export function stepsFor(exerciseName: string, date?: string): ExerciseStep[] | null {
  if (WARM_UP_STEPS[exerciseName]) return WARM_UP_STEPS[exerciseName];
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

/** Scales the default routine. Light halves volume. Recovery swaps to mobility. */
export const MODE_INFO = {
  standard: { label: "Standard", note: "The full 15." },
  light: { label: "Light", note: "Half the reps and time. Use it on busy or low-energy days." },
  recovery: { label: "Recovery", note: "Five minutes of mobility. Use it when sore or after a hard session." },
} as const;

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
  { type: "weigh-in", enabled: false, time: "07:00", weekday: 1 },
  { type: "weekly-review", enabled: true, time: "19:00", weekday: 0 },
];

export const REMINDER_LABELS: Record<Reminder["type"], string> = {
  workout: "Daily workout",
  food: "Food logging",
  steps: "Step goal",
  water: "Water",
  "weigh-in": "Weigh-in",
  "weekly-review": "Weekly review",
};

export const REMINDER_MESSAGES: Record<Reminder["type"], string> = {
  workout: "Your 15 is ready when you are. Shorter than most meetings.",
  food: "A minute to log today's food. Rough is fine: nobody's marking it.",
  steps: "A ten-minute walk now is about 1,000 steps, and a change of scene.",
  water: "Time for a glass of water. Tea counts too.",
  "weigh-in": "Weigh-in day. Same time, same conditions.",
  "weekly-review": "Your weekly review is ready. It starts with what went well.",
};
