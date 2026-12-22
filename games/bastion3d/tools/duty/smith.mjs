// H01, the stitching craftsman: hunched, one shoulder high, short quick steps; a heavy bone hammer in the right hand.
import { tread } from './biped.mjs';
import { plus, TAU, table, wave } from './keys.mjs';
import { smithBody } from './smith-body.mjs';
import { smithFall } from './smith-fall.mjs';
import { smithRest as REST } from './stances.mjs';

const WALK = { stride: 1.36, duty: 0.62, lift: 0.1, land: 14, push: 32 };
function walk(u) {
  const R = tread(u, WALK);
  const L = tread(u + 0.5, WALK);
  const s = Math.sin(u * TAU);
  const c = Math.cos(u * TAU);
  const c2 = Math.cos(u * TAU * 2 - 0.35);
  return {
    ...REST,
    hip: [0.02, -0.072 - 0.02 * c2, 0.03 * Math.sin(u * TAU - 0.15)],
    hips: [6, 8 * c, 2 - 4.5 * s],
    waist: [8 + 1.5 * c2, -5 * c, 1 + 3 * s],
    chest: [17 + 2 * c2, -9 * Math.cos(u * TAU - 0.25), -4 + 2 * s],
    neck: [-8, 3 * c, 1],
    head: [-11 - 1.5 * c2, 4 * c, 3 - s],
    clavR: [9 + 2 * c2, 4],
    clavL: [-3 + 2 * c2, 6 + 5 * c],
    handR: [0.2 - 0.05 * c, -0.365 - 0.012 * c2, 0.11],
    handL: [0.13 + 0.17 * Math.cos(u * TAU - 0.2), -0.48 + 0.05 * Math.max(0, c), 0.05],
    haft: [0.8, 0.28 + 0.07 * Math.cos(u * TAU * 2 - 1.1), 0.44],
    footR: [R[0], R[1], -0.035, R[2], 3],
    footL: [L[0], L[1], -0.035, L[2], 0],
  };
}

/** Three blows of a mason: two honest ones, then a short tap to set it, and a look at the seam. */
const strokes = [
  // time of the hit, height of the swing, weight
  [0.62, 1, 1],
  [1.5, 0.92, 0.92],
  [2.12, 0.45, 0.5],
];
const workLoop = 2.9;
function workRows() {
  const rows = [];
  const low = {
    hip: [0.05, -0.17, 0],
    hips: [16, 10, 2],
    waist: [14, 6, 0],
    chest: [24, 8, 4],
    head: [-20, -8, 0],
    neck: [-8, -3, 0],
    clavR: [2, 14],
    handR: [0.44, -0.3, -0.06],
    haft: [0.72, 0.69, -0.1],
  };
  const high = (k) => ({
    hip: [-0.03, -0.17 + 0.08 * k, 0.02],
    hips: [16 - 9 * k, 10 - 22 * k, 2],
    waist: [14 - 9 * k, 6 - 12 * k, 0],
    chest: [24 - 26 * k, 8 - 24 * k, 4 - 6 * k],
    head: [-20 + 14 * k, -8 + 22 * k, 0],
    neck: [-8 + 4 * k, -3 + 8 * k, 0],
    clavR: [2 + 20 * k, 14 - 20 * k],
    handR: [0.44 - 0.36 * k, -0.3 + 0.52 * k, -0.06 + 0.24 * k],
    haft: [0.72 - 1.14 * k, 0.69 + 0.16 * k, -0.1 + 0.3 * k],
  });
  for (const [t, k, w] of strokes) {
    rows.push([t - 0.13 - 0.08 * k, high(k)]);
    rows.push([t, low]);
    rows.push([
      t + 0.075,
      {
        ...low,
        handR: [0.43, -0.3 + 0.055 * w, -0.06],
        haft: [0.72 - 0.1 * w, 0.69 + 0.14 * w, -0.1],
        hip: [0.05, -0.185, 0],
      },
    ]);
    rows.push([t + 0.17, { ...low, hip: [0.045, -0.17, 0] }]);
  }
  rows.push([2.55, { ...low, head: [-14, 10, 9], hips: [18, 10, 2], chest: [28, 10, 8] }]);
  return rows;
}
const work = table(
  { ...REST, footR: [-0.2, 0, 0.03, 0, 12], footL: [0.2, 0, 0.02, 0, -4], handL: [0.36, -0.36, -0.02], curlL: [0.6] },
  workRows(),
  workLoop,
);

/** Contact at 55 % of the 1.3 s the walker's blow takes. */
const HIT = 0.715;
const strike = table(
  { ...REST, curlL: [0.7] },
  [
    [
      0,
      {
        hip: [0, -0.06, 0.02],
        hips: [5, -4, 2],
        waist: [7, -3, 0],
        chest: [14, -4, -3],
        handR: [0.2, -0.3, 0.12],
        haft: [0.7, 0.55, 0.4],
        handL: [0.2, -0.42, 0.04],
        clavR: [9, 4],
        footL: [0.1, 0, 0, 0, 0],
        footR: [-0.12, 0, 0.02, 0, 8],
        head: [-9, 3, 2],
      },
    ],
    [
      0.3,
      {
        hip: [-0.07, -0.1, 0.05],
        hips: [2, -26, 4],
        waist: [2, -14, 3],
        chest: [2, -26, 5],
        handR: [-0.06, 0.1, 0.27],
        haft: [-0.35, 0.92, 0.25],
        handL: [0.36, -0.22, -0.04],
        clavR: [20, -12],
        footL: [0.1, 0.05, 0, 8, 0],
        footR: [-0.12, 0, 0.02, 0, 8],
        head: [-4, 36, -4],
      },
    ],
    [
      0.53,
      {
        hip: [-0.085, -0.125, 0.055],
        hips: [1, -34, 4],
        waist: [0, -18, 4],
        chest: [-3, -32, 7],
        handR: [-0.13, 0.17, 0.27],
        haft: [-0.62, 0.74, 0.18],
        handL: [0.4, -0.16, -0.05],
        clavR: [24, -18],
        footL: [0.17, 0.07, 0, 12, 0],
        footR: [-0.12, 0, 0.02, 0, 8],
        head: [-2, 48, -5],
      },
    ],
    [
      0.62,
      {
        hip: [0.05, -0.12, 0.0],
        hips: [8, -4, 2],
        waist: [8, -10, 2],
        chest: [8, -22, 3],
        handR: [0.1, 0.12, 0.2],
        haft: [-0.1, 0.99, 0.2],
        handL: [0.22, -0.3, 0.06],
        clavR: [18, 0],
        footL: [0.26, 0, 0, 6, 0],
        footR: [-0.12, 0, 0.02, -8, 8],
        head: [-6, 24, -2],
      },
    ],
    [
      HIT,
      {
        hip: [0.15, -0.15, -0.03],
        hips: [14, 24, -2],
        waist: [12, 10, -3],
        chest: [20, 18, -6],
        handR: [0.47, -0.1, 0.0],
        haft: [0.72, 0.7, -0.12],
        handL: [-0.02, -0.4, 0.12],
        clavR: [2, 20],
        footL: [0.26, 0, 0, 0, 0],
        footR: [-0.12, 0, 0.02, -26, 8],
        head: [-14, -14, 3],
      },
    ],
    [
      HIT + 0.07,
      {
        hip: [0.155, -0.158, -0.03],
        hips: [15, 25, -2],
        waist: [13, 10, -3],
        chest: [21, 19, -6],
        handR: [0.468, -0.115, 0.0],
        haft: [0.75, 0.66, -0.14],
        handL: [-0.03, -0.4, 0.12],
        clavR: [2, 20],
        footL: [0.26, 0, 0, 0, 0],
        footR: [-0.12, 0, 0.02, -27, 8],
        head: [-14, -14, 3],
      },
    ],
    [
      0.94,
      {
        hip: [0.12, -0.15, -0.02],
        hips: [14, 28, -2],
        waist: [12, 12, -3],
        chest: [24, 26, -6],
        handR: [0.4, -0.36, -0.1],
        haft: [0.86, 0.5, -0.3],
        handL: [-0.02, -0.42, 0.12],
        clavR: [0, 18],
        footL: [0.26, 0, 0, 0, 0],
        footR: [-0.12, 0, 0.02, -20, 8],
        head: [-14, -22, 3],
      },
    ],
    [
      1.12,
      {
        hip: [0.03, -0.09, 0.0],
        hips: [9, 8, 0],
        waist: [9, 4, -1],
        chest: [18, 8, -4],
        handR: [0.3, -0.36, 0.04],
        haft: [0.8, 0.4, 0.2],
        handL: [0.1, -0.44, 0.08],
        clavR: [5, 8],
        footL: [0.18, 0.045, 0, 4, 0],
        footR: [-0.12, 0, 0.02, -4, 8],
        head: [-11, -5, 2],
      },
    ],
  ],
  1.3,
);

const idleLoop = 4.8;
const idle = table(
  REST,
  [
    [0, {}],
    [
      0.9,
      {
        hip: [0, -0.045, 0.03],
        hips: [4, 0, 3],
        head: [-9, 0, 3],
        haft: [0.78, 0.32, 0.42],
        handR: [0.2, -0.37, 0.1],
        chest: [15, 3, -3],
      },
    ],
    [2.0, { head: [-7, 22, 5], chest: [15, 8, -2], hip: [0, -0.05, 0.03], hips: [4, 2, 3] }],
    [2.7, { head: [-7, 20, 5], hip: [0, -0.052, -0.02], hips: [5, 0, 0] }],
    [3.3, { haft: [0.7, 0.62, 0.36], handR: [0.23, -0.31, 0.09], head: [2, -12, -2], chest: [17, 0, -4] }],
    [3.55, { haft: [0.78, 0.26, 0.42], handR: [0.2, -0.375, 0.1], head: [3, -14, -2] }],
    [
      4.0,
      {
        haft: [0.78, 0.33, 0.42],
        handR: [0.2, -0.37, 0.1],
        head: [-6, -6, 1],
        chest: [15, 3, -3],
        hip: [0, -0.045, -0.02],
        hips: [4, 0, 1],
      },
    ],
  ],
  idleLoop,
);
const breathe = (key, t, deep = 1) =>
  plus(key, {
    chest: [-1.6 * deep * wave(t, 2.4), 0, 0],
    clavR: [1.6 * deep * wave(t, 2.4, -0.05), 0],
    clavL: [1.6 * deep * wave(t, 2.4, -0.05), 0],
    hip: [0, 0.004 * wave(t, 2.4), 0],
  });

export const smith = {
  ...smithBody,
  clips: [
    { name: 'Idle', seconds: idleLoop, loop: true, key: (t) => breathe(idle(t), t) },
    { name: 'Walk', seconds: 0.8, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.8) },
    { name: 'Work', seconds: workLoop, loop: true, hits: strokes.map(([t]) => t), key: work },
    { name: 'Attack', seconds: 1.3, loop: true, hits: [HIT], key: strike },
    { name: 'Death', seconds: 1.9, loop: false, floor: true, key: smithFall },
  ],
};
