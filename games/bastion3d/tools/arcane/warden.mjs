// U05, the warden armour: nobody is inside. It stands like a gate, and when it moves the gate falls on you.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { warden as body } from './body-guard.mjs';
import { flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.05, 0],
  hips: [2, 0, 0],
  waist: [0, 0, 0],
  chest: [5, 0, 0],
  neck: [0, 0, 0],
  head: [0, 0, 0],
  handR: [0.14, -0.48, 0.2],
  handL: [0.16, -0.47, 0.2],
  poleR: [-0.8, -0.1, 0.6],
  poleL: [-0.8, -0.1, 0.6],
  curlR: [0.6],
  curlL: [0.6],
  footR: [-0.04, 0, 0.03, 0, 12],
  footL: [0.06, 0, 0.03, 0, 10],
};
const LOOP = 4.4;
const idle = table(
  REST,
  [
    [0, {}],
    [2, { head: [0, -14, 0], curlR: [0.95], hip: [0, -0.055, 0.015] }],
    [3.3, { head: [0, 14, 0], curlL: [0.95], hip: [0, -0.055, -0.015] }],
  ],
  LOOP,
);
const WALK = {
  stride: 0.95,
  duty: 0.65,
  lift: 0.1,
  land: 8,
  push: 16,
  sink: -0.06,
  drop: 0.03,
  sway: 0.045,
  turn: 10,
  lean: 5,
  wide: 0.02,
  toes: 10,
};
const walk = (u) => {
  const c = Math.cos(u * TAU);
  return { ...gait(REST, u, WALK), handR: [0.12 - 0.16 * c, -0.48, 0.2], handL: [0.12 + 0.16 * c, -0.48, 0.2] };
};
/** A gauntlet swung from the hip and across. */
const SMASH = 0.6;
const smash = table(REST, [
  [0, REST],
  [
    0.38,
    {
      hip: [-0.08, -0.1, 0.04],
      hips: [0, -32, 0],
      chest: [0, -30, 0],
      head: [2, 54, 0],
      handR: [-0.14, 0.02, 0.4],
      curlR: [1],
      handL: [0.4, -0.16, 0.08],
      footL: [0.18, 0.05, 0.03, 6, 8],
    },
  ],
  [0.5, { handR: [-0.16, 0.06, 0.41], chest: [0, -33, 0] }],
  [
    SMASH,
    {
      hip: [0.14, -0.14, -0.03],
      hips: [6, 24, 0],
      chest: [16, 26, 0],
      head: [-10, -44, 0],
      handR: [0.5, -0.12, -0.04],
      curlR: [1],
      handL: [-0.14, -0.34, 0.34],
      footL: [0.3, 0, 0.03, 0, 8],
    },
  ],
  [0.85, { handR: [0.4, -0.2, -0.14], hips: [6, 32, 0], chest: [18, 32, 0], head: [-10, -56, 0] }],
  [1.4, REST],
]);
/** Arms crossed, then planted: the ward goes up. */
const WARD = 0.62;
const ward = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [-0.02, -0.02, 0],
      chest: [-6, 0, 0],
      handR: [0.32, 0.02, -0.12],
      handL: [0.36, -0.08, -0.12],
      curlR: [1],
      curlL: [1],
      poleR: [-0.2, -0.4, 1],
      poleL: [-0.2, -0.4, 1],
    },
  ],
  [
    WARD,
    {
      hip: [0.06, -0.2, 0],
      hips: [8, 0, 0],
      chest: [10, 0, 0],
      head: [-10, 0, 0],
      handR: [0.4, -0.06, 0.24],
      handL: [0.4, -0.06, 0.24],
      wristR: [0, 0, 60],
      wristL: [0, 0, 60],
      curlR: [0],
      curlL: [0],
      footR: [-0.16, 0, 0.06, 0, 20],
      footL: [0.2, 0, 0.05, 0, 12],
    },
  ],
  [1.4, { hip: [0.05, -0.19, 0] }],
  [2, REST],
]);
/** The light leaves it: the armour drops to its knees and tips forwards, empty. */
const fall = table(REST, [
  [0, REST],
  [0.2, { chest: [-8, 8, 0], head: [-10, 0, 0] }],
  [
    0.6,
    {
      hip: [0, -0.42, 0],
      hips: [4, 0, 0],
      chest: [16, 0, 0],
      head: [34, 0, 0],
      handR: [0.1, -0.5, 0.2],
      handL: [0.1, -0.5, 0.2],
      footR: [-0.36, 0.05, 0.02, -60, 8],
      footL: [-0.32, 0.05, 0.02, -58, 8],
    },
  ],
  [1, { chest: [20, 4, 3] }],
  [
    1.5,
    {
      hip: [0.24, -0.72, 0],
      hips: [70, 8, 6],
      chest: [8, 4, 0],
      head: [-10, 30, 0],
      handR: [0.1, 0.42, 0.3],
      handL: [0.04, 0.3, 0.4],
      footR: [-0.4, 0.06, 0.02, -72, 8],
      footL: [-0.34, 0.06, 0.02, -72, 8],
    },
  ],
  [2.1, { hip: [0.26, -0.74, 0], hips: [73, 8, 6] }],
]);
export const warden = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.2, 0.5) },
    { name: 'Walk', seconds: 1.08, loop: true, stride: WALK.stride, key: (t) => walk(t / 1.08) },
    { name: 'Attack', seconds: 1.4, loop: false, hits: [SMASH], key: smash },
    { name: 'Skill', seconds: 2, loop: false, hits: [WARD], key: ward },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.4) },
    {
      name: 'Death',
      seconds: 2.1,
      loop: false,
      floor: true,
      limp: { down: 1.55, limbs: ['ArmR', 'ArmL', 'CalfR', 'CalfL'] },
      key: fall,
    },
  ],
};
