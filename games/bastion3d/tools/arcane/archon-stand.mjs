// How the archon stands and walks.

import { TAU, table } from '../duty/keys.mjs';
import { gait } from '../tide/steps.mjs';

export const REST = {
  hip: [0, -0.05, 0],
  hips: [2, -4, 0],
  waist: [2, 0, 0],
  chest: [6, -4, 0],
  neck: [0, 0, 0],
  head: [-4, 8, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.22, -0.62, 0.2],
  handL: [0.24, -0.6, 0.2],
  poleR: [-0.8, -0.1, 0.6],
  poleL: [-0.8, -0.1, 0.6],
  wristR: [0, 0, 0],
  wristL: [0, 0, 0],
  curlR: [0.4],
  curlL: [0.4],
  footR: [-0.06, 0, 0.03, 0, 10],
  footL: [0.08, 0, 0.03, 0, 8],
};
export const LOOP = 5;
export const idle = table(
  REST,
  [
    [0, {}],
    [2, { head: [-2, -12, 0], curlR: [0.75], hip: [0, -0.06, 0.02] }],
    [3.4, { head: [-4, 14, 0], curlL: [0.75], curlR: [0.3], hip: [0, -0.06, -0.02] }],
  ],
  LOOP,
);
export const WALK = {
  stride: 1.0,
  duty: 0.66,
  lift: 0.13,
  land: 6,
  push: 14,
  sink: -0.07,
  drop: 0.035,
  sway: 0.05,
  turn: 11,
  lean: 5,
  wide: 0.02,
  toes: 10,
};
export const walk = (u) => {
  const c = Math.cos(u * TAU);
  return {
    ...gait({ ...REST, chest: [6, 0, 0], head: [-4, 0, 0] }, u, WALK),
    handR: [0.2 - 0.2 * c, -0.6, 0.2],
    handL: [0.2 + 0.2 * c, -0.6, 0.2],
    curlR: [0.7],
    curlL: [0.7],
  };
};
