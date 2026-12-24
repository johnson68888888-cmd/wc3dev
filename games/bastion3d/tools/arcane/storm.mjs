// U02, the storm mage: lean and restless, always half a step ahead of the thunder.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { storm as body } from './body-rank.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.04, 0],
  hips: [2, -18, 0],
  waist: [0, 0, 0],
  chest: [6, -10, 0],
  neck: [0, 0, 0],
  head: [-3, 26, 0],
  handR: [0.18, -0.34, 0.16],
  handL: [0.34, -0.2, 0.0],
  poleL: [-0.4, -0.8, 0.5],
  curlL: [0.15],
  wristL: [0, 0, -10],
  haft: [0.3, 0.94, 0.14],
  footR: [-0.14, 0, 0.02, 0, 26],
  footL: [0.14, 0, 0, 0, 4],
};
const LOOP = 3.8;
const idle = table(
  REST,
  [
    [0, {}],
    [1.1, { head: [0, 6, 0], curlL: [0.7], hip: [0.02, -0.05, 0.01] }],
    [2.2, { head: [-3, 34, 0], handL: [0.36, -0.12, 0.04], curlL: [0] }],
    [2.9, { curlL: [0.5] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.35,
  duty: 0.57,
  lift: 0.09,
  land: 16,
  push: 34,
  sink: -0.04,
  drop: 0.018,
  sway: 0.012,
  turn: 8,
  lean: 7,
  wide: -0.01,
  toes: 6,
};
const walk = (u) => ({
  ...gait({ ...REST, hips: [2, 0, 0], chest: [6, 0, 0], head: [-5, 0, 0] }, u, WALK),
  handR: [0.2 - 0.05 * Math.cos(u * TAU), -0.33, 0.16],
  handL: [0.06 + 0.24 * Math.cos(u * TAU), -0.44, 0.13],
  curlL: [0.5],
  poleL: [-0.8, -0.3, 0.5],
});
/** Two fingers first, then the staff snaps past them like a whip. */
const SNAP = 0.42;
const snap = table(REST, [
  [0, REST],
  [
    0.24,
    {
      hip: [-0.08, -0.07, 0],
      hips: [0, -40, 0],
      chest: [-4, -24, 0],
      head: [2, 60, 0],
      handR: [-0.12, 0.08, 0.28],
      haft: [-0.16, 0.96, 0.24],
      handL: [0.48, 0.02, 0],
      curlL: [0.3],
    },
  ],
  [
    SNAP,
    {
      hip: [0.12, -0.1, -0.02],
      hips: [6, 22, 0],
      chest: [12, 22, 0],
      head: [-10, -40, 0],
      handR: [0.5, 0.05, 0.02],
      haft: [0.92, 0.36, 0],
      handL: [-0.1, -0.3, 0.3],
      footL: [0.3, 0, 0, 0, 4],
      footR: [-0.18, 0, 0.02, -30, 28],
    },
  ],
  [0.56, { handR: [0.48, 0, 0] }],
  [1, REST],
]);
/** Staff at the sky, a breath, and it all comes down where he points. */
const CALL = [0.45, 0.8];
const call = table(REST, [
  [0, REST],
  [
    CALL[0],
    {
      hip: [0, 0.02, 0],
      hips: [-2, -8, 0],
      chest: [-16, -8, 0],
      head: [-22, 12, 0],
      handR: [0.34, 0.24, 0.14],
      haft: [0.05, 0.99, 0],
      handL: [0.1, -0.3, 0.32],
    },
  ],
  [0.68, { chest: [-19, -10, 0], handR: [0.32, 0.28, 0.16], haft: [0.02, 0.99, 0.1], head: [-6, 16, 0] }],
  [
    CALL[1],
    {
      hip: [0.08, -0.16, 0],
      hips: [8, 12, 0],
      chest: [22, 12, 0],
      head: [-18, -18, 0],
      handR: [0.48, -0.06, 0.04],
      haft: [0.96, 0.24, 0],
      handL: [-0.14, -0.2, 0.36],
      footL: [0.26, 0, 0, 0, 4],
    },
  ],
  [1.05, { chest: [20, 12, 0] }],
  [1.5, REST],
]);
export const storm = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 1.9, 1) },
    { name: 'Walk', seconds: 0.84, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.84) },
    { name: 'Attack', seconds: 1, loop: false, hits: [SNAP], key: snap },
    { name: 'Skill', seconds: 1.5, loop: false, hits: CALL, key: call },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
    dying(collapse(REST)),
  ],
};
