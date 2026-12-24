// E02R, the saint of utter cold: she glides under her gown and nothing of her moves faster than it must.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { frost as body } from './body-elite.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.01, 0],
  hips: [0, 0, 0],
  waist: [0, 0, 0],
  chest: [-3, -4, 0],
  neck: [0, 0, 0],
  head: [4, 6, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.26, -0.24, 0.16],
  handL: [0.2, -0.38, -0.02],
  poleR: [-0.7, -0.5, 0.6],
  poleL: [-0.5, -0.4, 0.8],
  wristL: [0, 0, 10],
  curlL: [0.2],
  haft: [0.02, 0.99, 0.08],
  footR: [-0.02, 0, 0, 0, 6],
  footL: [0.02, 0, 0, 0, 6],
};
const LOOP = 6.6;
const idle = table(
  REST,
  [
    [0, {}],
    [2.2, { head: [8, -8, 0], handL: [0.3, -0.26, 0.02] }],
    [3.4, { head: [0, 0, 0], handL: [0.36, -0.1, 0.1], curlL: [0], wristL: [0, 0, 40] }],
    [5, { head: [5, 12, 0], handL: [0.26, -0.34, 0.04] }],
  ],
  LOOP,
);
const WALK = {
  stride: 0.7,
  duty: 0.66,
  lift: 0.03,
  land: 4,
  push: 12,
  sink: -0.015,
  drop: 0.004,
  sway: 0.006,
  turn: 3,
  lean: 1,
  wide: -0.02,
  toes: 4,
};
const walk = (u) => ({
  ...gait({ ...REST, chest: [-3, 0, 0], head: [2, 0, 0] }, u, WALK),
  handR: [0.28, -0.22 + 0.006 * Math.cos(u * TAU * 2), 0.15],
  handL: [0.08, -0.46, 0.12],
});

/** Points: the lance is already on its way. */
const LANCE = 0.55;
const lance = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hips: [0, 14, 0],
      chest: [-8, 18, 0],
      head: [2, -28, 0],
      handL: [0.16, 0.12, -0.16],
      poleL: [-0.1, -0.5, 1],
      curlL: [0.5],
      wristL: [0, 0, 0],
      handR: [0.16, -0.18, 0.3],
      haft: [-0.06, 0.97, 0.2],
    },
  ],
  [0.44, { handL: [0.12, 0.16, -0.2], chest: [-10, 22, 0] }],
  [
    LANCE,
    {
      hip: [0.06, -0.03, 0],
      hips: [3, -14, 0],
      chest: [2, -20, 0],
      head: [-2, 32, 0],
      clavL: [2, 12],
      handL: [0.52, 0.08, 0.02],
      curlL: [0],
      wristL: [0, 0, -30],
      footL: [0.14, 0, 0, 0, 5],
    },
  ],
  [0.75, { handL: [0.5, 0.05, 0.06], chest: [3, -22, 0] }],
  [1.3, REST],
]);
/** The foot of the staff meets the ground, and the ground freezes outward from it. */
const GROUND = 0.8;
const ground = table(REST, [
  [0, REST],
  [
    0.42,
    {
      hip: [0, 0.02, 0],
      chest: [-10, 0, 0],
      head: [-6, 0, 0],
      handR: [0.36, 0.06, -0.06],
      haft: [0.1, 0.99, 0.02],
      both: [0.6, 0.18],
    },
  ],
  [0.66, { handR: [0.36, 0.1, -0.06], chest: [-13, 0, 0], haft: [0.12, 0.99, 0], both: [1, 0.18] }],
  [
    GROUND,
    {
      hip: [0.03, -0.14, 0],
      hips: [4, 0, 0],
      chest: [16, 0, 0],
      head: [2, 0, 0],
      handR: [0.37, -0.12, -0.05],
      haft: [0, 1, 0],
      both: [1, 0.18],
    },
  ],
  [1.15, { both: [1, 0.18], chest: [14, 0, 0], head: [-12, 0, 0] }],
  [1.45, { both: [0, 0.18] }],
  [1.8, REST],
]);
/** Lifts an open hand: the prison grows shut around them as the fingers close. */
const PRISON = [0.55, 1.0];
const prison = table(REST, [
  [0, REST],
  [0.35, { chest: [2, -8, 0], hips: [2, -6, 0], handL: [0.44, -0.36, 0.02], wristL: [0, 0, -60], curlL: [0] }],
  [PRISON[0], { handL: [0.46, -0.1, 0.02], chest: [-2, -10, 0], head: [2, 14, 0] }],
  [0.86, { handL: [0.44, 0.16, 0.04], wristL: [0, 0, 0], chest: [-9, -10, 0], hip: [-0.02, 0.01, 0] }],
  [PRISON[1], { curlL: [1], handL: [0.36, 0.1, 0.02], chest: [-4, -6, 0] }],
  [1.25, { curlL: [1], handL: [0.34, 0.06, 0.02] }],
  [1.7, REST],
]);
/** Noon burial: the staff turned to the sun, white silence, and one tap that breaks everything frozen. */
const NOON = [1.0, 2.3];
const noon = table(REST, [
  [0, REST],
  [0.5, { hip: [0, -0.06, 0], chest: [12, 0, 0], head: [14, 0, 0], handR: [0.35, -0.12, -0.05], both: [1, 0.18] }],
  [
    0.86,
    {
      hip: [0, 0.03, 0],
      chest: [-14, 0, 0],
      head: [-20, 0, 0],
      handR: [0.38, 0.14, 0.06],
      both: [0, 0.18],
      haft: [0.2, 0.98, 0.05],
      handL: [0.24, 0.02, 0.2],
      curlL: [0],
    },
  ],
  [
    NOON[0],
    {
      handR: [0.38, 0.2, 0.08],
      chest: [-18, 0, 0],
      haft: [0.2, 0.98, 0.05],
      handL: [0.14, 0.06, 0.4],
      wristL: [0, 0, 20],
      curlL: [0],
    },
  ],
  [1.5, { handR: [0.37, 0.19, 0.1], chest: [-16, 0, 0], handL: [0.06, 0.06, 0.48], wristL: [0, 0, 20], curlL: [0] }],
  [2.1, { hip: [0, 0.02, 0], chest: [-10, 0, 0], head: [6, 0, 0], handR: [0.38, 0.14, 0.1], handL: [0.1, 0, 0.46] }],
  [
    NOON[1],
    {
      hip: [0.02, -0.12, 0],
      hips: [4, 0, 0],
      chest: [14, 0, 0],
      head: [4, 0, 0],
      handR: [0.32, -0.14, 0.12],
      handL: [0.0, -0.36, 0.34],
    },
  ],
  [2.6, { chest: [10, 0, 0], head: [-4, 0, 0] }],
  [3.3, REST],
]);
export const frost = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 3.3, 0.7) },
    { name: 'Walk', seconds: 0.8, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.8) },
    { name: 'Attack', seconds: 1.3, loop: false, hits: [LANCE], key: lance },
    { name: 'Ground', seconds: 1.8, loop: false, hits: [GROUND], key: ground },
    { name: 'Prison', seconds: 1.7, loop: false, hits: PRISON, key: prison },
    { name: 'Ultimate', seconds: 3.3, loop: false, hits: NOON, key: noon },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.6) },
    dying(collapse(REST)),
  ],
};
