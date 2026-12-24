// E01S, the archmage of the blazing sky: an old eagle. Slow to rise, and every blow falls like a wing beat.
import { table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { pyre as body } from './body-elite.mjs';
import { collapse, dying, flinch, hung } from './shared.mjs';

/** Wings opened by `out` degrees and lifted by `up`. */
const wings = (out, up = 0) => ({ WingR1: [0, -out, up], WingL1: [0, out, -up] });
const REST = {
  hip: [0, -0.02, 0],
  hips: [2, -10, 0],
  waist: [0, 0, 0],
  chest: [4, -6, 0],
  neck: [0, 0, 0],
  head: [0, 14, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.3, -0.2, 0.18],
  handL: [0.06, -0.5, 0.14],
  poleR: [-0.7, -0.5, 0.6],
  poleL: [-0.7, -0.3, 0.6],
  wristL: [0, 0, 10],
  curlL: [0.35],
  haft: [0.05, 0.99, 0.05],
  footR: [-0.1, 0, 0.02, 0, 14],
  footL: [0.12, 0, 0, 0, 5],
  ...wings(0),
};
const LOOP = 6;
const idle = table(
  REST,
  [
    [0, {}],
    [2, { head: [4, -6, 0], ...wings(-8, 4) }],
    [3.1, { head: [2, 16, 0], ...wings(10, -4), handL: [0.2, -0.36, 0.1], curlL: [0.05], wristL: [0, 0, 30] }],
    [4.6, { ...wings(-3, 2), handL: [0.18, -0.4, 0.12], curlL: [0.6] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.2,
  duty: 0.63,
  lift: 0.08,
  land: 16,
  push: 28,
  sink: -0.03,
  drop: 0.018,
  sway: 0.018,
  turn: 6,
  lean: 4,
  wide: 0,
  toes: 9,
};
const walk = (u) => {
  const c = Math.cos(u * Math.PI * 2);
  const v = Math.sin(u * Math.PI * 4);
  return {
    ...gait({ ...REST, chest: [4, 0, 0], head: [0, 0, 0] }, u, WALK),
    handR: [0.32 - 0.03 * c, -0.2, 0.18],
    haft: [0.1, 0.99, 0.04],
    handL: [0.04 + 0.16 * c, -0.5, 0.14],
    ...wings(4 * v, 3 * v),
  };
};

/** Drives the phoenix head of the staff forward with the whole shoulder. */
const EMBER = 0.62;
const ember = table(REST, [
  [0, REST],
  [
    0.34,
    {
      hip: [-0.1, -0.08, 0.03],
      hips: [-2, -34, 0],
      chest: [-6, -26, 0],
      head: [4, 56, 0],
      clavR: [8, -8],
      handR: [-0.08, 0.06, 0.34],
      haft: [-0.6, 0.78, 0.2],
      handL: [0.4, -0.06, 0.02],
      wristL: [0, 0, -20],
      curlL: [0],
      footL: [0.2, 0.05, 0, 10, 5],
      ...wings(24, 16),
    },
  ],
  [0.5, { handR: [-0.12, 0.09, 0.35], chest: [-8, -30, 0], ...wings(30, 20) }],
  [
    EMBER,
    {
      hip: [0.16, -0.12, -0.02],
      hips: [8, 18, 0],
      waist: [4, 0, 0],
      chest: [16, 20, 0],
      head: [-12, -34, 0],
      clavR: [2, 14],
      handR: [0.5, 0.0, 0.02],
      haft: [0.9, 0.42, 0],
      handL: [-0.12, -0.36, 0.3],
      footL: [0.36, 0, 0, 0, 4],
      footR: [-0.18, 0, 0.02, -30, 22],
      ...wings(-22, -14),
    },
  ],
  [0.8, { handR: [0.48, -0.06, 0], chest: [18, 22, 0] }],
  [1.35, REST],
]);
/** Plants the staff and throws the wings open: feathers rain down as a wall of fire. */
const WALL = 0.9;
const wall = table(REST, [
  [0, REST],
  [
    0.5,
    {
      hip: [-0.04, -0.12, 0],
      hips: [6, 0, 0],
      chest: [22, 0, 0],
      head: [10, 0, 0],
      handR: [0.36, -0.06, 0.06],
      handL: [0.2, -0.2, -0.16],
      curlL: [0.8],
      ...wings(-40, -10),
    },
  ],
  [0.74, { chest: [26, 0, 0], hip: [-0.05, -0.15, 0], ...wings(-46, -12) }],
  [
    WALL,
    {
      hip: [0.02, 0.02, 0],
      hips: [-4, 0, 0],
      chest: [-18, 0, 0],
      head: [-12, 0, 0],
      handR: [0.3, 0.2, 0.3],
      haft: [0.05, 0.98, 0.15],
      handL: [0.16, 0.24, 0.44],
      wristL: [0, 0, -20],
      curlL: [0],
      ...wings(46, 30),
    },
  ],
  [1.25, { chest: [-14, 0, 0], ...wings(40, 24) }],
  [1.8, REST],
]);
/** Sweeps the staff round behind him: the burning wind runs out along it. */
const WIND = 0.72;
const wind = table(REST, [
  [0, REST],
  [
    0.42,
    {
      hip: [-0.04, -0.12, 0.05],
      hips: [2, -46, 0],
      chest: [8, -34, 4],
      head: [-4, 74, 0],
      handR: [-0.2, -0.08, 0.4],
      haft: [-0.7, 0.3, 0.64],
      handL: [0.3, -0.24, 0.02],
      footR: [-0.2, 0, 0.04, 0, 34],
      ...wings(20, 6),
    },
  ],
  [0.58, { hips: [2, -52, 0], chest: [8, -40, 4] }],
  [
    WIND,
    {
      hip: [0.08, -0.12, -0.05],
      hips: [4, 22, 0],
      chest: [10, 26, -4],
      head: [-6, -40, 0],
      handR: [0.42, 0.02, 0.1],
      haft: [0.8, 0.24, 0.5],
      handL: [-0.2, -0.3, 0.34],
      footL: [0.26, 0, 0, 0, 8],
      footR: [-0.18, 0, 0.03, -20, 26],
      ...wings(-20, -6),
    },
  ],
  [
    0.88,
    { hips: [4, 36, 0], chest: [10, 36, -4], head: [-6, -60, 0], handR: [0.3, 0.02, -0.14], haft: [0.6, 0.26, -0.72] },
  ],
  [1.5, REST],
]);
/** Rises on burning wings, folds them and dives on the staff: the sky's wing is broken over the enemy. */
const FALL = 1.75;
const up = (h) => hung(h);
const skyfall = table(REST, [
  [0, REST],
  [
    0.35,
    {
      hip: [-0.03, -0.24, 0],
      hips: [10, 0, 0],
      chest: [26, 0, 0],
      head: [6, 0, 0],
      handR: [0.2, -0.3, 0.2],
      handL: [-0.1, -0.4, 0.3],
      curlL: [0.9],
      ...wings(-44, -26),
    },
  ],
  [
    0.7,
    {
      hip: [0, 0.9, 0],
      hips: [-2, 0, 0],
      chest: [-12, 0, 0],
      head: [4, 0, 0],
      handR: [0.1, 0.3, 0.3],
      haft: [-0.2, 0.96, 0.2],
      handL: [0.06, 0.1, 0.5],
      curlL: [0],
      ...up(0.92),
      ...wings(52, 34),
    },
  ],
  [
    1.35,
    {
      hip: [-0.06, 1.25, 0],
      hips: [-6, -14, 0],
      chest: [-20, -12, 0],
      head: [16, 22, 0],
      handR: [-0.08, 0.46, 0.2],
      haft: [-0.72, 0.66, 0.1],
      ...up(1.3),
      ...wings(58, 44),
    },
  ],
  [1.56, { hip: [-0.02, 1.3, 0], chest: [-24, -14, 0], ...up(1.35), ...wings(20, 50) }],
  [
    FALL,
    {
      hip: [0.12, -0.28, 0],
      hips: [16, 4, 0],
      waist: [8, 0, 0],
      chest: [30, 6, 0],
      head: [-26, -8, 0],
      handR: [0.48, -0.26, 0.04],
      haft: [0.62, 0.78, 0],
      handL: [-0.3, -0.1, 0.4],
      footR: [-0.3, 0.02, 0.02, -46, 14],
      footL: [0.26, 0, 0.02, 0, 5],
      ...wings(-34, -30),
    },
  ],
  [2.15, { chest: [32, 6, 0], ...wings(34, 14) }],
  [3, REST],
]);
export const pyre = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 3, 1) },
    { name: 'Walk', seconds: 1.05, loop: true, stride: WALK.stride, key: (t) => walk(t / 1.05) },
    { name: 'Attack', seconds: 1.35, loop: false, hits: [EMBER], key: ember },
    { name: 'Wall', seconds: 1.8, loop: false, hits: [WALL], key: wall },
    { name: 'Wind', seconds: 1.5, loop: false, hits: [WIND], key: wind },
    { name: 'Ultimate', seconds: 3, loop: false, hits: [0.7, FALL], key: skyfall },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.8) },
    dying(collapse(REST, wings(-30, -20))),
  ],
};
