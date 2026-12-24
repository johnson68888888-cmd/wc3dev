// U04, the arcane archer: the bow is in her right hand and the left one draws, so she stands right side forward.
// The string and the arrow are drawn at run time between the bow's tips and her left hand (`draw` marks the clip
// times).
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { archer as body } from './body-guard.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.02, 0],
  hips: [0, 16, 0],
  waist: [0, 0, 0],
  chest: [2, 8, 0],
  neck: [0, 0, 0],
  head: [0, -22, 0],
  handR: [0.2, -0.44, 0.18],
  handL: [0.04, -0.5, 0.12],
  poleL: [-0.8, -0.3, 0.5],
  curlL: [0.3],
  haft: [0.5, 0.84, 0.1],
  footR: [0.12, 0, 0, 0, 6],
  footL: [-0.12, 0, 0.02, 0, 22],
};
const LOOP = 5;
const idle = table(
  REST,
  [
    [0, {}],
    [1.6, { head: [-2, 12, 0], hip: [0, -0.025, -0.02] }],
    [3.2, { head: [0, -34, 0], handL: [0.1, -0.44, 0.1], hip: [0, -0.025, 0.015] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.3,
  duty: 0.58,
  lift: 0.08,
  land: 14,
  push: 32,
  sink: -0.03,
  drop: 0.016,
  sway: 0.014,
  turn: 7,
  lean: 4,
  wide: -0.03,
  toes: 4,
};
const walk = (u) => ({
  ...gait({ ...REST, hips: [0, 0, 0], chest: [3, 0, 0], head: [-2, 0, 0] }, u, WALK),
  handR: [0.16 - 0.08 * Math.cos(u * TAU), -0.46, 0.17],
  handL: [0.04 + 0.2 * Math.cos(u * TAU), -0.47, 0.11],
});
/** Side on to the target, `lean` back for a high shot. */
const AIM = {
  hip: [0, -0.06, 0],
  hips: [0, 44, 0],
  chest: [0, 30, 0],
  neck: [0, -18, 0],
  head: [0, -52, 0],
  clavR: [2, 0],
  handR: [0.14, 0.03, 0.5],
  poleR: [-0.4, -0.8, 0],
  haft: [0.04, 1, 0],
  poleL: [-0.5, 0.25, 0.9],
  footR: [0.24, 0, 0.02, 0, 0],
  footL: [-0.22, 0, 0.02, 0, 60],
};
const NOCK = { handL: [0.27, -0.04, -0.4], curlL: [0.8] };
const FULL = { handL: [0.2, 0.05, -0.12], curlL: [0.85] };
const GONE = { handL: [0.0, 0.1, 0.3], curlL: [0.1] };
const LOOSE = 0.72;
const shot = table(REST, [
  [0, REST],
  [
    0.16,
    {
      hips: [0, 34, 0],
      chest: [2, 20, 0],
      neck: [0, -8, 0],
      head: [0, -40, 0],
      handL: [0.24, -0.26, -0.16],
      handR: [0.2, -0.16, 0.36],
      haft: [0.24, 0.96, 0],
    },
  ],
  [0.32, { ...AIM, ...NOCK }],
  [0.54, { ...AIM, ...FULL }],
  [LOOSE - 0.03, { ...AIM, ...FULL, chest: [0, 32, 0] }],
  [LOOSE + 0.03, { ...AIM, ...GONE, chest: [-2, 34, 0] }],
  [0.95, { ...AIM, ...GONE }],
  [1.35, REST],
]);
/** One knee down, a long breath, and an arrow that goes through all of them. */
const DOWN = { hip: [-0.04, -0.34, 0], footR: [0.26, 0, 0.04, 0, 0], footL: [-0.34, 0.03, 0, -50, 40] };
const PIERCE = 1.35;
const pierce = table(REST, [
  [0, REST],
  [
    0.24,
    {
      hips: [0, 34, 0],
      chest: [2, 20, 0],
      neck: [0, -8, 0],
      head: [0, -40, 0],
      handL: [0.24, -0.26, -0.16],
      handR: [0.2, -0.16, 0.36],
      haft: [0.24, 0.96, 0],
      hip: [0, -0.18, 0],
      footL: [-0.3, 0.05, 0, -30, 30],
    },
  ],
  [0.45, { ...AIM, ...NOCK, ...DOWN }],
  [0.85, { ...AIM, ...FULL, ...DOWN, handL: [0.18, 0.06, -0.08] }],
  [PIERCE - 0.03, { ...AIM, ...FULL, ...DOWN, handL: [0.17, 0.06, -0.06] }],
  [PIERCE + 0.04, { ...AIM, ...GONE, ...DOWN, chest: [-8, 34, 0], hip: [-0.08, -0.32, 0] }],
  [1.65, { ...AIM, ...GONE, ...DOWN }],
  [2.15, REST],
]);
export const archer = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.5, 0.9) },
    { name: 'Walk', seconds: 0.86, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.86) },
    { name: 'Attack', seconds: 1.35, loop: false, hits: [LOOSE], key: shot },
    { name: 'Skill', seconds: 2.15, loop: false, hits: [PIERCE], key: pierce },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
    dying(collapse(REST)),
  ],
};
