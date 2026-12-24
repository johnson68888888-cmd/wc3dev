// How the empress stands and walks.

import { tread } from '../duty/biped.mjs';
import { TAU, table } from '../duty/keys.mjs';

export const REST = {
  hip: [0, -0.02, 0],
  hips: [0, -8, 0],
  waist: [0, 0, 0],
  chest: [-4, -4, 0],
  neck: [0, 0, 0],
  head: [6, 12, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.12, -0.46, 0.16],
  handL: [0.3, -0.2, -0.02],
  poleR: [-0.7, -0.4, 0.6],
  poleL: [-0.4, -0.7, 0.7],
  wristR: [0, 0, 14],
  wristL: [-60, 0, 10],
  curlR: [0.2],
  curlL: [0.25],
  footR: [-0.06, 0, -0.02, 0, 10],
  footL: [0.06, 0, -0.03, 0, 4],
};
export const LOOP = 6.4;
export const idle = table(
  REST,
  [
    [0, {}],
    [1.8, { head: [9, -4, 0], chest: [-5, -2, 0], handL: [0.32, -0.12, 0.04] }],
    [3.0, { head: [3, 18, -2], handL: [0.36, -0.06, 0.1], curlL: [0.05], wristL: [-60, 0, -10] }],
    [4.0, { curlL: [0.8], handL: [0.34, -0.1, 0.08] }],
    [5.2, { head: [6, 10, 0], curlL: [0.25], handL: [0.3, -0.2, 0] }],
  ],
  LOOP,
);
export const WALK = { stride: 1.05, duty: 0.63, lift: 0.05, land: 8, push: 20 };
export const walkLoop = 1.12;
/** Long level steps. Whatever the hips do the back takes up again: her head is carried along as on a line. */
export function walk(u) {
  const [s, c] = [Math.sin(u * TAU), Math.cos(u * TAU)];
  const [R, L] = [tread(u, WALK), tread(u + 0.5, WALK)];
  return {
    ...REST,
    hip: [0, -0.045 - 0.007 * Math.cos(u * TAU * 2 - 0.5), 0.02 * Math.sin(u * TAU - 0.2)],
    hips: [0, 5 * c, -0.9 * s],
    waist: [0, -3 * c, 0.5 * s],
    chest: [-4, -4 * c, 0.4 * s],
    head: [4, 2 * c, 0],
    handR: [0.06 - 0.07 * c, -0.49, 0.18],
    handL: [0.06 + 0.07 * c, -0.49, 0.18],
    wristL: [0, 0, 14],
    poleL: [-0.7, -0.4, 0.6],
    footR: [R[0], R[1], -0.06, R[2], 4],
    footL: [L[0], L[1], -0.06, L[2], 4],
  };
}
