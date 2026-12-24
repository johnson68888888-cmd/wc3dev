// U01, the fire mage of the ranks: broad and blunt. He shovels fire more than he casts it.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { fire as body } from './body-rank.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.03, 0],
  hips: [2, -12, 0],
  waist: [0, 0, 0],
  chest: [5, -8, 0],
  neck: [0, 0, 0],
  head: [0, 18, 0],
  handR: [0.28, -0.28, 0.16],
  handL: [0.1, -0.48, 0.16],
  poleL: [-0.7, -0.3, 0.6],
  curlL: [0.5],
  haft: [0.12, 0.98, 0.08],
  footR: [-0.12, 0, 0.02, 0, 16],
  footL: [0.12, 0, 0, 0, 6],
};
const LOOP = 4.6;
const idle = table(
  REST,
  [
    [0, {}],
    [1.8, { head: [2, -6, 0], hip: [0, -0.03, 0.015] }],
    [3.2, { head: [0, 24, 0], handR: [0.3, -0.25, 0.16], curlL: [0.8] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.2,
  duty: 0.61,
  lift: 0.08,
  land: 16,
  push: 30,
  sink: -0.035,
  drop: 0.02,
  sway: 0.02,
  turn: 7,
  lean: 5,
  wide: 0,
  toes: 9,
};
const walk = (u) => ({
  ...gait({ ...REST, chest: [5, 0, 0], head: [0, 0, 0] }, u, WALK),
  handR: [0.3 - 0.04 * Math.cos(u * TAU), -0.27, 0.16],
  handL: [0.06 + 0.2 * Math.cos(u * TAU), -0.47, 0.15],
});
/** Heaves a clot of fire off the end of the staff, both hands on it. */
const HEAVE = 0.52;
const heave = table(REST, [
  [0, REST],
  [
    0.32,
    {
      hip: [-0.1, -0.09, 0.03],
      hips: [0, -36, 0],
      chest: [-4, -26, 0],
      head: [4, 58, 0],
      handR: [0.14, -0.04, 0.06],
      haft: [-0.5, 0.84, 0.16],
      both: [1, 0.22],
      footL: [0.2, 0.04, 0, 8, 6],
    },
  ],
  [
    HEAVE,
    {
      hip: [0.14, -0.12, -0.02],
      hips: [8, 20, 0],
      chest: [18, 18, 0],
      head: [-14, -34, 0],
      handR: [0.44, -0.04, -0.02],
      haft: [0.84, 0.5, 0],
      both: [1, 0.22],
      footL: [0.32, 0, 0, 0, 6],
      footR: [-0.18, 0, 0.02, -26, 24],
    },
  ],
  [0.7, { chest: [20, 20, 0], both: [1, 0.22] }],
  [0.9, { both: [0, 0.22] }],
  [1.2, REST],
]);
/** Rams the butt down: a ring of flame runs out along the ground. */
const RAM = 0.75;
const ram = table(REST, [
  [0, REST],
  [
    0.44,
    {
      hip: [0, 0.01, 0],
      chest: [-14, 0, 0],
      head: [-8, 4, 0],
      handR: [0.34, 0.12, -0.06],
      both: [1, 0.22],
      haft: [0.05, 0.99, 0],
    },
  ],
  [0.6, { handR: [0.34, 0.16, -0.06], chest: [-17, 0, 0], both: [1, 0.22] }],
  [
    RAM,
    {
      hip: [0.02, -0.22, 0],
      hips: [8, 0, 0],
      chest: [24, 0, 0],
      head: [-14, 0, 0],
      handR: [0.38, -0.12, -0.04],
      both: [1, 0.22],
      haft: [-0.1, 0.99, 0],
      footR: [-0.14, 0, 0.06, 0, 20],
      footL: [0.14, 0, 0.05, 0, 14],
    },
  ],
  [1, { both: [1, 0.22] }],
  [1.2, { both: [0, 0.22] }],
  [1.6, REST],
]);
export const fire = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.3, 1) },
    { name: 'Walk', seconds: 0.92, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.92) },
    { name: 'Attack', seconds: 1.2, loop: false, hits: [HEAVE], key: heave },
    { name: 'Skill', seconds: 1.6, loop: false, hits: [RAM], key: ram },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
    dying(collapse(REST)),
  ],
};
