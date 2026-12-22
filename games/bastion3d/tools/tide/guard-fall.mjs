// T1 at rest, struck and dying (guard.mjs has the rest of the clips).
import { table } from '../duty/keys.mjs';

/** Chest out, arms wide; the great hammer stands on its pommel at his right hand, its head as high as his own. */
export const REST = {
  hip: [0, -0.05, 0],
  hips: [0, -6, 0],
  waist: [-1, 0, 0],
  chest: [-3, -6, 0],
  neck: [0, 0, 0],
  head: [2, 10, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.42, -0.64, 0.6],
  handL: [0.22, -0.74, 0.42],
  poleR: [-0.8, -0.4, 0.7],
  poleL: [-0.7, -0.2, 0.9],
  curlL: [0.85],
  wristL: [0, 0, 0],
  aim: [0.06, 0.97, 0.2],
  both: [0, 0.4],
  footR: [-0.12, 0, 0.02, 0, 16],
  footL: [0.14, 0, 0.02, 0, 10],
};

/** A blow lands on plate: he gives a hand's breadth and sets his feet again. */
export const hurt = table(REST, [
  [0, REST],
  [
    0.09,
    {
      hip: [-0.1, -0.1, 0.03],
      hips: [-4, -9, 2],
      chest: [-13, -16, 5],
      head: [12, 18, 4],
      handR: [0.44, -0.5, 0.64],
      handL: [0.34, -0.6, 0.5],
    },
  ],
  [0.24, { hip: [-0.08, -0.12, 0.03], chest: [-2, -9, 3], head: [4, 12, 2] }],
  [0.55, REST],
]);
/** One knee, the hammer for a crutch, then the weight of the plate has him. */
const KNEEL = {
  hip: [-0.02, -0.72, 0],
  hips: [16, 0, 0],
  waist: [8, 0, 0],
  chest: [22, 0, 0],
  head: [16, 0, 0],
  handR: [0.62, 0.56, 0.3],
  handL: [0.45, -0.7, 0.1],
  aim: [0.06, 0.99, 0.04],
  footL: [0.36, 0, 0.12, 0, 6],
  footR: [-0.62, 0.06, 0.1, -60, 10],
};
export const fall = table(REST, [
  [0, REST],
  [0.18, { hip: [-0.14, -0.14, 0.04], chest: [-14, -14, 4], head: [12, 16, 6] }],
  [0.75, KNEEL],
  [1.25, { ...KNEEL, hip: [0, -0.74, 0], chest: [28, 0, 0], head: [26, 4, 0] }],
  [
    1.8,
    {
      ...KNEEL,
      hip: [0.5, -0.98, -0.1],
      hips: [66, 6, -8],
      chest: [20, 0, 0],
      head: [8, 14, 0],
      handL: [0.55, 0.1, 0.35],
      handR: [0.6, 0.4, 0.2],
      aim: [0.6, -0.5, 0.6],
      footL: [-0.3, 0.06, 0.18, -84, 8],
      footR: [-0.7, 0.1, 0.1, -74, 10],
    },
  ],
  [
    1.98,
    {
      ...KNEEL,
      hip: [0.62, -1.1, -0.1],
      hips: [84, 8, -10],
      chest: [6, 0, 0],
      waist: [0, 0, 0],
      head: [-6, 24, 0],
      handL: [0.4, 0.3, 0.5],
      handR: [0.3, 0.6, 0.3],
      aim: [0.5, -0.02, 0.85],
      footL: [-0.85, -0.1, 0.26, -150, 6],
      footR: [-1.05, -0.1, -0.2, -146, 14],
    },
  ],
  [2.1, { hip: [0.62, -1.06, -0.1], hips: [82, 8, -10] }],
  [2.4, { hip: [0.63, -1.1, -0.1], hips: [85, 8, -10] }],
]);
