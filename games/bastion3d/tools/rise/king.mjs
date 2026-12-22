// 断日傀皇: asleep on his throne; he looks up, takes the arms of the throne, leans in and rises. Standing, he
// draws the mace planted beside it and walks down into the field.

import { DRAW, RISE } from '../../src/data/rise.ts';
import { table, wave } from '../duty/keys.mjs';
import { ease } from '../duty/pose.mjs';
import { idlePose } from './actor.mjs';
import { titan } from './titan.mjs';

const STEP = 0.6;
const WALL = -0.25;
/** Where he stands in the end, ahead of the middle of the throne. */
const FIELD = RISE.F02.field;

const seated = {
  hip: [0.2, 1.98, 0],
  hips: [-7, 0, 0],
  waist: [9, 0, 3],
  chest: [20, 0, 4],
  head: [34, 6, 8],
  mantle: [0, 0, 0],
  pinR: [0.95, 2.4, 1.7],
  pinL: [0.95, 2.4, 1.7],
  holdR: [1],
  holdL: [1],
  poleR: [-0.7, -0.2, 0.9],
  poleL: [-0.7, -0.2, 0.9],
  haft: [0.32, 0.93, 0.2],
  footR: [1.42, STEP, 1.05, 0, 14],
  footL: [1.5, STEP, 1.1, 0, 18],
};
const upright = {
  hip: [1.2, 2.08 + STEP, 0],
  hips: [0, 0, 0],
  waist: [-2, 0, 0],
  chest: [-6, 0, 0],
  head: [6, 0, 0],
  holdR: [0],
  holdL: [0],
  handR: [0.95, -1.2, 0.55],
  handL: [0.55, -1.62, 0.5],
  footR: [1.36, STEP, 1.05, 0, 14],
  footL: [1.5, STEP, 1.1, 0, 18],
};
const wake = table(seated, [
  [0, seated],
  [0.45, { head: [31, 4, 7] }],
  [0.95, { head: [12, -10, 5], chest: [19, -1, 3] }],
  [1.35, { head: [-4, 6, -2], waist: [8, 0, 1], chest: [14, 1, 1] }],
  // both hands come up off the arms of the throne and take hold of them
  [1.55, { pinR: seated.pinR, pinL: seated.pinL }],
  [1.9, { pinR: [0.92, 2.72, 1.78], pinL: [0.88, 2.62, 1.78], chest: [6, 3, 1], head: [-6, -8, 0] }],
  [2.24, { pinR: [1.05, 2.42, 1.72], pinL: [1.0, 2.4, 1.7], chest: [15, 0, 0], head: [6, 2, 0] }],
  [2.45, { chest: [11, 0, 0], head: [-2, 0, 0], waist: [6, 0, 0] }],
  [2.7, { hip: seated.hip, hips: seated.hips, footR: seated.footR, footL: seated.footL }],
  // the weight comes over the feet before the seat lets go of him
  [3.4, { hip: [0.62, 2.02, 0], hips: [15, 0, 0], waist: [12, 0, 0], chest: [15, 0, 0], head: [-20, 0, 0] }],
  [3.4, { footR: [1.36, STEP, 1.05, 0, 14] }],
  [3.75, { holdL: [1], holdR: [1], pinR: [1.05, 2.42, 1.72] }],
  [3.95, { hip: [0.98, 2.24, 0], hips: [17, 0, 1], waist: [11, 0, 0], chest: [11, 0, 0], head: [-18, 0, 0] }],
  [4.35, { holdL: [0], holdR: [0], pinR: [1.05, 2.6, 1.8], pinL: [1.0, 2.5, 1.7] }],
  [4.95, { ...upright, haft: [0.1, 0.99, 0.1] }],
  [5, upright],
]);
const breathe = (k, t, much) => ({
  ...k,
  chest: [k.chest[0] - much * 1.6 * wave(t, 4), k.chest[1], k.chest[2]],
  head: [k.head[0] + much * 1.1 * wave(t, 4, -0.1), k.head[1], k.head[2]],
  hip: [k.hip[0], k.hip[1] + much * 0.006 * wave(t, 4), k.hip[2]],
});
/** He waits for the field to clear: he looks along the horizon and shifts his weight. */
const hold = table(
  upright,
  [
    [0, upright],
    [1.1, { head: [4, 24, 0], chest: [-6, 7, 0], hip: [1.2, 2.56, 0.07] }],
    [2.1, { head: [4, 20, 0], chest: [-7, 6, 0] }],
    [3.4, { head: [5, -26, 0], chest: [-6, -8, 0], hip: [1.2, 2.56, -0.07] }],
    [4.6, { head: [4, -20, 0], chest: [-7, -6, 0] }],
  ],
  6,
);

/** Where his hand closes around the planted haft. */
const MACE = [1.92, 3.35, 2.1];
function exit(end) {
  const R = [end.R.x, 0, end.R.z];
  const L = [end.L.x, 0, end.L.z];
  return table(upright, [
    [0, { ...upright, footR: [1.36, STEP, 1.05, 0, 14], footL: seated.footL, haft: [0.1, 0.99, 0.1] }],
    // chest out, a look over his realm, and to the mace that waits for him
    [
      0.35,
      { chest: [-13, 4, 0], waist: [-5, 0, 0], head: [2, 16, 0], hip: [1.18, 2.62, 0], handL: [0.35, -1.5, 0.95] },
    ],
    [0.45, { holdR: [0], pinR: MACE, handR: [0.95, -1.2, 0.55] }],
    [0.7, { head: [12, -34, 0], chest: [-6, -8, 2] }],
    [
      DRAW.grab,
      { holdR: [1], pinR: MACE, chest: [4, -15, 5], waist: [2, -4, 2], hip: [1.28, 2.54, 0.12], haft: [0, 1, 0] },
    ],
    // he settles under it, then the ground lets it go
    [DRAW.pull - 0.08, { pinR: MACE, holdR: [1], hip: [1.26, 2.44, 0.14], chest: [9, -16, 6], haft: [0, 1, 0] }],
    [DRAW.pull + 0.2, { pinR: [1.9, 4.35, 2.15], chest: [-13, -4, -2], waist: [-5, 0, 0], hip: [1.18, 2.62, -0.02] }],
    [DRAW.pull + 0.2, { head: [-4, -20, 0], haft: [0.05, 0.99, 0.12] }],
    [1.62, { holdR: [1], pinR: [1.9, 4.2, 2.1] }],
    [1.9, { holdR: [0], chest: [-9, -5, 0], head: [5, -6, 0], hip: [1.2, 2.56, -0.16], hips: [2, 0, -2] }],
    [1.9, { footR: [1.36, STEP, 1.05, -8, 14], handR: [0.95, -1.2, 0.55], handL: [0.4, -1.5, 0.8] }],
    [1.9, { haft: [0.1, 0.99, 0.1] }],
    // the right foot leaves the step and comes down in the dust with all of his weight
    [2.2, { footR: [2.0, 0.95, 1.1, 6, 12], hip: [1.6, 2.56, -0.2], hips: [6, 4, -4], chest: [0, -8, 2] }],
    [
      2.5,
      { footR: [2.75, 0.02, 1.2, 10, 10], footL: [1.5, STEP, 1.1, -14, 18], hip: [2.2, 2.18, 0.1], hips: [9, 5, 3] },
    ],
    [
      2.61,
      { footR: [2.78, 0, 1.2, 0, 10], hip: [2.42, 1.86, 0.22], chest: [13, 2, 4], head: [6, -2, 0], waist: [6, 0, 0] },
    ],
    [2.61, { handR: [0.9, -1.32, 0.6], handL: [0.2, -1.66, 0.7], haft: [0.34, 0.93, 0.1] }],
    [2.95, { hip: [2.6, 2.06, 0.26], chest: [4, 4, 2], head: [0, 0, 0], footL: [1.62, 0.7, 1.1, -34, 16] }],
    // the left one follows down
    [3.27, { footL: [2.7, 0.5, 1.2, 4, 14], hip: [3.0, 2.14, 0.12], hips: [4, -4, 2], chest: [2, 6, 0] }],
    [
      3.55,
      { footL: [L[0], 0, -L[2], 0, 6], hip: [end.hip.x - 0.12, 1.98, -0.06], hips: [3, 0, -2], chest: [8, 0, -2] },
    ],
    [3.55, { footR: [2.78, 0, 1.2, -6, 10], handL: [0.5, -1.6, 0.6], haft: [0.3, 0.94, 0.1] }],
    [
      3.81,
      {
        footR: [(R[0] + 2.78) / 2, 0.22, 1.3, -4, 8],
        hip: [end.hip.x, 2.12, -0.1],
        chest: [-4, 0, 0],
        head: [2, 0, 0],
      },
    ],
    [4.05, { footR: [R[0], 0, R[2], 0, 6], hip: [end.hip.x, end.hip.y, 0], hips: [0, 0, 0], waist: [0, 0, 0] }],
    [4.55, { footL: [L[0], 0, -L[2], 0, 6], chest: [0, 0, 0] }],
  ]);
}

export const king = {
  id: 'F02',
  height: 6.4,
  chains: [
    {
      bones: ['Apron'],
      tip: [0.5, 0.75, 0],
      stiff: 40,
      drag: 4,
      most: 80,
      limbs: [
        ['R_Thigh', 'R_Calf', 0.62],
        ['L_Thigh', 'L_Calf', 0.62],
      ],
    },
    { bones: ['Train'], tip: [-0.75, 0.3, 0], stiff: 40, drag: 4, most: 60 },
    // his cloak stays in front of the back of the throne: he sits on it, and draws it out over the seat
    { bones: ['Hem'], tip: [-1.2, 0.6, 0], stiff: 40, drag: 4, most: 100, wall: WALL },
  ],
  clips(body) {
    const stand = idlePose(body, FIELD);
    const end = { R: stand.at('R_Foot'), L: stand.at('L_Foot'), hip: stand.at('Hip') };
    const out = exit(end);
    const settle = (t) => ease(3.7, 4.55, t);
    return [
      { name: 'Sleep', seconds: 4, loop: true, pose: (p, t) => titan(p, breathe(seated, t, 1), stand) },
      { name: 'Wake', seconds: 5, pose: (p, t) => titan(p, breathe(wake(t), t, 1 - ease(0, 1, t)), stand) },
      { name: 'Hold', seconds: 6, loop: true, pose: (p, t) => titan(p, hold(t), stand) },
      { name: 'Exit', seconds: RISE.F02.exit, blend: settle, pose: (p, t) => titan(p, out(t), stand, settle(t)) },
    ];
  },
};
