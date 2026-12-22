// T1, the drowned guard: everything starts at the ground. He sinks, turns, and the hammer comes last.
import { TAU, table } from '../duty/keys.mjs';
import { guardBody } from './guard-body.mjs';
import { fall, hurt, REST } from './guard-fall.mjs';
import { breathe, gait } from './steps.mjs';

const LOOP = 5;
const idle = table(
  REST,
  [
    [0, {}],
    [1.4, { head: [0, 34, 0], hip: [0, -0.055, 0.012] }],
    [2.4, { head: [2, 32, 0], hip: [0, -0.055, 0.012], curlL: [1] }],
    [3.6, { head: [0, -20, 0], hip: [0, -0.05, -0.012] }],
  ],
  LOOP,
);

/** Long, slow, level strides: the ground gives way, he does not. */
const WALK = {
  stride: 1.9,
  duty: 0.6,
  lift: 0.2,
  land: 14,
  push: 30,
  sink: -0.075,
  drop: 0.06,
  sway: 0.05,
  turn: 10,
  lean: 2,
  wide: -0.12,
  toes: 7,
};
const walkLoop = 0.94;
function walk(u) {
  const key = gait({ ...REST, head: [2, 0, 0], chest: [-4, 0, 0] }, u, WALK);
  const c = Math.cos(u * TAU);
  const thud = Math.cos(u * TAU * 2 - 0.9);
  return {
    ...key,
    // the free fist swings against the leading leg; the hammer rides upright and nods at each footfall
    handL: [0.16 + 0.4 * c, -0.72 + 0.12 * Math.abs(c), 0.36],
    handR: [0.5 - 0.1 * c, -0.42 - 0.025 * thud, 0.62],
    aim: [0.24 + 0.05 * thud - 0.04 * c, 0.95, 0.24],
  };
}

/** One arm does it all: he drops onto the back leg, the hammer sinks behind the shoulder, and it comes over last. */
const HIT = 1.1;
const BACK = {
  hip: [-0.24, -0.22, 0.1],
  hips: [-2, -32, 2],
  waist: [-4, -14, 2],
  chest: [-12, -28, 6],
  neck: [0, 16, 0],
  head: [4, 42, 0],
  clavR: [16, -8],
  clavL: [2, 14],
  handR: [-0.12, 0.42, 0.55],
  poleR: [-0.5, -0.2, 1],
  aim: [-0.72, 0.62, 0.3],
  handL: [0.72, -0.18, 0.16],
  footL: [0.24, 0.07, 0.04, 8, 6],
  footR: [-0.34, 0, 0.1, 0, 30],
};
const BITE = {
  hip: [0.22, -0.36, -0.02],
  hips: [16, 22, -2],
  waist: [10, 12, -2],
  chest: [20, 14, -6],
  neck: [-2, -8, 0],
  head: [-18, -28, 0],
  clavR: [0, 26],
  clavL: [4, -14],
  handR: [0.62, -0.3, 0.42],
  poleR: [-0.4, -0.3, 1],
  aim: [0.95, -0.3, -0.08],
  handL: [-0.35, -0.55, 0.5],
  footL: [0.54, 0, 0.06, 0, 4],
  footR: [-0.34, 0, 0.1, -20, 26],
};
const strike = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hip: [-0.06, -0.18, 0.04],
      hips: [2, -16, 0],
      chest: [2, -16, 0],
      head: [0, 24, 0],
      handR: [0.34, -0.28, 0.66],
      aim: [-0.08, 0.97, 0.26],
      handL: [0.5, -0.5, 0.3],
      footL: [0.18, 0, 0.04, 0, 8],
      footR: [-0.3, 0, 0.1, 0, 26],
    },
  ],
  [0.72, { ...BACK, footL: [0.18, 0, 0.04, 0, 8], hip: [-0.2, -0.18, 0.09], aim: [-0.55, 0.78, 0.3] }],
  [0.92, BACK],
  [
    1.0,
    {
      hip: [0.14, -0.28, 0],
      hips: [8, 8, 0],
      waist: [4, 0, 0],
      chest: [2, -8, 0],
      head: [-6, 8, 0],
      handR: [0.3, 0.5, 0.4],
      aim: [-0.42, 0.9, 0.14],
      handL: [0.3, -0.45, 0.4],
      footL: [0.54, 0, 0.06, 4, 4],
      clavR: [10, 12],
    },
  ],
  [1.03, { handR: [0.56, 0.25, 0.42], aim: [0.42, 0.9, 0.06] }],
  [HIT - 0.03, BITE],
  [HIT + 0.1, { ...BITE, hip: [0.23, -0.39, -0.02], aim: [0.94, -0.34, -0.09] }],
  [1.42, { ...BITE, hip: [0.18, -0.32, -0.01], hips: [13, 18, -2], chest: [16, 11, -4], aim: [0.95, -0.28, 0] }],
  [
    1.78,
    {
      hip: [0.08, -0.15, 0],
      hips: [4, 2, 0],
      waist: [2, 2, 0],
      chest: [2, 0, 0],
      head: [-2, 4, 0],
      handR: [0.56, -0.38, 0.56],
      aim: [0.55, 0.82, 0.2],
      handL: [0.05, -0.7, 0.46],
      footL: [0.36, 0.06, 0.04, 4, 8],
      footR: [-0.26, 0, 0.08, -6, 20],
    },
  ],
  [2.1, REST],
]);

/** The second hand joins in: overhead until his heels leave the ground, one stride, and all of it straight down. */
const SLAM = 1.5;
const HIGH = {
  hip: [-0.1, 0.02, 0],
  hips: [-6, 0, 0],
  waist: [-8, 0, 0],
  chest: [-20, 0, 0],
  neck: [4, 0, 0],
  head: [12, 0, 0],
  clavR: [26, 0],
  clavL: [26, 0],
  handR: [0.3, 0.52, -0.6],
  aim: [-0.8, 0.58, 0.06],
  both: [1, 0.3],
  poleR: [0.3, 0.1, 1],
  footL: [0.2, 0.26, 0.1, 14, 4],
  footR: [-0.2, 0, 0.12, -12, 18],
};
const DOWN = {
  hip: [0.42, -0.5, 0],
  hips: [26, 0, 0],
  waist: [18, 0, 0],
  chest: [34, 0, 0],
  neck: [-10, 0, 0],
  head: [-32, 0, 0],
  clavR: [-4, 10],
  clavL: [-4, 10],
  handR: [0.68, 0.3, -0.58],
  aim: [0.85, -0.52, 0],
  both: [1, 0.42],
  poleR: [0, 0.2, 1],
  footL: [0.78, 0, 0.12, 0, 2],
  footR: [-0.2, 0, 0.14, -34, 18],
};
const slam = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [-0.04, -0.34, 0],
      hips: [12, 0, 0],
      waist: [8, 0, 0],
      chest: [18, 0, 0],
      head: [-16, 0, 0],
      handR: [0.62, -0.3, 0],
      aim: [0.55, 0.82, 0.1],
      both: [0.6, 0.44],
    },
  ],
  [0.95, { ...HIGH, footL: [0.16, 0, 0.1, 0, 8], footR: [-0.2, 0, 0.12, 0, 18], hip: [-0.1, -0.02, 0] }],
  [1.3, HIGH],
  [
    1.4,
    {
      hip: [0.22, -0.16, 0],
      hips: [8, 0, 0],
      waist: [6, 0, 0],
      chest: [4, 0, 0],
      head: [-10, 0, 0],
      handR: [0.6, 0.35, -0.58],
      aim: [0, 1, 0],
      footL: [0.78, 0.05, 0.12, 6, 2],
      clavR: [14, 6],
    },
  ],
  [1.455, { aim: [0.75, 0.66, 0] }],
  [SLAM, DOWN],
  [SLAM + 0.22, { ...DOWN, hip: [0.42, -0.53, 0], chest: [36, 0, 0] }],
  [2.1, { ...DOWN, hip: [0.34, -0.44, 0], hips: [20, 0, 0], chest: [28, 0, 0], head: [-24, 0, 0] }],
  [
    2.45,
    {
      hip: [0.12, -0.2, 0],
      hips: [8, -2, 0],
      waist: [6, 0, 0],
      chest: [12, -2, 0],
      head: [-10, 4, 0],
      handR: [0.6, -0.36, 0.34],
      aim: [0.6, 0.78, 0.14],
      both: [0.2, 0.42],
      footL: [0.42, 0.07, 0.1, 4, 6],
      footR: [-0.18, 0, 0.12, -10, 16],
      clavR: [0, 2],
      clavL: [0, 2],
    },
  ],
  [2.8, REST],
]);
export const guard = {
  ...guardBody,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.5) },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: WALK.stride, key: (t) => walk(t / walkLoop) },
    { name: 'Attack', seconds: 2.1, loop: false, hits: [HIT], key: strike },
    { name: 'Slam', seconds: 2.8, loop: false, hits: [SLAM], key: slam },
    { name: 'Hurt', seconds: 0.55, loop: false, key: hurt },
    {
      name: 'Death',
      seconds: 2.4,
      loop: false,
      floor: true,
      limp: { down: 1.98, limbs: ['ArmR', 'ArmL', 'CalfR', 'CalfL'] },
      key: fall,
    },
  ],
};
