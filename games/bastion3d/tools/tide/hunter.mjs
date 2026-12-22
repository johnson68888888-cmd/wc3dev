// HB, the manta-winged stalker: side on to the prey, light on the front foot, and the throw runs foot, hip, shoulder,
// wrist.
import { TAU, table } from '../duty/keys.mjs';
import { hunterBody } from './hunter-body.mjs';
import { breathe, gait } from './steps.mjs';

const REST = {
  hip: [0, -0.1, 0],
  hips: [3, -22, 0],
  waist: [2, -4, 0],
  chest: [5, -10, 0],
  neck: [0, 8, 0],
  head: [-4, 26, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.2, -0.34, 0.2],
  handL: [0.3, -0.3, 0.1],
  poleR: [-0.8, -0.3, 0.6],
  poleL: [-0.6, -0.6, 0.6],
  wristL: [0, 0, 0],
  curlL: [0.4],
  aim: [0.86, 0.45, 0.1],
  footR: [-0.2, 0, 0.02, 0, 38],
  footL: [0.2, 0, 0.0, 0, 2],
};
const LOOP = 4.4;
const idle = table(
  REST,
  [
    [0, {}],
    [1.0, { head: [-4, 48, 0], hip: [0.02, -0.11, 0.015] }],
    [1.8, { head: [-4, 46, 0], hip: [0.02, -0.11, 0.015] }],
    [2.6, { head: [-2, 2, 0], hip: [-0.02, -0.12, -0.01], aim: [0.88, 0.38, 0.05] }],
    [3.4, { head: [-3, 6, 0] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.75,
  duty: 0.52,
  lift: 0.13,
  land: 12,
  push: 40,
  sink: -0.11,
  drop: 0.03,
  sway: 0.014,
  turn: 10,
  lean: 7,
  wide: -0.03,
  toes: 4,
};
const walkLoop = 0.72;
function walk(u) {
  const c = Math.cos(u * TAU);
  const key = gait({ ...REST, chest: [6, 0, 0], head: [-6, 0, 0], neck: [0, 0, 0] }, u, WALK);
  return {
    ...key,
    handR: [0.1 - 0.1 * c, -0.36, 0.2],
    aim: [0.96, 0.24 + 0.04 * c, 0.05],
    handL: [0.12 + 0.24 * c, -0.36 + 0.04 * c, 0.1],
  };
}

const DRAWN = {
  hip: [-0.16, -0.17, 0.02],
  hips: [-2, -54, 3],
  waist: [-3, -14, 3],
  chest: [-8, -26, 6],
  neck: [0, 26, 0],
  head: [2, 60, 0],
  clavR: [10, -12],
  handR: [-0.06, 0.27, 0.3],
  poleR: [-0.3, -1, 0.5],
  aim: [0.985, 0.17, 0],
  handL: [0.12, 0.05, 0.52],
  poleL: [-0.2, -0.9, 0.3],
  curlL: [0.05],
  footR: [-0.3, 0, 0.04, 0, 62],
  footL: [0.3, 0.07, 0, 12, 0],
};
/** The hips are through and square, the arm still behind them. */
const WHIP = {
  hip: [0.08, -0.16, 0],
  hips: [6, -8, 0],
  waist: [2, -6, 0],
  chest: [-10, -14, 2],
  neck: [0, 8, 0],
  head: [-2, 18, 0],
  clavR: [16, -4],
  handR: [-0.02, 0.36, 0.22],
  poleR: [0, -0.6, 1],
  aim: [0.99, 0.1, 0],
  handL: [0.2, -0.2, 0.32],
  footR: [-0.3, 0, 0.04, -22, 40],
  footL: [0.42, 0, 0, 2, 0],
};
const LOOSE = {
  hip: [0.2, -0.15, -0.02],
  hips: [14, 18, -2],
  waist: [8, 8, 0],
  chest: [14, 18, -3],
  neck: [0, -8, 0],
  head: [-16, -28, 0],
  clavR: [10, 18],
  handR: [0.2, 0.48, 0.12],
  poleR: [0.1, -0.3, 1],
  aim: [0.99, 0.02, 0],
  handL: [-0.22, -0.34, 0.3],
  curlL: [0.4],
  footR: [-0.28, 0, 0.04, -44, 30],
  footL: [0.42, 0, 0, 0, 0],
};
const PAST = {
  ...LOOSE,
  hip: [0.22, -0.2, -0.03],
  hips: [20, 32, -2],
  chest: [28, 30, -4],
  head: [-26, -44, 0],
  handR: [0.34, -0.38, -0.12],
  curlR: [0.2],
  aim: [0.6, -0.8, 0],
  footR: [-0.05, 0.16, 0.04, -40, 20],
};
/** After the throw the hand goes to the back and comes round with the next spear. */
const REACH = {
  hip: [0.1, -0.1, 0],
  hips: [6, 0, 0],
  waist: [2, 0, 0],
  chest: [2, -10, 0],
  head: [-4, 10, 0],
  neck: [0, 0, 0],
  clavR: [12, -8],
  handR: [-0.08, 0.3, 0.2],
  poleR: [0, -0.5, 1],
  curlR: [0.6],
  aim: [0.25, 0.95, 0.1],
  footR: [-0.04, 0, 0.02, 0, 30],
  footL: [0.36, 0, 0, 0, 2],
  handL: [0.24, -0.3, 0.14],
};
const THROW = 0.94;
const REDRAW = 1.36;
const toss = table({ ...REST, curlR: [1] }, [
  [0, { ...REST, curlR: [1] }],
  [0.42, { ...DRAWN, footL: [0.2, 0, 0, 0, 2], hip: [-0.12, -0.14, 0.02] }],
  [0.68, DRAWN],
  [0.84, WHIP],
  [THROW, { ...LOOSE, curlR: [1] }],
  [1.04, { ...PAST, curlR: [0.2] }],
  [REDRAW, REACH],
  [1.5, { handR: [0.12, -0.05, 0.3], aim: [0.75, 0.66, 0], curlR: [1] }],
  [1.75, { ...REST, curlR: [1] }],
]);
/** The long draw: he sinks until the back knee nearly touches, holds the line, and a run-up step carries the throw. */
const PIERCE = 1.6;
const LOW = {
  ...DRAWN,
  hip: [-0.24, -0.32, 0.03],
  hips: [0, -58, 4],
  chest: [-12, -30, 8],
  handR: [-0.1, 0.24, 0.32],
  footR: [-0.4, 0, 0.06, 0, 64],
  footL: [0.36, 0, 0, 0, 0],
};
const pierce = table({ ...REST, curlR: [1] }, [
  [0, { ...REST, curlR: [1] }],
  [0.5, LOW],
  [1.3, { ...LOW, hip: [-0.29, -0.36, 0.03], chest: [-15, -33, 9], handR: [-0.12, 0.22, 0.31] }],
  [1.49, { ...WHIP, hip: [0.18, -0.14, 0], footL: [0.62, 0, 0, 4, 0] }],
  [
    PIERCE,
    { ...LOOSE, hip: [0.36, -0.2, -0.02], footL: [0.62, 0, 0, 0, 0], footR: [-0.2, 0.05, 0.04, -50, 30], curlR: [1] },
  ],
  [1.72, { ...PAST, hip: [0.42, -0.3, -0.03], footL: [0.62, 0, 0, 0, 0], footR: [0.1, 0.3, 0.04, -36, 20] }],
  [2.1, { ...REACH, hip: [0.24, -0.16, 0], footL: [0.56, 0, 0, 0, 2], footR: [0.1, 0, 0.02, 0, 30] }],
  [
    2.35,
    {
      handR: [0.12, -0.05, 0.3],
      aim: [0.75, 0.66, 0],
      curlR: [1],
      hip: [0.1, -0.12, 0],
      footL: [0.36, 0.05, 0, 4, 2],
      footR: [-0.05, 0, 0.02, 0, 34],
    },
  ],
  [2.6, { ...REST, curlR: [1] }],
]);
const hurt = table(REST, [
  [0, REST],
  [
    0.08,
    {
      hip: [-0.12, -0.14, 0.03],
      hips: [-6, -32, 3],
      chest: [-12, -24, 6],
      head: [14, 30, 8],
      handL: [0.24, -0.1, 0.24],
    },
  ],
  [0.22, { hip: [-0.1, -0.19, 0.03], chest: [10, -16, 3], head: [6, 26, 3] }],
  [0.46, REST],
]);
const fall = table(REST, [
  [0, REST],
  [
    0.16,
    {
      hip: [-0.14, -0.1, 0],
      hips: [-14, -20, 0],
      chest: [-22, -10, 0],
      head: [-18, 10, 0],
      handL: [0.3, 0.2, 0.4],
      handR: [0.2, 0.05, 0.5],
    },
  ],
  [
    0.5,
    {
      hip: [-0.36, -0.38, 0],
      hips: [-34, -10, 6],
      chest: [-8, -6, 6],
      head: [10, 0, 0],
      handL: [0.4, 0.3, 0.3],
      handR: [0.1, 0.1, 0.55],
      aim: [0.4, 0.5, 0.7],
      footL: [0.3, 0.04, 0.02, 20, 6],
      footR: [-0.05, 0, 0.04, 0, 20],
    },
  ],
  [
    0.86,
    {
      hip: [-0.62, -0.95, 0],
      hips: [-80, -6, 14],
      waist: [-4, 0, 0],
      chest: [4, 0, 6],
      head: [16, 14, 0],
      handL: [-0.05, -0.2, 0.42],
      handR: [0.0, 0.1, 0.6],
      aim: [0.3, 0.05, 0.95],
      footL: [0.34, 0.16, 0.06, 40, 14],
      footR: [0.12, 0.02, 0.06, 10, 30],
    },
  ],
  [0.98, { hip: [-0.63, -0.9, 0], hips: [-82, -6, 14] }],
  [
    1.3,
    {
      hip: [-0.64, -0.96, 0],
      hips: [-88, -6, 12],
      head: [8, 26, 0],
      footL: [0.42, 0.05, 0.08, 60, 24],
      footR: [0.24, 0.02, 0.08, 30, 40],
    },
  ],
  [1.8, { hip: [-0.64, -0.96, 0], hips: [-88, -6, 12], head: [6, 34, 0] }],
]);
export const hunter = {
  ...hunterBody,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.2) },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: WALK.stride, key: (t) => walk(t / walkLoop) },
    { name: 'Attack', seconds: 1.75, loop: false, hits: [THROW, REDRAW], key: toss },
    { name: 'Pierce', seconds: 2.6, loop: false, hits: [PIERCE, 2.1], key: pierce },
    { name: 'Hurt', seconds: 0.46, loop: false, key: hurt },
    { name: 'Death', seconds: 1.8, loop: false, floor: true, key: fall },
  ],
};
