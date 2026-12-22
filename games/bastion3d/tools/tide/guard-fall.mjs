// T1 at rest, struck and dying (guard.mjs has the rest of the clips).
import { table } from '../duty/keys.mjs';

export const REST = {
  hip: [0, -0.1, 0],
  hips: [3, -8, 0],
  waist: [3, 0, 0],
  chest: [6, -8, 0],
  neck: [0, 0, 0],
  head: [-6, 14, 0],
  clavR: [0, 6],
  clavL: [0, 6],
  handR: [0.5, -0.5, -0.5],
  handL: [0.5, -0.5, 0],
  poleR: [-0.4, -0.6, 0.9],
  aim: [0.42, 0.5, 0.78],
  both: [1, 0.5],
  footR: [-0.16, 0, 0.1, 0, 16],
  footL: [0.16, 0, 0.1, 0, 8],
};

/** A blow lands on plate: he gives a hand's breadth and sets his feet again. */
export const hurt = table(REST, [
  [0, REST],
  [
    0.09,
    { hip: [-0.1, -0.14, 0.03], hips: [-4, -10, 2], chest: [-8, -18, 5], head: [8, 20, 4], handR: [0.46, -0.44, -0.5] },
  ],
  [0.24, { hip: [-0.08, -0.17, 0.03], chest: [2, -12, 3], head: [0, 14, 2] }],
  [0.55, REST],
]);
/** One knee, the hammer for a crutch, then the weight of the plate has him. */
const KNEEL = {
  hip: [-0.02, -0.72, 0],
  hips: [16, 0, 0],
  waist: [8, 0, 0],
  chest: [22, 0, 0],
  head: [16, 0, 0],
  handR: [0.75, 0, -0.55],
  aim: [0.78, -0.62, 0],
  both: [1, -0.36],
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
      both: [0, -0.36],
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
      both: [0, -0.36],
      handL: [0.4, 0.3, 0.5],
      handR: [0.3, 0.6, 0.3],
      aim: [0.5, -0.02, 0.85],
      footL: [-0.85, -0.1, 0.26, -150, 6],
      footR: [-1.05, -0.1, -0.2, -146, 14],
    },
  ],
  [2.1, { hip: [0.62, -1.06, -0.1], hips: [82, 8, -10] }],
  [2.4, { hip: [0.63, -1.1, -0.1], hips: [85, 8, -10], both: [0, -0.36] }],
]);
