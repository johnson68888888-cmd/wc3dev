// E04R, the thunder judge: a fighter who calls lightning with his bare hands. Coiled, then gone; no gesture is spare.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { judge as body } from './body-stone.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [-0.02, -0.07, 0],
  hips: [2, -22, 0],
  waist: [0, 0, 0],
  chest: [6, -12, 0],
  neck: [0, 0, 0],
  head: [-4, 32, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.12, -0.34, 0.16],
  handL: [0.36, -0.16, -0.04],
  poleR: [-0.8, -0.3, 0.5],
  poleL: [-0.4, -0.8, 0.5],
  wristR: [0, 0, 0],
  wristL: [0, 0, -20],
  curlR: [0.85],
  curlL: [0.25],
  footR: [-0.16, 0, 0.03, 0, 32],
  footL: [0.16, 0, 0, 0, 4],
};
const LOOP = 4.4;
const idle = table(
  REST,
  [
    [0, {}],
    [1.4, { hip: [0.01, -0.09, 0], curlL: [0], handL: [0.38, -0.12, -0.02] }],
    [2.6, { curlR: [0.3], head: [-2, 20, 0], handR: [0.14, -0.3, 0.18] }],
    [3.3, { curlR: [1], head: [-4, 34, 0] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.4,
  duty: 0.56,
  lift: 0.1,
  land: 14,
  push: 36,
  sink: -0.05,
  drop: 0.018,
  sway: 0.016,
  turn: 9,
  lean: 7,
  wide: 0,
  toes: 8,
};
const walk = (u) => {
  const c = Math.cos(u * TAU);
  return {
    ...gait({ ...REST, hips: [2, 0, 0], chest: [6, 0, 0], head: [-6, 0, 0] }, u, WALK),
    handR: [0.1 - 0.22 * c, -0.44, 0.16],
    handL: [0.1 + 0.22 * c, -0.44, 0.16],
    curlL: [0.7],
    poleL: [-0.8, -0.3, 0.5],
    wristL: [0, 0, 0],
  };
};
/** A palm strike that throws the bolt off its heel. */
const PALM = 0.4;
const palm = table(REST, [
  [0, REST],
  [
    0.22,
    {
      hip: [-0.1, -0.12, 0.02],
      hips: [0, -40, 0],
      chest: [0, -26, 0],
      head: [0, 62, 0],
      handR: [-0.16, -0.08, 0.26],
      poleR: [-0.8, 0, 0.6],
      curlR: [0.4],
      handL: [0.44, 0, 0],
      curlL: [0],
    },
  ],
  [
    PALM,
    {
      hip: [0.18, -0.14, -0.02],
      hips: [6, 28, 0],
      chest: [10, 26, 0],
      head: [-8, -48, 0],
      clavR: [2, 16],
      handR: [0.56, 0.02, -0.04],
      wristR: [0, 0, 60],
      curlR: [0],
      handL: [-0.1, -0.26, 0.28],
      curlL: [1],
      footL: [0.38, 0, 0, 0, 4],
      footR: [-0.2, 0, 0.02, -30, 30],
    },
  ],
  [0.56, { handR: [0.54, 0, -0.02] }],
  [1.0, REST],
]);
/** Hauls the sky down by its chains: arm up, fist shut, and torn to the hip. */
const LOCK = 0.82;
const lock = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [0, 0.0, 0],
      hips: [-4, -6, 0],
      chest: [-16, -8, 0],
      head: [-26, 10, 0],
      handR: [0.14, 0.52, 0.06],
      poleR: [-0.2, -0.5, 0.9],
      curlR: [0],
      handL: [0.1, -0.36, 0.26],
    },
  ],
  [0.6, { curlR: [1], handR: [0.12, 0.54, 0.06] }],
  [
    LOCK,
    {
      hip: [0.02, -0.24, 0],
      hips: [12, 18, 0],
      chest: [28, 16, 0],
      head: [-18, -26, 0],
      handR: [0.2, -0.38, 0.12],
      poleR: [-0.8, -0.2, 0.5],
      handL: [-0.2, -0.24, 0.34],
      curlL: [1],
      footL: [0.24, 0, 0, 0, 4],
      footR: [-0.22, 0, 0.04, -14, 32],
    },
  ],
  [1.1, { chest: [30, 16, 0] }],
  [1.6, REST],
]);
/** Through the clouds: crouched like a sprinter, then he is the bolt. */
const PIERCE = [0.5, 0.85];
const pierce = table(REST, [
  [0, REST],
  [
    0.36,
    {
      hip: [-0.14, -0.3, 0],
      hips: [20, -20, 0],
      chest: [26, -20, 0],
      head: [-34, 36, 0],
      handR: [-0.3, -0.2, 0.26],
      handL: [0.3, -0.46, 0],
      curlL: [0],
      footR: [-0.34, 0, 0.02, -36, 20],
      footL: [0.2, 0, 0, 0, 4],
    },
  ],
  [
    PIERCE[0],
    {
      hip: [0.16, -0.12, 0],
      hips: [26, 24, 0],
      chest: [22, 26, 0],
      head: [-34, -44, 0],
      handR: [0.56, 0.1, -0.02],
      curlR: [1],
      handL: [-0.12, -0.42, 0.28],
      footR: [-0.5, 0.16, 0, -60, 10],
      footL: [0.3, 0.1, 0, 10, 4],
    },
  ],
  [0.78, { hip: [0.18, -0.12, 0] }],
  [
    PIERCE[1],
    {
      hip: [0.06, -0.2, 0],
      hips: [4, -30, 0],
      chest: [4, -24, 0],
      head: [0, 52, 0],
      handR: [0.0, -0.1, 0.5],
      curlR: [0],
      handL: [0.4, -0.2, 0.1],
      footR: [-0.24, 0, 0.04, 0, 40],
      footL: [0.3, 0, 0, 0, 0],
    },
  ],
  [1.5, REST],
]);
/** Ten thousand weights in one: leaps with the whole storm on his fist. */
const ONE = 1.6;
const one = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [0, -0.3, 0],
      hips: [14, 0, 0],
      chest: [30, 0, 0],
      head: [-10, 0, 0],
      handR: [0.2, -0.3, 0],
      handL: [0.24, -0.3, -0.06],
      curlL: [0],
      poleL: [-0.8, -0.3, 0.5],
    },
  ],
  [
    0.75,
    {
      hip: [0, 0.7, 0],
      hips: [-8, -20, 0],
      chest: [-22, -20, 0],
      head: [-14, 34, 0],
      handR: [-0.1, 0.5, 0.16],
      poleR: [-0.4, -0.2, 0.9],
      handL: [0.3, 0.2, 0.2],
      footR: [-0.2, 0.76, 0, -50, 14],
      footL: [0.02, 0.9, 0, -30, 4],
    },
  ],
  [
    1.3,
    {
      hip: [-0.04, 1.1, 0],
      chest: [-28, -24, 0],
      head: [10, 40, 0],
      handR: [-0.2, 0.5, 0.18],
      footR: [-0.26, 1.14, 0, -54, 14],
      footL: [0.02, 1.34, 0, -30, 4],
    },
  ],
  [
    1.46,
    { hip: [-0.02, 1.12, 0], chest: [-30, -26, 0], footR: [-0.26, 1.16, 0, -54, 14], footL: [0.02, 1.36, 0, -30, 4] },
  ],
  [
    ONE,
    {
      hip: [0.12, -0.4, 0],
      hips: [24, 14, 0],
      waist: [10, 0, 0],
      chest: [38, 16, 0],
      head: [-30, -20, 0],
      handR: [0.5, -0.32, 0],
      curlR: [1],
      handL: [-0.3, 0.1, 0.42],
      footR: [-0.36, 0.02, 0.04, -54, 18],
      footL: [0.3, 0, 0.02, 0, 4],
    },
  ],
  [2.1, { chest: [36, 16, 0], hip: [0.12, -0.39, 0] }],
  [2.9, REST],
]);
export const judge = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.2, 1) },
    { name: 'Walk', seconds: 0.86, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.86) },
    { name: 'Attack', seconds: 1, loop: false, hits: [PALM], key: palm },
    { name: 'Lock', seconds: 1.6, loop: false, hits: [LOCK], key: lock },
    { name: 'Pierce', seconds: 1.5, loop: false, hits: PIERCE, key: pierce },
    { name: 'Ultimate', seconds: 2.9, loop: false, hits: [0.75, ONE], key: one },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.8) },
    dying(collapse(REST)),
  ],
};
