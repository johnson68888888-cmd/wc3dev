// U06, the sister of the hidden rite: her book floats, and her hands only ask.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { nun as body } from './body-guard.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.01, 0],
  hips: [0, 0, 0],
  waist: [0, 0, 0],
  chest: [3, 0, 0],
  neck: [2, 0, 0],
  head: [10, 0, 0],
  handR: [0.26, -0.3, 0.02],
  handL: [0.28, -0.28, 0.02],
  poleR: [-0.4, -0.8, 0.7],
  poleL: [-0.4, -0.8, 0.7],
  wristR: [0, 0, 20],
  wristL: [-60, 0, 10],
  curlR: [0.2],
  curlL: [0.15],
  footR: [-0.02, 0, 0, 0, 7],
  footL: [0.03, 0, 0, 0, 6],
};
const LOOP = 5.6;
const idle = table(
  REST,
  [
    [0, {}],
    [2, { head: [12, -8, 0], handR: [0.32, -0.24, -0.04] }],
    [2.6, { handR: [0.3, -0.24, 0.06] }],
    [4, { head: [4, 6, 3] }],
  ],
  LOOP,
);
const WALK = {
  stride: 0.9,
  duty: 0.63,
  lift: 0.04,
  land: 8,
  push: 20,
  sink: -0.018,
  drop: 0.008,
  sway: 0.01,
  turn: 4,
  lean: 2,
  wide: -0.02,
  toes: 5,
};
const walk = (u) => ({ ...gait(REST, u, WALK), handR: [0.24 - 0.03 * Math.cos(u * TAU), -0.32, 0.04] });
/** Turns a page towards the enemy: the light on it does the rest. */
const PAGE = 0.5;
const page = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hips: [0, -12, 0],
      chest: [0, -16, 0],
      head: [6, 26, 0],
      handR: [0.12, -0.02, 0.0],
      curlR: [0.4],
      handL: [0.36, -0.14, 0],
    },
  ],
  [
    PAGE,
    {
      hip: [0.05, -0.03, 0],
      hips: [2, 10, 0],
      chest: [4, 14, 0],
      head: [0, -22, 0],
      handR: [0.5, 0.02, 0.06],
      curlR: [0],
      wristR: [0, 0, 40],
      footR: [0.1, 0, 0, 0, 7],
    },
  ],
  [0.72, { handR: [0.48, -0.02, 0.1] }],
  [1.2, REST],
]);
/** The morning prayer: hands together, then opened upward over the wounded. */
const PRAY = 0.95;
const pray = table(REST, [
  [0, REST],
  [
    0.45,
    {
      chest: [10, 0, 0],
      head: [20, 0, 0],
      handR: [0.28, -0.12, -0.14],
      handL: [0.28, -0.12, -0.14],
      wristR: [0, 0, 60],
      wristL: [0, 0, 60],
      curlR: [0.1],
      curlL: [0.1],
      hip: [0, -0.05, 0],
    },
  ],
  [0.75, { chest: [12, 0, 0] }],
  [
    PRAY,
    {
      hip: [0, 0.02, 0],
      chest: [-10, 0, 0],
      head: [-14, 0, 0],
      handR: [0.24, 0.24, 0.3],
      handL: [0.24, 0.24, 0.3],
      wristR: [-40, 0, 10],
      wristL: [-40, 0, 10],
      curlR: [0],
      curlL: [0],
    },
  ],
  [1.4, { handR: [0.22, 0.26, 0.34], handL: [0.22, 0.26, 0.34] }],
  [2, REST],
]);
export const nun = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.8, 0.8) },
    { name: 'Walk', seconds: 0.84, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.84) },
    { name: 'Attack', seconds: 1.2, loop: false, hits: [PAGE], key: page },
    { name: 'Skill', seconds: 2, loop: false, hits: [PRAY], key: pray },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
    dying(collapse(REST)),
  ],
};
