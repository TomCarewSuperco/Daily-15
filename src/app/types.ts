export type Sex = "female" | "male";
export type Experience = "beginner" | "intermediate" | "advanced";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very-active";
export type Goal =
  | "lose-fat"
  | "lose-weight"
  | "build-muscle"
  | "cardio"
  | "strength"
  | "maintain"
  | "health";

export interface Targets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  waterMl: number;
  steps: number;
  /** Daily active minutes: no longer shown; the weekly activity goal replaced it. */
  activeMinutes: number;
  /** Activity minutes a week, vigorous counting double. Defaults to 150. */
  weeklyActivity?: number;
  /** Daily limits. Optional for profiles created before they existed. */
  satFatG?: number;
  sugarsG?: number;
  saltG?: number;
}

export type FocusGoal = "cholesterol" | "sugar" | "salt" | "fibre" | "fruit-veg" | "alcohol" | "protein";

export interface HabitAnchor {
  id: string;
  /** In the user's own words, completing 'I'll do my 15 …'. */
  text: string;
  /** HH:MM, when the reminder fires. */
  time: string;
}

export interface Profile {
  name: string;
  /** Unit for body measurements; stored values are always centimetres. */
  lengthUnit?: "cm" | "in";
  /** How body weight is shown and typed. Stored in kg whatever this says. */
  weightUnit?: "kg" | "st" | "lb";
  age: number;
  sex: Sex;
  heightCm: number;
  startWeightKg: number;
  targetWeightKg: number;
  experience: Experience;
  activityLevel: ActivityLevel;
  goal: Goal;
  /** Extra areas to focus on in the weekly review. */
  focus?: FocusGoal[];
  /** The everyday moment the 15 is tied to, e.g. 'after my morning coffee'. */
  anchor?: HabitAnchor;
  targets: Targets;
  /** True once the user has edited targets by hand, so goal changes don't overwrite them. */
  targetsCustomised: boolean;
  /** Where the calorie target came from: the formula, or maintenance measured from the user's own data. */
  calorieBasis?: "formula" | "measured";
  /** When the user last accepted a calorie change from the weekly review. */
  adjustedAt?: string;
  /** Pregnancy or breastfeeding. Switches off calorie targets and weight-loss advice. */
  lifeStage?: { kind: "pregnant" | "breastfeeding"; dueDate?: string };
}

export type RoutineMode = "standard" | "light" | "recovery" | "pilates" | "pilates-short" | "yoga" | "yoga-short" | "breathe";

/** The kind of day: what the routine is for. Strength, Pilates and yoga each have a short version. */
export type DayKind = "strength" | "pilates" | "yoga" | "recovery";

export interface RoutineExercise {
  id: string;
  /** Which round of the main block this is, when the routine has more than one. */
  round?: number;
  name: string;
  kind: "reps" | "time";
  /** Reps, or seconds when kind is 'time'. */
  amount: number;
  instructions: string;
}

export type Feeling = "easy" | "right" | "hard";

export interface RoutineLog {
  date: string;
  mode: RoutineMode;
  completedIds: string[];
  finished: boolean;
  /** How the session felt, asked at the end. */
  feeling?: Feeling;
  /** Time spent in the player today, in seconds, across sessions. */
  seconds?: number;
  /** When the first session of the day started (ISO), so the day's quarter sits where the minute hand was. */
  startedAt?: string;
  /** Weights used that day, in kg, by exercise name. */
  weights?: Record<string, number>;
  /** The difficulty, rounds and per-exercise bias the day was done with, so changes made afterwards start tomorrow. */
  settings?: Pick<RoutineSettings, "level" | "rounds" | "bias">;
  /** What was done on each exercise, by exercise id: reps counted (or the target, if not counted), or seconds. */
  done?: Record<string, { name: string; kind: "reps" | "time"; amount: number }>;
  /** Other sessions finished the same day after the main one, such as breathwork in the evening. */
  extras?: RoutineMode[];
}

export interface RoutineSettings {
  /** Difficulty step. 0 is the default amounts; each step is about 15% more or less. */
  level: number;
  /** Times through the main exercises, between the warm-up and the stretch. */
  rounds: number;
  /** Rotate similar exercises day to day. */
  variety: boolean;
  /** Extra difficulty steps for individual exercises, by slot id (e.g. push-ups harder than the rest). */
  bias?: Record<string, number>;
  /** Exercises kept every day instead of rotating, by slot id: the exercise's name. */
  keep?: Record<string, string>;
  /** Weight held for an exercise, in kg, by exercise name (dumbbells for lunges, a kettlebell for squats). */
  weights?: Record<string, number>;
  /** Exercises the person doesn't want: left out of the rotation and the swap list. */
  hidden?: string[];
  /** Swap history by slot id: each exercise's score goes up when swapped in and down when swapped out. */
  swapScore?: Record<string, Record<string, number>>;
  /** The gym session last picked for a gym day: a My workouts id or a ready-made id. */
  gym?: string;
}

export type Intensity = "light" | "moderate" | "intense";

export interface SetEntry {
  reps: number;
  weightKg: number;
}

export interface ExerciseEntry {
  name: string;
  sets: SetEntry[];
}

export type RideKind = "road" | "commute" | "mtb" | "ebike" | "indoor" | "spin";

/** A ride's kind, height climbed and average power. The distance is kept in distanceKm. */
export interface RideDetail {
  kind?: RideKind;
  climbM?: number;
  /** Average watts from a power meter or smart trainer. */
  watts?: number;
  /** Normalised power from a bike computer: weights hard efforts more than average power does. */
  np?: number;
  /** Average heart rate, beats a minute. */
  avgHr?: number;
}

export type SwimStroke = "crawl" | "breaststroke" | "backstroke" | "butterfly" | "mixed";

/** A swim's stroke and where: lengths of a pool, or open water. The distance is kept in distanceKm. */
/** One block of a swim session: '10 × 100 m', '8 × 50 m kick'. */
export interface SwimSet {
  reps: number;
  metres: number;
  kind: "swim" | "drill" | "kick" | "pull";
  /** Rest after each rep, seconds. */
  restSec?: number;
}

export interface SwimDetail {
  stroke?: SwimStroke;
  where: "pool" | "open";
  poolM?: number;
  lengths?: number;
  /** Intervals and drills, when the session was swum in sets. */
  sets?: SwimSet[];
}

export interface Workout {
  id: string;
  date: string;
  category: string;
  name: string;
  durationMin: number;
  intensity: Intensity;
  distanceKm?: number;
  /** Runs and walks: outdoors or on a treadmill, the treadmill's incline, or metres climbed outdoors. */
  setting?: "outdoors" | "treadmill";
  inclinePct?: number;
  climbM?: number;
  /** Runs: steady, run and walk, intervals, or a race. */
  runStyle?: "steady" | "run-walk" | "intervals" | "race";
  /** Rides: the kind of ride, climbing and power. */
  ride?: RideDetail;
  /** Swims: stroke, pool length and lengths, or open water. */
  swim?: SwimDetail;
  /** Floors climbed, for stair climbers. */
  floors?: number;
  /** Calories burned as shown by the machine or a watch. For the record only: not added to the food budget. */
  kcalBurned?: number;
  /** kcalBurned is the app's estimate from time, intensity and weight, not a watch or machine figure. */
  kcalEstimated?: boolean;
  restSec?: number;
  exercises: ExerciseEntry[];
  notes?: string;
  /** How hard the session felt, asked at the end of a guided session. */
  feeling?: Feeling;
  /** True when nobody said how hard it was (a guided session saved without answering): intensity is a placeholder. */
  unrated?: boolean;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  category: string;
  intensity: Intensity;
  exercises: ExerciseEntry[];
}

export type Meal = "breakfast" | "lunch" | "dinner" | "snacks";

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  /** Optional: unknown for older entries and some products. Grams. */
  satFat?: number;
  sugars?: number;
  salt?: number;
}

/** 'dried' is dried fruit: 30 g a portion rather than 80 g. */
export type FiveADayKind = "fv" | "juice" | "pulses" | "dried";

export interface Commitment {
  id: string;
  text: string;
  /** The weekly review point it came from. */
  sourceId?: string;
  /** First day of its seven days. */
  start: string;
  /** Days it was kept. */
  ticks: string[];
}

export interface DayIntention {
  id: string;
  text: string;
  /** true = did it, false = didn't, absent = not answered yet. */
  done?: boolean;
}

export type RoughLevel = "lighter" | "typical" | "heavier" | "blowout";

export interface FoodEntry extends Nutrients {
  id: string;
  date: string;
  meal: Meal;
  name: string;
  portion: string;
  /** True for database, barcode or default values the user hasn't confirmed. */
  estimated: boolean;
  /** Fruit and vegetable portions (80 g each), before the daily caps on juice and pulses. */
  fiveADay?: number;
  fiveADayKind?: FiveADayKind;
  alcoholUnits?: number;
  caffeineMg?: number;
  /** A restaurant or takeaway meal, from Eating out. */
  out?: boolean;
  /** An estimate for a day, or the rest of a day, that wasn't logged: how it compared with a typical day. */
  rough?: RoughLevel;
  /** Part of an occasion logged from its set menu, such as Christmas Day. */
  occasion?: "christmas" | "boxing";
  /** Whether the estimate covers the whole day or only the meals not logged. */
  roughScope?: "day" | "rest";
  /** How the portion was chosen, so the amount can be changed later. Absent on older entries. */
  source?: {
    name: string;
    base: Nutrients;
    per: number;
    baseUnit: "g" | "ml" | "serving";
    units: { name: string; plural: string; g: number }[];
    unitIdx: number;
    qty: number;
    estimated: boolean;
    fiveADay?: FiveADayKind;
    abv?: number;
    caffeine?: number;
    /** Logged lighter (-1) or richer (1) than the listed recipe. */
    style?: { level: -1 | 0 | 1; typical: Nutrients; name: string };
    /** A branded product: its label gives the recipe, so there's no lighter or richer version. */
    branded?: boolean;
  };
}

/** A food the user entered by hand and saved, with its everyday serving. */
export interface CustomFood extends Nutrients {
  id: string;
  name: string;
  /** Values are per this many grams or millilitres, or per one serving. */
  per: number;
  unit: "g" | "ml" | "serving";
  units: { name: string; plural: string; g: number }[];
}

export interface SavedMeal extends Nutrients {
  id: string;
  name: string;
  portion: string;
  /** The foods in a saved meal, logged as separate entries. Absent on recipes and older saves. */
  items?: Omit<FoodEntry, "id" | "date" | "meal">[];
}

export interface ActivityDay {
  date: string;
  steps: number;
  distanceKm: number;
  activeMinutes: number;
  activityKcal: number;
}

export interface WeightEntry {
  id: string;
  date: string;
  kg: number;
  /** Local time of the weigh-in, 'HH:MM', when known. Later in the day reads heavier. */
  time?: string;
}

export interface MeasurementEntry {
  id: string;
  date: string;
  waistCm?: number;
  chestCm?: number;
  hipsCm?: number;
  armCm?: number;
  thighCm?: number;
}

export interface ProgressPhoto {
  id: string;
  date: string;
  dataUrl: string;
}

export type ReminderType = "workout" | "food" | "steps" | "water" | "weigh-in" | "weekly-review" | "measure";

export interface Reminder {
  type: ReminderType;
  enabled: boolean;
  time: string;
  /** 0 = Sunday. Used by weekly reminders only. */
  weekday?: number;
  /** Weigh-in: several days a week (0 = Sunday), in place of `weekday`. */
  days?: number[];
  /** Monthly reminders: the day of the month. */
  monthDay?: number;
}

export interface AppState {
  version: 1;
  profile: Profile | null;
  routine: RoutineExercise[];
  routineSettings?: RoutineSettings;
  routineLogs: Record<string, RoutineLog>;
  restDays: string[];
  /** Rest days taken because of illness: they don't count towards the weekly allowance. Nothing else about the reason is kept. */
  sickDays?: string[];
  workouts: Workout[];
  templates: WorkoutTemplate[];
  foods: FoodEntry[];
  savedMeals: SavedMeal[];
  customFoods: CustomFood[];
  /** Weekly commitments chosen from the weekly review. */
  commitments?: Commitment[];
  /** One food choice per day, picked after the daily 15; done is set when the user answers in the evening. */
  intentions?: Record<string, DayIntention>;
  /** Days whose food diary the user marked complete (locked), as dates. */
  foodDiaryDone?: string[];
  /** Supplements ticked off per day, keyed by date. */
  supplements?: Record<string, string[]>;
  water: Record<string, number>;
  activity: Record<string, ActivityDay>;
  weights: WeightEntry[];
  measurements: MeasurementEntry[];
  photos: ProgressPhoto[];
  reminders: Reminder[];
  /** Apple Health or Health Connect link, native app only. */
  health?: { connected: boolean; lastSync?: string };
}
