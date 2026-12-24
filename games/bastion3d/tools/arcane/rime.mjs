// U03, the frost mage: stiff in the cold, never hurried. The staff does the work and he holds still behind it.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { rime as body } from './body-rank.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.02, 0],
  hips: [1, -6, 0],
  waist: [0, 0, 0],
  chest: [4, -4, 0],
  neck: [0, 0, 0],
  head: [4, 10, 0],
  handR: [0.32, -0.2, 0.08],
  handL: [0.2, -0.36, -0.02],
  poleL: [-0.5, -0.6, 0.7],
  curlL: [0.6],
  haft: [0.02, 0.99, 0.02],
  footR: [-0.06, 0, 0.01, 0, 12],
  footL: [0.08, 0, 0, 0, 6],
};
const LOOP = 5.4;
const idle = table(
  REST,
  [
    [0, {}],
    [2, { head: [8, -8, 0], handL: [0.24, -0.28, -0.04], curlL: [0.3] }],
    [3.6, { head: [2, 14, 0], handL: [0.22, -0.32, 0] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.0,
  duty: 0.64,
  lift: 0.06,
  land: 12,
  push: 24,
  sink: -0.025,
  drop: 0.012,
  sway: 0.014,
  turn: 5,
  lean: 3,
  wide: 0,
  toes: 7,
};
const walk = (u) => ({
  ...gait({ ...REST, chest: [4, 0, 0], head: [2, 0, 0] }, u, WALK),
  handR: [0.32 - 0.03 * Math.cos(u * TAU), -0.2, 0.1],
  handL: [0.08 + 0.12 * Math.cos(u * TAU), -0.46, 0.14],
});
/** Tips the staff over: a shard slides off the crystal and is gone. */
const SHARD = 0.55;
const shard = table(REST, [
  [0, REST],
  [
    0.34,
    {
      hip: [-0.04, -0.01, 0],
      chest: [-8, -14, 0],
      hips: [0, -14, 0],
      head: [6, 26, 0],
      handR: [0.24, 0.02, -0.02],
      haft: [-0.2, 0.97, 0.06],
      both: [1, 0.2],
    },
  ],
  [
    SHARD,
    {
      hip: [0.08, -0.07, 0],
      hips: [4, 12, 0],
      chest: [13, 12, 0],
      head: [-8, -22, 0],
      handR: [0.45, 0, -0.03],
      haft: [0.86, 0.5, 0],
      both: [1, 0.2],
      footL: [0.24, 0, 0, 0, 6],
    },
  ],
  [0.78, { chest: [13, 12, 0], both: [1, 0.2] }],
  [0.95, { both: [0, 0.2] }],
  [1.25, REST],
]);
/** Breathes over the crystal, then sweeps the cold out in a fan. */
const FAN = 0.85;
const fan = table(REST, [
  [0, REST],
  [
    0.5,
    {
      hip: [-0.03, -0.05, 0.03],
      hips: [2, -34, 0],
      chest: [6, -28, 0],
      head: [2, 56, 0],
      handR: [0.0, -0.02, 0.36],
      haft: [0, 0.84, 0.54],
      handL: [0.36, -0.12, -0.02],
      curlL: [0],
    },
  ],
  [0.72, { hips: [2, -38, 0], chest: [6, -32, 0] }],
  [
    FAN,
    {
      hips: [4, 8, 0],
      chest: [10, 8, 0],
      head: [-6, -10, 0],
      handR: [0.46, 0, 0.1],
      haft: [0.88, 0.34, 0.3],
      handL: [0.1, -0.3, 0.3],
      hip: [0.05, -0.08, 0],
    },
  ],
  [1.02, { hips: [4, 30, 0], chest: [10, 28, 0], head: [-6, -50, 0], handR: [0.38, 0, -0.1], haft: [0.7, 0.34, -0.6] }],
  [1.6, REST],
]);
export const rime = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.7, 0.8) },
    { name: 'Walk', seconds: 0.94, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.94) },
    { name: 'Attack', seconds: 1.25, loop: false, hits: [SHARD], key: shard },
    { name: 'Skill', seconds: 1.6, loop: false, hits: [FAN], key: fan },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.8) },
    dying(collapse(REST)),
  ],
};
