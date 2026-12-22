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
    [1.4, { head: [-6, 24, 0], hip: [0, -0.115, 0.03] }],
    [2.4, { head: [-4, 22, 0], hip: [0, -0.115, 0.03] }],
    [3.6, { head: [-5, -12, 0], hip: [0, -0.1, -0.025], aim: [0.48, 0.52, 0.72] }],
  ],
  LOOP,
);

const WALK = {
  stride: 1.5,
  duty: 0.67,
  lift: 0.14,
  land: 10,
  push: 22,
  sink: -0.13,
  drop: 0.06,
  sway: 0.075,
  turn: 7,
  lean: 3,
  wide: 0.07,
  toes: 10,
};
const walkLoop = 1.3;
function walk(u) {
  const key = gait({ ...REST, head: [-5, 0, 0], chest: [6, 0, 0] }, u, WALK);
  const c = Math.cos(u * TAU);
  return {
    ...key,
    handR: [0.5 - 0.03 * c, -0.5 - 0.02 * Math.cos(u * TAU * 2), -0.5],
    aim: [0.42 + 0.06 * c, 0.5, 0.78],
  };
}

/** He drops onto the back leg, the shoulder winds up, and the head of the hammer trails until the hips have gone. */
const HIT = 1.1;
const BACK = {
  hip: [-0.2, -0.24, 0.1],
  hips: [2, -30, 2],
  waist: [0, -14, 2],
  chest: [-4, -26, 4],
  neck: [0, 14, 0],
  head: [0, 36, 0],
  clavR: [10, 0],
  clavL: [4, 26],
  handR: [0.42, 0.1, -0.36],
  aim: [-0.62, 0.66, 0.42],
  both: [1, 0.36],
  footL: [0.24, 0.05, 0.1, 6, 6],
  footR: [-0.3, 0, 0.12, 0, 26],
};
const BITE = {
  hip: [0.28, -0.32, -0.06],
  hips: [14, 24, -2],
  waist: [10, 12, -2],
  chest: [18, 20, -5],
  neck: [-2, -8, 0],
  head: [-14, -24, 0],
  clavR: [0, 24],
  clavL: [0, -4],
  handR: [0.66, -0.3, -0.45],
  aim: [0.94, -0.28, -0.2],
  both: [1, 0.42],
  footL: [0.56, 0, 0.1, 0, 4],
  footR: [-0.3, 0, 0.12, -22, 24],
};
const strike = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hip: [-0.05, -0.2, 0.04],
      hips: [4, -14, 0],
      chest: [6, -14, 0],
      head: [-6, 20, 0],
      handR: [0.48, -0.34, -0.45],
      aim: [0, 0.9, 0.44],
      footL: [0.18, 0, 0.1, 0, 8],
      footR: [-0.28, 0, 0.12, 0, 24],
      both: [1, 0.42],
    },
  ],
  [0.72, { ...BACK, footL: [0.18, 0, 0.1, 0, 8], hip: [-0.17, -0.2, 0.09], aim: [-0.5, 0.76, 0.42] }],
  [0.92, BACK],
  [
    1.0,
    {
      hip: [0.12, -0.26, 0],
      hips: [8, 6, 0],
      waist: [6, 0, 0],
      chest: [6, -8, 0],
      head: [-6, 6, 0],
      handR: [0.52, 0.1, -0.42],
      aim: [-0.3, 0.93, 0.25],
      footL: [0.56, 0, 0.1, 4, 4],
      both: [1, 0.36],
      clavR: [6, 14],
      clavL: [2, 12],
    },
  ],
  [1.05, { aim: [0.45, 0.86, 0.1] }],
  [HIT, BITE],
  [HIT + 0.1, { ...BITE, hip: [0.29, -0.34, -0.06], aim: [0.93, -0.32, -0.22] }],
  [
    1.42,
    {
      ...BITE,
      hip: [0.22, -0.3, -0.04],
      hips: [12, 28, -2],
      chest: [20, 28, -4],
      handR: [0.6, -0.42, -0.45],
      aim: [0.62, -0.42, -0.66],
    },
  ],
  [
    1.8,
    {
      hip: [0.06, -0.16, 0],
      hips: [5, 2, 0],
      waist: [4, 2, 0],
      chest: [8, 0, 0],
      head: [-6, 4, 0],
      handR: [0.5, -0.48, -0.5],
      aim: [0.6, 0.72, 0.1],
      footL: [0.36, 0.06, 0.1, 4, 6],
      footR: [-0.26, 0, 0.12, -6, 20],
      clavR: [0, 8],
      clavL: [0, 4],
      both: [1, 0.46],
    },
  ],
  [2.1, REST],
]);

/** Both hands overhead until his heels leave the ground, one stride, and all of it straight down. */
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
      handR: [0.6, -0.4, -0.55],
      aim: [0.95, -0.1, 0.1],
      both: [1, 0.44],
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
      handR: [0.55, -0.42, -0.52],
      aim: [0.75, 0.6, 0.2],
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
