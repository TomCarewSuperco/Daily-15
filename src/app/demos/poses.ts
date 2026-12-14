/*
 * Two-position line drawings for each exercise, drawn in a 120 x 100 box with
 * the floor at y = 92. The figure faces right. "f" limbs are nearest the
 * viewer and drawn solid; "b" limbs are further away and drawn lighter.
 * c is an optional mid-back point for curved spines (cat-cow).
 */

export type Pt = [number, number];

export interface Pose {
  h: Pt; // head centre
  s: Pt; // shoulders
  p: Pt; // pelvis
  c?: Pt; // mid-back control point
  fe: Pt; fh: Pt; be: Pt; bh: Pt; // elbows and hands
  fk: Pt; ff: Pt; bk: Pt; bf: Pt; // knees and feet
}

export type Prop = "box" | "wall" | "chair" | "mat" | "bench";

/** Equipment held by the figure. Barbells in side view are drawn end-on, as a plate. */
export interface Held {
  kind: "dumbbell" | "barbell" | "kettlebell";
  /** Where it sits: in the hands (default) or across the upper back. */
  at?: "hands" | "back";
}

export interface Demo {
  a: Pose;
  b: Pose;
  /** Seconds for one full A to B to A cycle. */
  period: number;
  /** A pose passed through between A and B, such as the airborne moment of a hop. */
  mid?: Pose;
  /** Share of each half-cycle spent still at A and at B, so each end position reads. Default 0.05. */
  hold?: number;
  prop?: Prop;
  /** Front view rather than side view. */
  front?: boolean;
  held?: Held;
}

const stand: Pose = {
  h: [60, 13], s: [60, 24], p: [60, 52],
  fe: [61, 37], fh: [62, 49], be: [59, 37], bh: [58, 49],
  fk: [60, 72], ff: [60, 92], bk: [60, 72], bf: [60, 92],
};

const pose = (base: Pose, over: Partial<Pose>): Pose => ({ ...base, ...over });

/** The same pose seen from the other side: in a front view, left and right swap. */
const mirror = (q: Pose): Pose => {
  const m = (pt: Pt): Pt => [120 - pt[0], pt[1]];
  return { h: m(q.h), s: m(q.s), p: m(q.p), fe: m(q.be), fh: m(q.bh), be: m(q.fe), bh: m(q.fh), fk: m(q.bk), ff: m(q.bf), bk: m(q.fk), bf: m(q.ff) };
};

/** Skater landing, front view: on the right leg with the knee bent, the left foot swept behind it off the floor, arms swung across. */
const skaterLand: Pose = {
  h: [81, 30], s: [79, 41], p: [73, 63],
  fe: [95, 36], fh: [104, 28], be: [75, 53], bh: [86, 60],
  fk: [88, 76], ff: [91, 92], bk: [79, 80], bf: [101, 86],
};

const fours: Pose = {
  h: [86, 61], s: [76, 66], p: [46, 70],
  fe: [76, 79], fh: [76, 92], be: [75, 79], bh: [75, 92],
  fk: [47, 89], ff: [27, 91], bk: [46, 89], bf: [26, 91],
};

const lyingBack: Pose = {
  h: [19, 84], s: [30, 87], p: [56, 87],
  fe: [42, 90], fh: [54, 91], be: [41, 90], bh: [53, 91],
  fk: [68, 73], ff: [80, 91], bk: [67, 74], bf: [79, 91],
};

const pushUp: Pose = {
  h: [82, 63], s: [74, 67], p: [50, 77],
  fe: [74, 80], fh: [74, 92], be: [73, 80], bh: [73, 92],
  fk: [32, 85], ff: [15, 92], bk: [32, 85], bf: [15, 92],
};

export const DEMOS: Record<string, Demo> = {
  march: {
    period: 1.4,
    a: pose(stand, { fk: [76, 57], ff: [77, 75], fe: [54, 36], fh: [51, 47], be: [66, 35], bh: [73, 29] }),
    b: pose(stand, { bk: [76, 57], bf: [77, 75], be: [54, 36], bh: [51, 47], fe: [66, 35], fh: [73, 29] }),
  },
  squat: {
    period: 2.6,
    a: pose(stand, { fe: [72, 25], fh: [84, 25], be: [71, 26], bh: [83, 26] }),
    b: { h: [70, 41], s: [64, 50], p: [47, 70], fe: [76, 49], fh: [88, 48], be: [75, 50], bh: [87, 49], fk: [66, 72], ff: [60, 92], bk: [65, 72], bf: [59, 92] },
  },
  pushup: {
    period: 2.6,
    a: pushUp,
    b: { h: [87, 79], s: [78, 82], p: [52, 86], fe: [65, 82], fh: [74, 92], be: [64, 83], bh: [73, 92], fk: [33, 89], ff: [15, 92], bk: [33, 89], bf: [15, 92] },
  },
  bridge: {
    period: 3,
    prop: "mat",
    a: lyingBack,
    b: pose(lyingBack, { p: [53, 70], fk: [69, 67], bk: [68, 68] }),
  },
  plank: {
    period: 4,
    prop: "mat",
    a: { h: [87, 72], s: [78, 76], p: [50, 79], fe: [78, 90], fh: [91, 91], be: [77, 90], bh: [90, 91], fk: [32, 85], ff: [14, 91], bk: [32, 85], bf: [14, 91] },
    b: { h: [87, 71], s: [78, 75], p: [50, 78], fe: [78, 90], fh: [91, 91], be: [77, 90], bh: [90, 91], fk: [32, 84], ff: [14, 91], bk: [32, 84], bf: [14, 91] },
  },
  kneeRaise: {
    period: 1.8,
    a: pose(stand, { fk: [77, 45], ff: [80, 63], fe: [52, 38], fh: [49, 49], be: [67, 34], bh: [75, 28] }),
    b: pose(stand, { bk: [77, 45], bf: [80, 63], be: [52, 38], bh: [49, 49], fe: [67, 34], fh: [75, 28] }),
  },
  stretch: {
    period: 5,
    a: pose(stand, { fk: [66, 72], ff: [72, 92] }),
    b: { h: [86, 35], s: [78, 41], p: [56, 54], fe: [80, 54], fh: [81, 66], be: [79, 55], bh: [80, 67], fk: [69, 73], ff: [82, 92], bk: [55, 73], bf: [51, 92] },
  },
  stepUp: {
    period: 2.6,
    prop: "box",
    a: pose(stand, { h: [50, 13], s: [50, 24], p: [50, 52], fe: [51, 37], fh: [52, 49], be: [49, 37], bh: [48, 49], fk: [64, 66], ff: [70, 84], bk: [50, 72], bf: [50, 92] }),
    b: pose(stand, { h: [74, 6], s: [74, 17], p: [73, 45], fe: [75, 30], fh: [76, 42], be: [73, 30], bh: [72, 42], fk: [73, 65], ff: [73, 84], bk: [64, 62], bf: [58, 78] }),
  },
  wallPushup: {
    period: 2.4,
    prop: "wall",
    a: { h: [87, 26], s: [80, 34], p: [64, 57], fe: [90, 33], fh: [100, 31], be: [90, 34], bh: [100, 32], fk: [57, 75], ff: [50, 92], bk: [57, 75], bf: [50, 92] },
    b: { h: [95, 29], s: [88, 36], p: [69, 57], fe: [90, 47], fh: [100, 33], be: [89, 48], bh: [100, 34], fk: [59, 75], ff: [50, 92], bk: [59, 75], bf: [50, 92] },
  },
  kneePushup: {
    period: 2.6,
    prop: "mat",
    a: { h: [84, 63], s: [76, 67], p: [55, 76], fe: [76, 80], fh: [76, 92], be: [75, 80], bh: [75, 92], fk: [40, 89], ff: [25, 79], bk: [40, 89], bf: [25, 79] },
    b: { h: [89, 79], s: [80, 82], p: [57, 85], fe: [67, 83], fh: [76, 92], be: [66, 84], bh: [75, 92], fk: [40, 90], ff: [25, 80], bk: [40, 90], bf: [25, 80] },
  },
  lunge: {
    period: 2.8,
    a: stand,
    b: { h: [61, 30], s: [60, 41], p: [58, 68], fe: [60, 54], fh: [61, 66], be: [59, 54], bh: [58, 66], fk: [76, 70], ff: [75, 92], bk: [48, 87], bf: [31, 90] },
  },
  sitToStand: {
    period: 3,
    prop: "chair",
    a: { h: [53, 32], s: [50, 42], p: [42, 64], fe: [58, 46], fh: [52, 40], be: [57, 47], bh: [51, 41], fk: [62, 65], ff: [65, 92], bk: [61, 66], bf: [64, 92] },
    b: { h: [62, 13], s: [61, 24], p: [59, 52], fe: [69, 30], fh: [63, 25], be: [68, 31], bh: [62, 26], fk: [62, 72], ff: [65, 92], bk: [61, 72], bf: [64, 92] },
  },
  birdDog: {
    period: 3.2,
    prop: "mat",
    a: fours,
    b: pose(fours, { fe: [88, 64], fh: [100, 62], bk: [28, 70], bf: [10, 69] }),
  },
  deadBug: {
    period: 3.2,
    prop: "mat",
    a: { h: [19, 84], s: [30, 87], p: [56, 87], fe: [30, 74], fh: [30, 62], be: [31, 74], bh: [31, 62], fk: [56, 68], ff: [74, 68], bk: [57, 68], bf: [75, 68] },
    b: { h: [19, 84], s: [30, 87], p: [56, 87], fe: [20, 79], fh: [8, 81], be: [31, 74], bh: [31, 62], fk: [56, 68], ff: [74, 68], bk: [74, 81], bf: [92, 84] },
  },
  singleLegBridge: {
    period: 3,
    prop: "mat",
    a: pose(lyingBack, { fk: [72, 85], ff: [89, 83] }),
    b: pose(lyingBack, { p: [53, 70], bk: [68, 68], bf: [79, 91], fk: [70, 64], ff: [87, 58] }),
  },
  bridgeMarch: {
    period: 2.4,
    prop: "mat",
    a: pose(lyingBack, { p: [53, 70], fk: [62, 55], ff: [74, 57], bk: [68, 68], bf: [79, 91] }),
    b: pose(lyingBack, { p: [53, 70], bk: [62, 55], bf: [74, 57], fk: [68, 68], ff: [79, 91] }),
  },
  donkeyKick: {
    period: 2.4,
    prop: "mat",
    a: fours,
    b: pose(fours, { fk: [29, 68], ff: [28, 50] }),
  },
  hollowHold: {
    period: 4,
    prop: "mat",
    a: { h: [25, 79], s: [35, 83], p: [60, 88], fe: [24, 80], fh: [12, 76], be: [25, 81], bh: [13, 77], fk: [78, 84], ff: [96, 79], bk: [77, 85], bf: [95, 80] },
    b: { h: [25, 78], s: [35, 82], p: [60, 88], fe: [24, 79], fh: [12, 75], be: [25, 80], bh: [13, 76], fk: [78, 83], ff: [96, 78], bk: [77, 84], bf: [95, 79] },
  },
  reverseCrunch: {
    period: 2.6,
    prop: "mat",
    a: { h: [19, 84], s: [30, 87], p: [56, 87], fe: [42, 90], fh: [54, 91], be: [41, 90], bh: [53, 91], fk: [57, 69], ff: [73, 69], bk: [56, 70], bf: [72, 70] },
    b: { h: [19, 84], s: [30, 87], p: [57, 82], fe: [42, 90], fh: [54, 91], be: [41, 90], bh: [53, 91], fk: [45, 66], ff: [53, 54], bk: [44, 67], bf: [52, 55] },
  },
  bicycleCrunch: {
    // Shoulders curled up, hands at the head; one knee in towards the chest while the other leg straightens.
    period: 2.2,
    prop: "mat",
    a: { h: [26, 73], s: [34, 80], p: [58, 87], fe: [42, 72], fh: [27, 70], be: [41, 73], bh: [28, 71], fk: [50, 68], ff: [64, 76], bk: [76, 84], bf: [94, 81] },
    b: { h: [26, 73], s: [34, 80], p: [58, 87], fe: [41, 73], fh: [28, 71], be: [42, 72], bh: [27, 70], bk: [50, 68], bf: [64, 76], fk: [76, 84], ff: [94, 81] },
  },
  jumpingJack: {
    period: 1.1,
    front: true,
    a: { h: [60, 13], s: [60, 24], p: [60, 52], fe: [66, 36], fh: [68, 48], be: [54, 36], bh: [52, 48], fk: [62, 72], ff: [62, 92], bk: [58, 72], bf: [58, 92] },
    b: { h: [60, 13], s: [60, 24], p: [60, 51], fe: [70, 16], fh: [77, 5], be: [50, 16], bh: [43, 5], fk: [68, 71], ff: [75, 91], bk: [52, 71], bf: [45, 91] },
  },
  // Bound side to side like a speed skater. Each landing holds for a beat on one bent leg, the other
  // foot swept behind it and off the floor, arms swung across; between them the figure is in the air.
  skaterStep: {
    period: 2.4,
    hold: 0.3,
    front: true,
    a: skaterLand,
    mid: { h: [60, 8], s: [60, 19], p: [60, 44], fe: [70, 29], fh: [73, 39], be: [50, 29], bh: [47, 39], fk: [69, 58], ff: [63, 72], bk: [51, 58], bf: [57, 72] },
    b: mirror(skaterLand),
  },

  // Staggered stance, alternate straight punches.
  shadowBox: {
    period: 1,
    a: { h: [58, 13], s: [58, 24], p: [58, 52], fe: [70, 26], fh: [83, 24], be: [53, 33], bh: [61, 27], fk: [64, 72], ff: [68, 92], bk: [52, 72], bf: [46, 92] },
    b: { h: [60, 13], s: [60, 24], p: [58, 52], fe: [65, 33], fh: [67, 26], be: [71, 26], bh: [85, 24], fk: [64, 72], ff: [68, 92], bk: [52, 72], bf: [46, 92] },
  },
  sidePlank: {
    period: 4,
    prop: "mat",
    front: true,
    a: { h: [88, 64], s: [80, 70], p: [52, 79], fe: [80, 90], fh: [92, 91], be: [81, 57], bh: [82, 45], fk: [33, 85], ff: [14, 91], bk: [33, 84], bf: [14, 90] },
    b: { h: [88, 62], s: [80, 68], p: [52, 75], fe: [80, 90], fh: [92, 91], be: [81, 55], bh: [82, 43], fk: [33, 83], ff: [14, 91], bk: [33, 82], bf: [14, 90] },
  },
  catCow: {
    period: 4,
    prop: "mat",
    a: pose(fours, { h: [87, 57], c: [61, 76] }),
    b: pose(fours, { h: [84, 72], c: [61, 56] }),
  },
  hipCircles: {
    period: 2.4,
    front: true,
    a: { h: [60, 13], s: [60, 24], p: [55, 52], fe: [69, 36], fh: [63, 50], be: [51, 36], bh: [57, 50], fk: [59, 72], ff: [64, 92], bk: [52, 72], bf: [55, 92] },
    b: { h: [60, 13], s: [60, 24], p: [65, 52], fe: [69, 36], fh: [70, 50], be: [51, 36], bh: [58, 50], fk: [68, 72], ff: [66, 92], bk: [61, 72], bf: [56, 92] },
  },
  thoracic: {
    period: 3.2,
    prop: "mat",
    a: pose(fours, { be: [70, 79], bh: [82, 62] }),
    b: pose(fours, { be: [72, 47], bh: [83, 58] }),
  },
  worldsGreatest: {
    period: 4,
    a: { h: [92, 54], s: [84, 59], p: [60, 72], fe: [84, 74], fh: [84, 91], be: [83, 74], bh: [83, 91], fk: [78, 70], ff: [81, 92], bk: [42, 82], bf: [24, 91] },
    b: { h: [92, 52], s: [84, 58], p: [60, 72], fe: [85, 44], fh: [86, 31], be: [83, 74], bh: [83, 91], fk: [78, 70], ff: [81, 92], bk: [42, 82], bf: [24, 91] },
  },
  hamstringStretch: {
    period: 5,
    a: { h: [86, 35], s: [78, 41], p: [56, 54], fe: [80, 54], fh: [81, 66], be: [79, 55], bh: [80, 67], fk: [69, 73], ff: [82, 92], bk: [55, 73], bf: [51, 92] },
    b: { h: [88, 38], s: [80, 44], p: [56, 55], fe: [82, 57], fh: [83, 69], be: [81, 58], bh: [82, 70], fk: [69, 73], ff: [82, 92], bk: [55, 74], bf: [51, 92] },
  },
  // Facing a wall, one hand on it; the near leg bent behind, hand holding the ankle, knees together.
  quadStretch: {
    period: 5,
    prop: "wall",
    a: { h: [80, 13], s: [79, 24], p: [78, 52], fe: [67, 38], fh: [58, 55], be: [90, 27], bh: [100, 26], fk: [73, 72], ff: [57, 59], bk: [80, 72], bf: [80, 92] },
    b: { h: [81, 13], s: [80, 24], p: [79, 52], fe: [67, 39], fh: [57, 54], be: [91, 27], bh: [100, 26], fk: [72, 72], ff: [56, 58], bk: [81, 72], bf: [81, 92] },
  },

  // Hands on a wall, back leg straight with the heel down, front knee bent.
  calfStretch: {
    period: 5,
    prop: "wall",
    a: { h: [88, 21], s: [84, 31], p: [66, 54], fe: [92, 32], fh: [100, 29], be: [92, 33], bh: [100, 30], fk: [80, 72], ff: [82, 92], bk: [54, 73], bf: [42, 92] },
    b: { h: [90, 23], s: [86, 33], p: [68, 55], fe: [93, 34], fh: [100, 31], be: [93, 35], bh: [100, 32], fk: [83, 72], ff: [82, 92], bk: [55, 73], bf: [42, 92] },
  },
  // Half-kneeling: back knee down, tuck the hips and press them forward.
  hipFlexorStretch: {
    period: 5,
    prop: "mat",
    a: { h: [60, 24], s: [60, 35], p: [58, 63], fe: [54, 47], fh: [55, 60], be: [66, 47], bh: [63, 60], fk: [78, 72], ff: [78, 91], bk: [46, 89], bf: [27, 91] },
    b: { h: [64, 25], s: [64, 36], p: [63, 64], fe: [58, 48], fh: [59, 61], be: [70, 48], bh: [67, 61], fk: [80, 72], ff: [78, 91], bk: [48, 89], bf: [27, 91] },
  },
  // Arms reaching forward, hands together, rounding the upper back.
  upperBackStretch: {
    period: 5,
    a: { h: [64, 16], s: [61, 27], p: [58, 52], c: [57, 38], fe: [71, 31], fh: [82, 33], be: [71, 32], bh: [82, 34], fk: [61, 72], ff: [60, 92], bk: [59, 72], bf: [58, 92] },
    b: { h: [65, 20], s: [62, 29], p: [57, 52], c: [54, 39], fe: [72, 33], fh: [84, 35], be: [72, 34], bh: [84, 36], fk: [61, 72], ff: [60, 92], bk: [59, 72], bf: [58, 92] },
  },



  chestStretch: {
    period: 5,
    a: { h: [62, 13], s: [60, 24], p: [59, 52], fe: [53, 36], fh: [47, 47], be: [54, 36], bh: [48, 48], fk: [60, 72], ff: [60, 92], bk: [59, 72], bf: [59, 92] },
    b: { h: [64, 13], s: [62, 24], p: [59, 52], fe: [50, 31], fh: [40, 37], be: [51, 32], bh: [41, 38], fk: [60, 72], ff: [60, 92], bk: [59, 72], bf: [59, 92] },
  },
  shoulderStretch: {
    // Front view: the left arm straight across the chest, the right hand pulling it in just above the elbow.
    period: 5,
    front: true,
    a: { h: [60, 13], s: [60, 24], p: [60, 52], fe: [53, 27], fh: [39, 29], be: [45, 39], bh: [51, 30], fk: [63, 72], ff: [65, 92], bk: [57, 72], bf: [55, 92] },
    b: { h: [60, 13], s: [60, 24], p: [60, 52], fe: [51, 26], fh: [36, 26], be: [44, 38], bh: [49, 29], fk: [63, 72], ff: [65, 92], bk: [57, 72], bf: [55, 92] },
  },
  childsPose: {
    period: 5,
    prop: "mat",
    a: { h: [73, 83], s: [64, 80], p: [40, 77], fe: [78, 88], fh: [92, 90], be: [77, 88], bh: [91, 90], fk: [57, 89], ff: [37, 91], bk: [57, 89], bf: [37, 91] },
    b: { h: [73, 81], s: [64, 77], p: [40, 75], fe: [78, 87], fh: [92, 90], be: [77, 87], bh: [91, 90], fk: [57, 89], ff: [37, 91], bk: [57, 89], bf: [37, 91] },
  },
};


/* ---------- Weighted exercises ---------- */

const hinge: Pose = { h: [83, 37], s: [75, 41], p: [52, 52], fe: [76, 53], fh: [76, 65], be: [75, 53], bh: [75, 65], fk: [58, 72], ff: [60, 92], bk: [57, 72], bf: [59, 92] };
const lyingBench: Pose = { h: [20, 70], s: [30, 74], p: [56, 74], fe: [24, 82], fh: [31, 70], be: [25, 82], bh: [32, 70], fk: [72, 68], ff: [76, 92], bk: [71, 69], bf: [75, 92] };
const squatLow: Pose = { h: [70, 41], s: [64, 50], p: [47, 70], fe: [70, 58], fh: [70, 51], be: [69, 59], bh: [69, 52], fk: [66, 72], ff: [60, 92], bk: [65, 72], bf: [59, 92] };

export const WEIGHTED: Record<string, Demo> = {
  gobletSquat: {
    period: 2.8,
    held: { kind: "dumbbell" },
    a: pose(stand, { fe: [65, 36], fh: [66, 29], be: [64, 37], bh: [65, 30] }),
    b: squatLow,
  },
  dumbbellRdl: { period: 3, held: { kind: "dumbbell" }, a: pose(stand, { fh: [62, 51], bh: [61, 51] }), b: hinge },
  dumbbellRow: { period: 2.4, held: { kind: "dumbbell" }, a: hinge, b: pose(hinge, { fe: [63, 39], fh: [70, 49], be: [62, 40], bh: [69, 50] }) },
  shoulderPressDb: {
    period: 2.4,
    held: { kind: "dumbbell" },
    a: pose(stand, { fe: [64, 34], fh: [64, 22], be: [63, 35], bh: [63, 23] }),
    b: pose(stand, { fe: [61, 12], fh: [61, 0], be: [60, 12], bh: [60, 0] }),
  },
  bicepCurl: { period: 2.2, held: { kind: "dumbbell" }, a: pose(stand, { fh: [62, 50], bh: [61, 50] }), b: pose(stand, { fh: [69, 28], bh: [68, 29] }) },
  lateralRaise: {
    period: 2.4,
    front: true,
    held: { kind: "dumbbell" },
    a: { h: [60, 13], s: [60, 24], p: [60, 52], fe: [66, 36], fh: [68, 48], be: [54, 36], bh: [52, 48], fk: [63, 72], ff: [64, 92], bk: [57, 72], bf: [56, 92] },
    b: { h: [60, 13], s: [60, 24], p: [60, 52], fe: [72, 25], fh: [84, 26], be: [48, 25], bh: [36, 26], fk: [63, 72], ff: [64, 92], bk: [57, 72], bf: [56, 92] },
  },
  tricepOverhead: {
    period: 2.4,
    held: { kind: "dumbbell" },
    a: pose(stand, { fe: [63, 9], fh: [54, 17], be: [62, 9], bh: [53, 17] }),
    b: pose(stand, { fe: [61, 11], fh: [61, 0], be: [60, 11], bh: [60, 0] }),
  },
  dumbbellPress: { period: 2.4, prop: "bench", held: { kind: "dumbbell" }, a: lyingBench, b: pose(lyingBench, { fe: [30, 62], fh: [30, 50], be: [31, 62], bh: [31, 50] }) },
  splitSquat: {
    period: 2.6,
    held: { kind: "dumbbell" },
    a: { h: [59, 13], s: [58, 24], p: [58, 52], fe: [59, 37], fh: [60, 49], be: [57, 37], bh: [57, 49], fk: [68, 71], ff: [74, 92], bk: [50, 71], bf: [40, 91] },
    b: { h: [59, 28], s: [58, 39], p: [58, 66], fe: [59, 52], fh: [60, 64], be: [57, 52], bh: [57, 64], fk: [76, 68], ff: [75, 92], bk: [49, 86], bf: [36, 90] },
  },
  calfRaise: { period: 1.8, held: { kind: "dumbbell" }, a: pose(stand, { fh: [62, 50], bh: [61, 50] }), b: pose(stand, { h: [60, 9], s: [60, 20], p: [60, 48], fe: [61, 33], fh: [62, 46], be: [59, 33], bh: [61, 46], fk: [61, 69], ff: [62, 90], bk: [60, 69], bf: [61, 90] }) },
  kettlebellSwing: {
    period: 1.6,
    held: { kind: "kettlebell" },
    a: { h: [80, 36], s: [72, 40], p: [50, 54], fe: [68, 52], fh: [63, 62], be: [67, 52], bh: [62, 62], fk: [58, 72], ff: [60, 92], bk: [57, 72], bf: [59, 92] },
    b: pose(stand, { fe: [72, 26], fh: [84, 28], be: [71, 27], bh: [83, 29] }),
  },
  kettlebellDeadlift: {
    period: 2.8,
    held: { kind: "kettlebell" },
    a: { h: [78, 47], s: [71, 52], p: [48, 64], fe: [70, 64], fh: [68, 76], be: [69, 64], bh: [67, 76], fk: [64, 76], ff: [60, 92], bk: [63, 76], bf: [59, 92] },
    b: pose(stand, { fh: [62, 51], bh: [61, 51] }),
  },
  backSquat: {
    period: 2.8,
    held: { kind: "barbell", at: "back" },
    a: pose(stand, { fe: [54, 32], fh: [58, 23], be: [53, 33], bh: [57, 24] }),
    b: { h: [70, 41], s: [64, 50], p: [47, 70], fe: [58, 58], fh: [62, 49], be: [57, 59], bh: [61, 50], fk: [66, 72], ff: [60, 92], bk: [65, 72], bf: [59, 92] },
  },
  deadlift: {
    period: 3,
    held: { kind: "barbell" },
    a: { h: [78, 44], s: [70, 48], p: [48, 62], fe: [69, 60], fh: [68, 72], be: [68, 60], bh: [67, 72], fk: [64, 74], ff: [60, 92], bk: [63, 74], bf: [59, 92] },
    b: pose(stand, { fh: [62, 51], bh: [61, 51] }),
  },
  overheadPress: {
    period: 2.6,
    held: { kind: "barbell" },
    a: pose(stand, { fe: [64, 34], fh: [66, 23], be: [63, 35], bh: [65, 24] }),
    b: pose(stand, { fe: [61, 12], fh: [61, 0], be: [60, 12], bh: [60, 0] }),
  },
  barbellRow: { period: 2.4, held: { kind: "barbell" }, a: hinge, b: pose(hinge, { fe: [63, 39], fh: [70, 49], be: [62, 40], bh: [69, 50] }) },
  benchPress: { period: 2.6, prop: "bench", held: { kind: "barbell" }, a: lyingBench, b: pose(lyingBench, { fe: [30, 62], fh: [30, 50], be: [31, 62], bh: [31, 50] }) },
  hipThrust: {
    period: 2.6,
    prop: "bench",
    held: { kind: "barbell" },
    a: { h: [26, 62], s: [33, 70], p: [52, 86], fe: [42, 80], fh: [52, 84], be: [41, 80], bh: [51, 84], fk: [70, 74], ff: [74, 92], bk: [69, 75], bf: [73, 92] },
    b: { h: [26, 62], s: [33, 70], p: [56, 70], fe: [45, 72], fh: [56, 68], be: [44, 72], bh: [55, 68], fk: [72, 69], ff: [74, 92], bk: [71, 70], bf: [73, 92] },
  },
};
Object.assign(DEMOS, WEIGHTED);

/* ---------- Cardio, Pilates, yoga and breathing ---------- */

const highPlank: Pose = pushUp;
const curled = { h: [27, 76] as Pt, s: [35, 82] as Pt, p: [58, 88] as Pt };
const prone: Pose = {
  h: [91, 83], s: [80, 87], p: [54, 88],
  fe: [92, 86], fh: [104, 86], be: [91, 87], bh: [103, 87],
  fk: [34, 89], ff: [14, 90], bk: [34, 90], bf: [14, 91],
};
const seated: Pose = {
  h: [54, 51], s: [52, 62], p: [50, 88],
  fe: [56, 75], fh: [60, 87], be: [55, 75], bh: [59, 87],
  fk: [70, 89], ff: [90, 90], bk: [70, 90], bf: [90, 91],
};
const lyingFlat: Pose = {
  h: [19, 84], s: [30, 87], p: [56, 88],
  fe: [42, 90], fh: [54, 91], be: [41, 90], bh: [53, 91],
  fk: [76, 89], ff: [96, 90], bk: [76, 90], bf: [96, 91],
};

export const FLOW: Record<string, Demo> = {
  mountainClimber: {
    period: 1,
    a: pose(highPlank, { fk: [66, 84], ff: [48, 90] }),
    b: pose(highPlank, { bk: [66, 84], bf: [48, 90], fk: [32, 85], ff: [15, 92] }),
  },
  burpee: {
    // Crouch with hands on the floor, then jump up reaching overhead.
    period: 1.8,
    a: { h: [72, 58], s: [66, 62], p: [50, 72], fe: [70, 77], fh: [72, 92], be: [69, 77], bh: [71, 92], fk: [66, 78], ff: [56, 92], bk: [65, 78], bf: [55, 92] },
    b: { h: [60, 9], s: [60, 20], p: [60, 48], fe: [67, 10], fh: [73, -2], be: [54, 10], bh: [48, -2], fk: [61, 68], ff: [62, 87], bk: [60, 68], bf: [61, 87] },
  },
  pilatesBreathing: {
    period: 5,
    prop: "mat",
    a: lyingBack,
    b: pose(lyingBack, { s: [30, 86], fe: [31, 75], fh: [32, 63], be: [30, 75], bh: [31, 63] }),
  },
  hundred: {
    // Head and shoulders curled up, legs raised, arms pumping by the sides.
    period: 0.9,
    prop: "mat",
    a: { ...curled, fe: [46, 78], fh: [58, 76], be: [45, 79], bh: [57, 77], fk: [75, 78], ff: [93, 69], bk: [74, 79], bf: [92, 70] },
    b: { ...curled, fe: [46, 80], fh: [58, 80], be: [45, 81], bh: [57, 81], fk: [75, 78], ff: [93, 69], bk: [74, 79], bf: [92, 70] },
  },
  rollUp: {
    // Rolling up through a rounded back from lying, arms overhead, to reaching for the toes.
    period: 4,
    prop: "mat",
    a: { h: [27, 66], s: [34, 74], p: [52, 88], c: [38, 84], fe: [46, 74], fh: [58, 75], be: [45, 75], bh: [57, 76], fk: [72, 89], ff: [92, 90], bk: [72, 90], bf: [92, 91] },
    b: { h: [76, 66], s: [70, 66], p: [52, 88], c: [52, 66], fe: [82, 74], fh: [94, 82], be: [81, 75], bh: [93, 83], fk: [72, 89], ff: [92, 90], bk: [72, 90], bf: [92, 91] },
  },
  singleLegStretch: {
    period: 1.8,
    prop: "mat",
    a: { ...curled, fe: [42, 75], fh: [52, 71], be: [41, 76], bh: [51, 72], fk: [50, 69], ff: [68, 65], bk: [76, 83], bf: [95, 78] },
    b: { ...curled, fe: [42, 75], fh: [52, 71], be: [41, 76], bh: [51, 72], bk: [50, 69], bf: [68, 65], fk: [76, 83], ff: [95, 78] },
  },
  doubleLegStretch: {
    // Hug both knees in, then reach the arms back and the legs away.
    period: 3,
    prop: "mat",
    a: { ...curled, fe: [42, 75], fh: [52, 71], be: [41, 76], bh: [51, 72], fk: [50, 69], ff: [68, 65], bk: [49, 70], bf: [67, 66] },
    b: { ...curled, fe: [26, 72], fh: [14, 70], be: [27, 73], bh: [15, 71], fk: [75, 78], ff: [93, 69], bk: [74, 79], bf: [92, 70] },
  },
  sideLyingLegLift: {
    // Lying on one side, head on the lower arm; the top leg lifts and lowers.
    period: 2.6,
    prop: "mat",
    front: true,
    a: { h: [18, 81], s: [28, 86], p: [56, 86], fe: [42, 80], fh: [54, 83], be: [17, 90], bh: [10, 86], fk: [76, 86], ff: [96, 87], bk: [76, 88], bf: [96, 89] },
    b: { h: [18, 81], s: [28, 86], p: [56, 86], fe: [42, 80], fh: [54, 83], be: [17, 90], bh: [10, 86], fk: [75, 79], ff: [93, 71], bk: [76, 88], bf: [96, 89] },
  },
  swimming: {
    period: 1.2,
    prop: "mat",
    a: pose(prone, { h: [91, 80], fe: [92, 80], fh: [103, 72], bk: [34, 86], bf: [15, 78] }),
    b: pose(prone, { h: [91, 80], be: [92, 80], bh: [103, 72], fk: [34, 86], ff: [15, 78] }),
  },
  swan: {
    period: 3.4,
    prop: "mat",
    a: pose(prone, { h: [91, 85], s: [80, 88], fe: [70, 81], fh: [82, 91], be: [69, 82], bh: [81, 91] }),
    b: pose(prone, { h: [86, 62], s: [78, 71], fe: [80, 81], fh: [82, 91], be: [79, 82], bh: [81, 91] }),
  },
  saw: {
    // Sitting tall with arms wide, then twist and reach past the opposite foot.
    period: 3.6,
    prop: "mat",
    a: pose(seated, { fe: [64, 62], fh: [76, 62], be: [40, 62], bh: [28, 62] }),
    b: pose(seated, { h: [74, 64], s: [66, 70], c: [54, 74], fe: [78, 77], fh: [90, 84], be: [56, 62], bh: [45, 55] }),
  },
  spineStretch: {
    period: 4,
    prop: "mat",
    a: pose(seated, { fe: [64, 63], fh: [76, 63], be: [63, 64], bh: [75, 64] }),
    b: pose(seated, { h: [72, 70], s: [64, 69], c: [50, 68], fe: [76, 74], fh: [88, 80], be: [75, 75], bh: [87, 81] }),
  },
  seatedBreathing: {
    // Cross-legged, hands on the knees, the chest rising a little with each breath.
    period: 6,
    front: true,
    prop: "mat",
    a: { h: [60, 45], s: [60, 56], p: [60, 82], fe: [70, 68], fh: [76, 80], be: [50, 68], bh: [44, 80], fk: [78, 85], ff: [53, 90], bk: [42, 85], bf: [67, 90] },
    b: { h: [60, 43], s: [60, 54], p: [60, 82], fe: [71, 67], fh: [76, 80], be: [49, 67], bh: [44, 80], fk: [78, 85], ff: [53, 90], bk: [42, 85], bf: [67, 90] },
  },
  downwardDog: {
    period: 5,
    prop: "mat",
    a: { h: [84, 80], s: [80, 71], p: [56, 56], fe: [86, 81], fh: [92, 92], be: [85, 82], bh: [91, 92], fk: [43, 74], ff: [30, 92], bk: [43, 74], bf: [30, 92] },
    b: { h: [84, 79], s: [80, 70], p: [57, 54], fe: [86, 81], fh: [92, 92], be: [85, 82], bh: [91, 92], fk: [47, 73], ff: [34, 88], bk: [43, 73], bf: [30, 92] },
  },
  sunSalutation: {
    // Reach up tall, then hinge forward with a long back towards the floor.
    period: 4,
    a: pose(stand, { h: [61, 13], s: [60, 24], c: [58, 38], fe: [63, 12], fh: [65, 0], be: [62, 12], bh: [64, 0] }),
    b: { h: [90, 50], s: [80, 46], p: [58, 52], fe: [80, 59], fh: [79, 72], be: [79, 60], bh: [78, 73], fk: [60, 72], ff: [60, 92], bk: [59, 72], bf: [59, 92] },
  },
  warrior1: {
    period: 5,
    a: { h: [59, 19], s: [58, 30], p: [56, 58], fe: [60, 17], fh: [62, 5], be: [59, 17], bh: [61, 5], fk: [73, 72], ff: [74, 92], bk: [42, 75], bf: [28, 91] },
    b: { h: [59, 22], s: [58, 33], p: [56, 61], fe: [60, 20], fh: [62, 8], be: [59, 20], bh: [61, 8], fk: [74, 74], ff: [74, 92], bk: [42, 77], bf: [28, 91] },
  },
  warrior2: {
    period: 5,
    front: true,
    a: { h: [62, 17], s: [60, 28], p: [60, 56], fe: [74, 28], fh: [88, 28], be: [46, 28], bh: [32, 28], fk: [76, 72], ff: [82, 92], bk: [47, 74], bf: [34, 92] },
    b: { h: [62, 20], s: [60, 31], p: [60, 59], fe: [74, 31], fh: [88, 31], be: [46, 31], bh: [32, 31], fk: [77, 74], ff: [82, 92], bk: [47, 76], bf: [34, 92] },
  },
  triangle: {
    period: 5,
    front: true,
    a: { h: [93, 48], s: [82, 50], p: [58, 54], fe: [76, 61], fh: [69, 72], be: [82, 37], bh: [82, 25], fk: [69, 73], ff: [80, 92], bk: [47, 73], bf: [36, 92] },
    b: { h: [93, 46], s: [82, 48], p: [58, 54], fe: [76, 60], fh: [69, 72], be: [82, 35], bh: [83, 23], fk: [69, 73], ff: [80, 92], bk: [47, 73], bf: [36, 92] },
  },
  chairPose: {
    period: 4,
    a: { h: [61, 29], s: [58, 40], p: [48, 64], fe: [64, 28], fh: [69, 16], be: [63, 29], bh: [68, 17], fk: [66, 72], ff: [62, 92], bk: [65, 72], bf: [61, 92] },
    b: { h: [62, 32], s: [59, 43], p: [47, 67], fe: [65, 31], fh: [70, 19], be: [64, 32], bh: [69, 20], fk: [66, 74], ff: [62, 92], bk: [65, 74], bf: [61, 92] },
  },
  tree: {
    period: 5,
    front: true,
    a: { h: [60, 13], s: [60, 24], p: [60, 52], fe: [70, 36], fh: [61, 31], be: [50, 36], bh: [59, 31], fk: [79, 62], ff: [61, 69], bk: [58, 72], bf: [58, 92] },
    b: { h: [60, 12], s: [60, 23], p: [60, 52], fe: [70, 35], fh: [61, 30], be: [50, 35], bh: [59, 30], fk: [79, 61], ff: [61, 68], bk: [58, 72], bf: [58, 92] },
  },
  lowLunge: {
    period: 5,
    prop: "mat",
    a: { h: [59, 33], s: [58, 44], p: [56, 70], fe: [60, 31], fh: [62, 19], be: [59, 32], bh: [61, 20], fk: [75, 72], ff: [76, 92], bk: [42, 88], bf: [24, 91] },
    b: { h: [61, 35], s: [60, 46], p: [59, 72], fe: [62, 33], fh: [64, 21], be: [61, 34], bh: [63, 22], fk: [77, 73], ff: [76, 92], bk: [44, 89], bf: [24, 91] },
  },
  pigeon: {
    // Front shin folded under, back leg long behind; sit tall, then fold forward over the front leg.
    period: 5,
    prop: "mat",
    a: { h: [58, 49], s: [57, 60], p: [54, 84], fe: [62, 72], fh: [67, 84], be: [61, 73], bh: [66, 85], fk: [72, 88], ff: [56, 91], bk: [34, 89], bf: [14, 91] },
    b: { h: [86, 79], s: [76, 76], p: [54, 84], fe: [86, 86], fh: [98, 90], be: [85, 87], bh: [97, 91], fk: [72, 88], ff: [56, 91], bk: [34, 89], bf: [14, 91] },
  },
  supineTwist: {
    // Lying on the back, arms wide; the bent knees lower to one side and the head turns away.
    period: 5,
    prop: "mat",
    a: pose(lyingBack, { fe: [22, 91], fh: [10, 91], be: [22, 90], bh: [10, 90] }),
    b: pose(lyingBack, { h: [18, 85], fe: [22, 91], fh: [10, 91], be: [22, 90], bh: [10, 90], fk: [70, 84], ff: [82, 90], bk: [69, 85], bf: [81, 91] }),
  },
  finalRest: {
    period: 6,
    prop: "mat",
    a: lyingFlat,
    b: pose(lyingFlat, { s: [30, 86], h: [19, 83] }),
  },
};
Object.assign(DEMOS, FLOW);

const BY_NAME: Record<string, string> = {
  "march or brisk walk": "march",
  "air squats": "squat",
  "push-ups": "pushup",
  "glute bridges": "bridge",
  plank: "plank",
  "standing knee raises": "kneeRaise",
  "gentle stretching": "stretch",
  "step-ups": "stepUp",
  "wall push-ups": "wallPushup",
  "knee push-ups": "kneePushup",
  "reverse lunges": "lunge",
  "chair sit-to-stand": "sitToStand",
  "bird dog": "birdDog",
  "dead bug": "deadBug",
  "jumping jacks": "jumpingJack",
  "skater steps": "skaterStep",
  "shadow boxing": "shadowBox",
  "side plank": "sidePlank",
  "single-leg glute bridges": "singleLegBridge",
  "glute bridge march": "bridgeMarch",
  "donkey kicks": "donkeyKick",
  "hollow hold": "hollowHold",
  "reverse crunches": "reverseCrunch",
  "bicycle crunches": "bicycleCrunch",
  "lying leg raises": "reverseCrunch",
  "cat-cow": "catCow",
  "hip circles": "hipCircles",
  "thoracic rotations": "thoracic",
  "world's greatest stretch": "worldsGreatest",
  "child's pose": "childsPose",
  hamstrings: "hamstringStretch",
  quads: "quadStretch",
  chest: "chestStretch",
  calves: "calfStretch",
  "hip flexors": "hipFlexorStretch",
  "upper back": "upperBackStretch",
  shoulders: "shoulderStretch",
  "goblet squat": "gobletSquat",
  "dumbbell romanian deadlift": "dumbbellRdl",
  "dumbbell row": "dumbbellRow",
  "dumbbell shoulder press": "shoulderPressDb",
  "bicep curl": "bicepCurl",
  "lateral raise": "lateralRaise",
  "overhead tricep extension": "tricepOverhead",
  "dumbbell bench press": "dumbbellPress",
  "split squat": "splitSquat",
  "calf raise": "calfRaise",
  "kettlebell swing": "kettlebellSwing",
  "kettlebell deadlift": "kettlebellDeadlift",
  "kettlebell goblet squat": "gobletSquat",
  "back squat": "backSquat",
  deadlift: "deadlift",
  "overhead press": "overheadPress",
  "bent-over row": "barbellRow",
  "bench press": "benchPress",
  "hip thrust": "hipThrust",
  "romanian deadlift": "dumbbellRdl",
  "mountain climbers": "mountainClimber",
  burpees: "burpee",
  "diamond push-ups": "pushup",
  "decline push-ups": "pushup",
  "archer push-ups": "pushup",
  "plank up-downs": "plank",
  "plank shoulder taps": "plank",
  "jump squats": "squat",
  "bulgarian split squats": "splitSquat",
  "jumping lunges": "lunge",
  "single-leg hip thrusts": "hipThrust",
  "single-leg romanian deadlifts": "dumbbellRdl",
  "v-ups": "hollowHold",
  "squat thrusts": "burpee",
  "pilates breathing": "pilatesBreathing",
  "the hundred": "hundred",
  "roll-up": "rollUp",
  "single-leg stretch": "singleLegStretch",
  "double-leg stretch": "doubleLegStretch",
  "criss-cross": "bicycleCrunch",
  "shoulder bridge": "bridge",
  "side-lying leg lifts": "sideLyingLegLift",
  swimming: "swimming",
  swan: "swan",
  saw: "saw",
  "spine stretch forward": "spineStretch",
  "seated breathing": "seatedBreathing",
  "slow breathing": "seatedBreathing",
  "box breathing": "seatedBreathing",
  "4-7-8 breathing": "seatedBreathing",
  "downward dog": "downwardDog",
  "sun salutations": "sunSalutation",
  "warrior i": "warrior1",
  "warrior ii": "warrior2",
  "warrior i and ii": "warrior2",
  "triangle pose": "triangle",
  "chair pose": "chairPose",
  "tree pose": "tree",
  "low lunge": "lowLunge",
  "pigeon pose": "pigeon",
  "bridge pose": "bridge",
  "supine twist": "supineTwist",
  "final rest": "finalRest",
};

export function demoFor(exerciseName: string): Demo | null {
  const key = BY_NAME[exerciseName.trim().toLowerCase()];
  return key ? DEMOS[key] : null;
}
