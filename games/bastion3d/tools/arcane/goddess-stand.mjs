// How the star goddess hovers and drifts.

import { plus, table, wave } from '../duty/keys.mjs';
import { afloat, hung } from './shared.mjs';

export const UP = 0.16;
export const REST = {
  hip: [0, UP, 0],
  hips: [2, -6, 0],
  waist: [0, 0, 0],
  chest: [-3, -4, 0],
  neck: [0, 0, 0],
  head: [5, 10, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  // the right palm is up: the book floats over it
  handR: [0.36, -0.14, 0.1],
  handL: [0.08, -0.42, 0.22],
  poleR: [-0.3, -0.9, 0.5],
  poleL: [-0.6, -0.5, 0.7],
  wristR: [-70, 0, 20],
  wristL: [0, 0, 24],
  curlR: [0.18],
  curlL: [0.12],
  ...hung(UP),
};
export const LOOP = 6;
export const idle = table(
  REST,
  [
    [0, {}],
    [1.7, { head: [8, -8, 3], handL: [0.24, -0.3, 0.16], wristL: [0, 0, -16] }],
    [2.9, { head: [2, 14, -3], handL: [0.3, -0.16, 0.22], wristL: [0, 0, 26], handR: [0.38, -0.08, 0.12] }],
    [4.4, { head: [6, 6, 0], handL: [0.12, -0.38, 0.24] }],
  ],
  LOOP,
);
const DRIFT = {
  hip: [0.02, UP, 0],
  hips: [9, 0, 0],
  waist: [2, 0, 0],
  chest: [0, 0, 0],
  head: [-6, 0, 0],
  handR: [0.32, -0.2, 0.14],
  handL: [-0.16, -0.4, 0.26],
  wristL: [0, 0, 34],
  footR: [-0.14, UP + 0.03, -0.05, -46, 5],
  footL: [-0.3, UP + 0.14, -0.05, -58, 5],
};
export const driftLoop = 2.4;
export const drift = (t) =>
  plus(afloat({ ...REST, ...DRIFT }, t, driftLoop, 0.025), {
    hips: [1.5 * wave(t, driftLoop, 0.1), 0, 2 * wave(t, driftLoop, 0.25)],
    handL: [0.03 * wave(t, driftLoop, 0.3), 0.02 * wave(t, driftLoop), 0],
  });
