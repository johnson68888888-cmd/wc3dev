// How the empress stands and walks.
import { TAU, table } from '../duty/keys.mjs';
import { gait } from '../tide/steps.mjs';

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
export const WALK = { stride: 1.2, duty: 0.64, lift: 0.06, land: 12, push: 26, sink: -0.03, drop: 0.014, sway: 0.028 };
export const walkLoop = 1.15;
export function walk(u) {
  const c = Math.cos(u * TAU);
  const key = gait({ ...REST, hips: [0, 0, 0], chest: [-4, 0, 0], head: [4, 0, 0] }, u, WALK);
  return {
    ...key,
    handR: [0.06 - 0.14 * c, -0.5, 0.16],
    handL: [0.06 + 0.14 * c, -0.5, 0.16],
    wristL: [0, 0, 14],
    poleL: [-0.7, -0.4, 0.6],
  };
}
