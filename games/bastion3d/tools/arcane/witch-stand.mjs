// How the hatted witch stands, skips and flicks a star.
import { TAU, table } from '../duty/keys.mjs';
import { gait } from '../tide/steps.mjs';

export const REST = {
  hip: [0, -0.02, 0.03],
  hips: [0, -10, -3],
  waist: [0, 2, 2],
  chest: [0, -4, 2],
  neck: [0, 0, 0],
  head: [2, 14, -4],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.2, -0.22, 0.2],
  handL: [0.06, -0.24, 0.24],
  poleR: [-0.7, -0.5, 0.6],
  poleL: [-0.5, -0.1, 0.9],
  wristL: [0, 40, 30],
  curlL: [0.5],
  haft: [0.04, 0.99, 0.12],
  footR: [-0.05, 0, -0.03, 0, 14],
  footL: [0.1, 0, -0.04, 0, 4],
};
export const LOOP = 5.6;
export const idle = table(
  REST,
  [
    [0, {}],
    // tosses the staff's head from side to side and looks for a victim
    [1.2, { head: [0, -18, 6], haft: [0.16, 0.96, -0.12], hip: [0, -0.03, -0.02], hips: [0, -4, 3] }],
    [2.4, { head: [4, 22, -8], haft: [0.02, 0.98, 0.2], hip: [0, -0.02, 0.04], hips: [0, -12, -4] }],
    [3.4, { handL: [0.3, 0.06, 0.02], wristL: [0, 0, 40], curlL: [0], head: [-4, -8, 8], poleL: [-0.2, -0.8, 0.6] }],
    [4.4, { handL: [0.26, 0.02, 0.1], wristL: [0, 0, -10], curlL: [0.3], head: [2, 10, -4] }],
  ],
  LOOP,
);
export const WALK = { stride: 1.45, duty: 0.52, lift: 0.13, land: 8, push: 42, sink: -0.02, drop: 0.02, sway: 0.02 };
export const walkLoop = 0.82;
export function walk(u) {
  const c = Math.cos(u * TAU);
  const spring = Math.max(0, Math.sin((u * 2 + 0.55) * TAU)) * 0.035;
  const key = gait({ ...REST, hips: [0, 0, 0], chest: [0, 0, 0], head: [-2, 0, 0] }, u, WALK);
  key.hip[1] += spring;
  return {
    ...key,
    handR: [0.18 - 0.1 * c, -0.24 + 0.03 * Math.cos(u * TAU * 2), 0.24],
    haft: [-0.35 - 0.1 * c, 0.9, 0.2],
    handL: [0.02 + 0.2 * c, -0.32 + 0.03 * Math.cos(u * TAU * 2), 0.26],
    wristL: [0, 10, 25],
    curlL: [0.15],
    poleL: [-0.8, -0.3, 0.5],
  };
}
/** Flicks a stolen star off the ring: a lazy circle of the wrist, then a snap. */
export const FLICK = 0.5;
export const flick = table(REST, [
  [0, REST],
  [
    0.24,
    {
      hip: [-0.05, -0.05, 0.05],
      hips: [-2, -30, -2],
      chest: [-6, -22, 4],
      head: [2, 46, -8],
      clavR: [8, -6],
      handR: [-0.04, 0.12, 0.34],
      haft: [-0.72, 0.62, 0.3],
      handL: [0.4, -0.06, 0.06],
      wristL: [0, 0, 10],
      curlL: [0.1],
      footL: [0.16, 0.05, -0.02, 8, 4],
    },
  ],
  [0.38, { handR: [-0.06, 0.16, 0.34], haft: [-0.86, 0.42, 0.28], chest: [-8, -26, 4], hips: [-2, -33, -2] }],
  [
    FLICK,
    {
      hip: [0.09, -0.07, -0.02],
      hips: [5, 14, 2],
      chest: [10, 16, -3],
      head: [-6, -22, 4],
      clavR: [2, 14],
      handR: [0.46, 0.02, 0.05],
      haft: [0.8, 0.58, -0.05],
      handL: [-0.14, -0.24, 0.32],
      wristL: [0, 0, 40],
      footL: [0.26, 0, -0.02, 0, 3],
      footR: [-0.12, 0, -0.02, -30, 20],
    },
  ],
  [0.62, { handR: [0.45, -0.1, -0.02], haft: [0.92, 0.3, -0.2], chest: [13, 20, -3] }],
  [
    0.95,
    {
      hip: [0.02, -0.03, 0.02],
      hips: [0, -4, -2],
      chest: [2, 0, 1],
      head: [0, 6, -2],
      footR: [-0.08, 0, -0.03, -8, 16],
    },
  ],
  [1.2, REST],
]);
