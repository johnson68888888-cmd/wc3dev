// 断枷狱主: chained on his knees in a cage too low for him. He heaves, snaps one chain after the other, sets his back
// against the roof, then draws back and goes through the gates shoulder first, too fast to stop at once.

import { RISE } from '../../src/data/rise.ts';
import { table, wave } from '../duty/keys.mjs';
import { ease } from '../duty/pose.mjs';
import { idlePose } from './actor.mjs';
import { titan } from './titan.mjs';

const FIELD = RISE.F08.field;
/** He crouches this far behind the middle of the cage (m): folded up, he fills it from bars to bars. */
const BACK = 0.65;
const set = (k) => {
  const out = { ...k };
  for (const n of ['hip', 'pinR', 'pinL', 'footR', 'footL']) if (k[n]) out[n] = [k[n][0] - BACK, ...k[n].slice(1)];
  return out;
};
const inside = (keys) => keys.map(([t, k]) => [t, set(k)]);
const kneeling = {
  hip: [-0.75, 1.3, 0],
  hips: [30, 0, 0],
  waist: [8, 0, 0],
  chest: [22, 0, 3],
  head: [26, 5, 6],
  mantle: [0, 0, 0],
  pinR: [-0.55, 2.55, 2.15],
  pinL: [-0.6, 2.6, 2.15],
  holdR: [1],
  holdL: [1],
  poleR: [-0.3, -0.9, 0.5],
  poleL: [-0.3, -0.9, 0.5],
  handR: [1.1, -1.7, 0.4],
  handL: [1.0, -1.4, 0.4],
  footR: [-1.35, 0.34, 1.0, -55, 8],
  footL: [-1.35, 0.34, 1.25, -55, 8],
  knee: [-0.6],
  cell: [1],
};
const heave = {
  hip: [-0.3, 1.5, 0],
  hips: [38, 0, 0],
  waist: [2, 0, 0],
  chest: [2, 0, 0],
  head: [-24, 0, 0],
};
const stooped = {
  hip: [-0.45, 1.5, 0],
  hips: [42, 0, 0],
  waist: [14, 0, 0],
  chest: [16, 0, 0],
  head: [-34, 0, 0],
  holdR: [0],
  holdL: [0],
  handR: [1.0, -1.9, 0.5],
  handL: [1.0, -1.5, 0.45],
  footR: [-0.75, 0, 1.15, 0, 14],
  footL: [0.1, 0, 1.5, 0, 14],
  knee: [0.25],
};

const wake = table(
  set(kneeling),
  inside([
    [0, kneeling],
    [0.5, { head: [-6, -8, 0], chest: [14, 0, 0] }],
    [0.75, { hip: [-0.85, 1.28, 0], hips: [26, 0, 0], waist: kneeling.waist, chest: [16, 0, 0] }],
    [1.05, heave],
    [1.2, { ...heave, hip: [-0.25, 1.54, 0.08], chest: [0, 7, 0] }],
    [1.32, { hip: [-0.32, 1.48, -0.06], chest: [3, -6, 0] }],
    [1.6, { hip: [-0.85, 1.28, 0], hips: [30, 0, 0], waist: [8, 0, 0], chest: [20, 0, 0], head: [16, 0, 0] }],
    // the right arm, the great one, goes first
    [2.0, { hip: [-0.45, 1.42, -0.1], hips: [36, 10, 0], chest: [6, 14, -4], head: [-20, -12, 0] }],
    [2.28, { hip: [-0.18, 1.52, -0.14], hips: [38, 16, 0], chest: [0, 20, -6], head: [-26, -14, 0], holdR: [1] }],
    [2.28, { pinR: kneeling.pinR, poleR: kneeling.poleR }],
    [2.36, { pinR: [0.5, 1.9, 2.05], chest: [8, 30, 0], hip: [0, 1.46, -0.18] }],
    [2.46, { pinR: [1.7, 0.8, 1.5], poleR: [-0.4, 0.2, 1], chest: [18, 34, 4], hip: [0.05, 1.4, -0.2] }],
    [2.75, { pinR: [1.55, 0.72, 1.4], chest: [22, 18, 4], hips: [36, 8, 0], head: [-14, 0, 0] }],
    [2.9, { hip: [-0.35, 1.4, 0.1], chest: [16, -8, 4], hips: [32, -6, 0], waist: [8, 0, 0], head: [-16, 16, 0] }],
    [3.27, { hip: [-0.1, 1.5, 0.18], chest: [4, -26, 6], hips: [36, -16, 0], head: [-24, 10, 0], holdL: [1] }],
    [3.27, { pinL: kneeling.pinL, poleL: kneeling.poleL }],
    [3.35, { pinL: [0.4, 1.9, 2.05], chest: [10, -30, 0], hip: [0, 1.46, 0.2] }],
    [3.45, { pinL: [1.5, 0.6, 1.5], poleL: [-0.4, 0.2, 1], chest: [18, -32, -4], hip: [0.05, 1.4, 0.22] }],
    [4.2, { pinL: [1.45, 0.5, 1.5], pinR: [1.5, 0.72, 1.4], holdR: [1], holdL: [1] }],
    [3.55, { footL: kneeling.footL, footR: kneeling.footR, knee: kneeling.knee }],
    // one foot under him, then the other
    [3.75, { footL: [-0.6, 0.35, 1.45, -20, 12], hip: [-0.2, 1.4, 0.3], chest: [22, -8, 0], hips: [38, 0, 0] }],
    [3.95, { footL: stooped.footL, hip: [-0.2, 1.34, -0.25], knee: [0.1], head: [-20, 0, 0] }],
    [4.2, { footR: [-1.0, 0.25, 1.1, -20, 12], hip: [-0.3, 1.3, -0.3], waist: [16, 0, 0] }],
    [4.36, { footR: stooped.footR, hip: [-0.45, 1.24, 0], chest: [24, 0, 0], knee: [0.25], hips: [44, 0, 0] }],
    // his back meets the roof
    [4.58, { hip: [-0.45, 1.64, 0], chest: [12, 0, 0], head: [-38, 0, 0], handR: [0.8, -1.7, 0.9] }],
    [4.8, { hip: [-0.45, 1.44, 0], chest: [18, 0, 0], handL: [0.8, -1.4, 0.8] }],
    [5, stooped],
  ]),
);
/** Loose in the cage, he throws himself at the roof and paces on the spot. */
const hold = table(
  set(stooped),
  inside([
    [0, stooped],
    [0.5, { hip: [-0.5, 1.3, 0.12], chest: [22, 10, 0], head: [-30, 14, 0] }],
    [0.8, { hip: [-0.4, 1.64, 0.05], chest: [10, 4, 0], head: [-38, 6, 0], handR: [0.8, -1.7, 1.0] }],
    [1.1, { hip: [-0.45, 1.46, 0], chest: [17, 0, 0] }],
    [1.7, { hip: [-0.5, 1.34, -0.14], chest: [21, -12, 0], head: [-30, -16, 0], handL: [1.2, -1.2, 0.3] }],
    [1.95, { hip: [-0.2, 1.42, -0.1], chest: [18, 12, 0], handL: [1.9, -0.6, 0.1] }],
    [2.25, { hip: [-0.45, 1.44, 0], handL: [1.0, -1.4, 0.5], head: [-34, 0, 0] }],
  ]),
  2.8,
);
const caged = [
  [0, stooped],
  [0.75, { cell: [1] }],
  [0.95, { cell: [0] }],
  // back and down, the great shoulder turned to the gates
  [0.42, { hip: [-1.15, 1.22, -0.1], hips: [40, 26, 0], waist: [10, 14, 0], chest: [12, 26, 0], head: [-26, -44, 0] }],
  [0.42, { footR: [-0.95, 0, 1.15, -10, 14], handR: [0.5, -1.2, 0.2], handL: [0.6, -1.4, 0.3], footL: stooped.footL }],
  [0.7, { hip: [0.85, 1.72, 0], hips: [34, 30, 0], waist: [8, 14, 0], chest: [8, 26, 0], head: [-22, -44, 0] }],
  [0.7, { footR: [0.6, 0.55, 1.1, -6, 10], footL: [0.1, 0, 1.5, -34, 14], handR: [0.7, -1.1, 0.1] }],
  [0.76, { hip: [1.05, 1.76, 0] }],
];
const charge = [
  ...inside(caged),
  // through: the first foot over the sill
  [
    0.98,
    {
      footR: [2.75, 0.45, 1.15, 8, 8],
      hip: [2.1, 2.05, 0.05],
      hips: [26, 18, 0],
      waist: [6, 6, 0],
      chest: [6, 10, 0],
    },
  ],
  [
    1.12,
    { footR: [3.15, 0, 1.15, 0, 8], hip: [2.75, 1.92, 0.15], footL: [1.0, 0.3, 1.5, -40, 10], head: [-24, -14, 0] },
  ],
  [1.12, { handR: [1.7, -1.0, 0.5], handL: [-0.6, -1.3, 1.0] }],
  // the body runs on ahead of its feet
  [
    1.36,
    { footL: [3.6, 0.5, 1.5, -8, 8], hip: [3.9, 2.12, 0.1], hips: [28, 0, 0], waist: [12, 0, 0], chest: [14, -8, 0] },
  ],
  [
    1.54,
    {
      footL: [5.1, 0, 1.55, 0, 8],
      hip: [4.75, 1.72, -0.1],
      hips: [34, -4, 0],
      chest: [24, -10, 0],
      head: [-34, 4, 0],
    },
  ],
  [1.54, { footR: [3.15, 0, 1.15, -30, 8], handR: [1.6, -1.9, 0.6], handL: [0.9, -1.5, 0.8] }],
  [1.78, { footR: [4.3, 0.4, 1.2, -6, 8], hip: [5.05, 1.84, -0.12], hips: [30, 0, 0], waist: [14, 0, 0] }],
  [
    1.98,
    { footR: [5.5, 0, 1.25, 0, 10], hip: [5.2, 1.62, 0.12], hips: [30, 0, 0], chest: [28, 4, 0], head: [-26, 0, 0] },
  ],
  [1.98, { handR: [1.4, -2.1, 0.7] }],
];
function exit(end) {
  const R = [end.R.x, 0, end.R.z, 0, 8];
  const L = [end.L.x, 0, -end.L.z, 0, 6];
  const home = [end.hip.x, end.hip.y, end.hip.z];
  return table(set(stooped), [
    ...charge,
    // he catches himself, draws up and bellows
    [2.3, { hip: [5.05, 1.9, 0.05], hips: [12, 0, 0], waist: [4, 0, 0], chest: [6, 0, 0], head: [-6, 0, 0] }],
    [2.3, { handR: [0.9, -2.0, 1.1], handL: [0.8, -1.6, 1.0], footL: [5.1, 0, 1.55, 0, 8] }],
    [2.62, { hip: [4.95, 2.24, 0], hips: [-4, 0, 0], waist: [-8, 0, 0], chest: [-20, 0, 0], head: [-26, 0, 0] }],
    [2.62, { handR: [0.4, -1.5, 1.9], handL: [0.3, -1.1, 1.7], footR: [5.5, 0, 1.25, 0, 10] }],
    [
      3.0,
      { hip: [4.9, 2.2, 0], chest: [-17, 0, 0], head: [-24, 6, 0], handR: [0.5, -1.4, 1.95], handL: [0.4, -1.0, 1.75] },
    ],
    [3.15, { footR: [5.5, 0, 1.25, 0, 10], footL: [5.1, 0, 1.55, 0, 8] }],
    [
      3.32,
      { footR: [5.0, 0.3, 1.2, 0, 9], hip: [4.75, 2.3, -0.15], chest: [4, 0, 0], head: [4, 0, 0], waist: [0, 0, 0] },
    ],
    [3.5, { footR: R, hip: [home[0] + 0.05, 2.26, 0.1], hips: [4, 0, 0], handR: [0.6, -2.1, 0.8] }],
    [3.68, { footL: [(L[0] + 5.1) / 2, 0.22, 1.58, 0, 7], hip: [home[0], 2.4, 0.12] }],
    [3.84, { footL: L, hip: home, hips: [0, 0, 0] }],
    [4.2, { hip: home }],
  ]);
}
const pant = (k, t, much) => ({
  ...k,
  chest: [k.chest[0] - much * 2.2 * wave(t, 2.6), ...k.chest.slice(1)],
  head: [k.head[0] + much * 1.6 * wave(t, 2.6, -0.12), ...k.head.slice(1)],
  hip: [k.hip[0], k.hip[1] + much * 0.02 * wave(t, 2.6, 0.05), k.hip[2] + much * 0.03 * wave(t, 5.2)],
});

export const gaoler = {
  id: 'F08',
  height: 6.1,
  chains: [
    {
      bones: ['Apron'],
      tip: [0.5, 0.95, 0],
      stiff: 40,
      drag: 4,
      most: 75,
      limbs: [
        ['R_Thigh', 'R_Calf', 0.5],
        ['L_Thigh', 'L_Calf', 0.5],
      ],
    },
    { bones: ['Train'], tip: [-0.5, 0.95, 0], stiff: 40, drag: 4, most: 60 },
  ],
  clips(body) {
    const stand = idlePose(body, FIELD);
    const out = exit({ R: stand.at('R_Foot'), L: stand.at('L_Foot'), hip: stand.at('Hip') });
    const settle = (t) => ease(3.1, 4.1, t);
    return [
      { name: 'Sleep', seconds: 5.2, loop: true, pose: (p, t) => titan(p, pant(set(kneeling), t, 1), stand) },
      { name: 'Wake', seconds: 5, pose: (p, t) => titan(p, pant(wake(t), t, 1 - ease(0, 0.6, t)), stand) },
      { name: 'Hold', seconds: 2.8, loop: true, pose: (p, t) => titan(p, hold(t), stand) },
      { name: 'Exit', seconds: 4.2, blend: settle, pose: (p, t) => titan(p, out(t), stand, settle(t)) },
    ];
  },
};
