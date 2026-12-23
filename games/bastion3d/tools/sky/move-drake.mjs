// U08, the star-fallen drake: a heavy animal on the ground, a storm above it. Neck, wings and tail each keep their
// time.
import { table, wave } from '../duty/keys.mjs';
import { meteor, REST, wings } from './drake-star.mjs';
import { add, loopOf, once, ripple, step, swing } from './motion.mjs';

const idle = table(
  REST,
  [
    [0, {}],
    [1.4, { Neck1: [-16, 14, 0], Neck2: [0, 14, 0], Head: [10, 12, 4] }],
    [2.6, { ...wings(6, 0, 4), Neck1: [-6, 0, 0], Head: [12, 0, 0] }],
    [3.1, { Jaw: [4, 0, 0], Head: [2, -4, 0] }],
    [4.2, { Neck1: [-14, -16, 0], Neck2: [0, -14, 0], Head: [10, -12, -4], Jaw: [-26, 0, 0] }],
  ],
  5.6,
);
const GAIT = { stride: 3, duty: 0.64, lift: 0.45, land: 8, push: 18 };
const LOOP = 1.0;
function walk(t) {
  const u = t / LOOP;
  return {
    ...REST,
    ...ripple('Tail', 5, t, LOOP, 7, 2),
    ...wings(-10 + 3 * swing(u * 2), -12, -6),
    hip: [0, -0.12 + 0.06 * swing(u * 2, 0.1), 0.05 * swing(u)],
    Hips: [1.5 * swing(u * 2), 4 * swing(u, 0.25), 2 * swing(u)],
    Chest: [2 * swing(u * 2, 0.3), -8 * swing(u, 0.25), -3 * swing(u)],
    Neck1: [-10 - 3 * swing(u * 2, 0.1), 6 * swing(u, 0.2), 0],
    Neck2: [2 + 3 * swing(u * 2, 0.2), 0, 0],
    Head: [8, -4 * swing(u, 0.2), 0],
    foreR: step(u, GAIT),
    hindL: step(u + 0.08, GAIT),
    foreL: step(u + 0.5, GAIT),
    hindR: step(u + 0.58, GAIT),
  };
}
/** Head drawn back like a snake's, thrown out, shut, and shaken. */
const HIT = 0.6;
const bite = table(REST, [
  [0, REST],
  [
    0.36,
    {
      hip: [-0.42, -0.2, 0],
      Chest: [-8, 0, 0],
      Neck1: [-46, 0, 0],
      Neck2: [36, 0, 0],
      Head: [26, 0, 0],
      Jaw: [-6, 0, 0],
      ...wings(16, 10, 8),
      Tail1: [-8, 0, 0],
    },
  ],
  [
    0.5,
    {
      hip: [-0.48, -0.22, 0],
      Chest: [-9, 0, 0],
      Neck1: [-50, 0, 0],
      Neck2: [40, 0, 0],
      Head: [28, 0, 0],
      Jaw: [10, 0, 0],
      ...wings(18, 12, 8),
    },
  ],
  [
    HIT,
    {
      hip: [0.75, -0.24, 0],
      Chest: [9, 0, 0],
      Neck1: [22, 0, 0],
      Neck2: [-8, 0, 0],
      Head: [-8, 0, 0],
      Jaw: [6, 0, 0],
      ...wings(-20, -20, -4),
      foreR: [0.5, 0, 0, 0, 0],
      foreL: [0.3, 0, 0, 0, 0],
    },
  ],
  [
    0.68,
    {
      hip: [0.78, -0.26, 0],
      Neck1: [24, 0, 0],
      Head: [-4, 0, 0],
      Jaw: [-32, 0, 0],
      foreR: [0.5, 0, 0, 0, 0],
      foreL: [0.3, 0, 0, 0, 0],
    },
  ],
  [0.86, { Neck1: [16, 18, 0], Head: [0, 14, 24], hip: [0.6, -0.2, 0] }],
  [1.0, { Neck1: [8, -18, 0], Head: [0, -14, -24], hip: [0.45, -0.18, 0] }],
  [1.45, REST],
]);
/** Four feet planted, wings thrown wide against the kick; the breath sweeps from its left to its right. */
const BREATH = [0.85, 1.05, 1.25, 1.45, 1.65];
const PLANT = {
  hip: [-0.2, -0.32, 0],
  ...wings(14, 16, 14),
  foreR: [0.15, 0, 0.12, 0, 0],
  foreL: [0.15, 0, -0.12, 0, 0],
};
const breath = table(REST, [
  [0, REST],
  [0.4, { ...PLANT, Chest: [-14, 0, 0], Neck1: [-42, 0, 0], Neck2: [22, 0, 0], Head: [22, 0, 0], Jaw: [-28, 0, 0] }],
  [0.68, { ...PLANT, Chest: [-16, 0, 0], Neck1: [-46, 6, 0], Neck2: [24, 6, 0], Head: [24, 6, 0], Jaw: [-24, 0, 0] }],
  [
    0.8,
    {
      ...PLANT,
      hip: [0.1, -0.36, 0],
      Chest: [4, 6, 0],
      Neck1: [8, 10, 0],
      Neck2: [0, 8, 0],
      Head: [0, 6, 0],
      Jaw: [12, 0, 0],
    },
  ],
  [
    1.7,
    {
      ...PLANT,
      hip: [-0.06, -0.36, 0],
      Chest: [4, -6, 0],
      Neck1: [8, -10, 0],
      Neck2: [0, -8, 0],
      Head: [0, -6, 0],
      Jaw: [12, 0, 0],
    },
  ],
  [2.3, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [
    0.1,
    {
      hip: [-0.22, -0.16, 0],
      Chest: [-5, 6, 0],
      Neck1: [-28, 16, 0],
      Head: [18, 10, 0],
      Jaw: [6, 0, 0],
      ...wings(14, 10, 4),
    },
  ],
  [0.5, REST],
]);
const fall = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hip: [-0.2, 0.05, 0],
      Chest: [-14, 0, 0],
      Neck1: [-44, 0, 0],
      Head: [-10, 0, 0],
      Jaw: [12, 0, 0],
      ...wings(30, 10, 14),
    },
  ],
  [
    0.9,
    {
      hip: [0.2, -0.8, 0.1],
      Hips: [2, 0, 10],
      Neck1: [20, 10, 0],
      Head: [8, 0, 0],
      ...wings(16, 0, 8),
      foreR: [0.4, 0, 0.4, 0, 0],
      foreL: [0.3, 0, -0.4, 0, 0],
      hindR: [-0.2, 0, 0.4, 0, 0],
      hindL: [-0.2, 0, -0.4, 0, 0],
    },
  ],
  [
    1.3,
    {
      hip: [0.2, -1.05, 0.15],
      Hips: [2, 0, 14],
      Neck1: [24, 22, 0],
      Neck2: [8, 14, 0],
      Head: [-6, 12, 10],
      Jaw: [-6, 0, 0],
      ...wings(20, 14, 6),
      foreR: [0.5, 0, 0.4, 0, 0],
      foreL: [0.3, 0, -0.4, 0, 0],
      hindR: [-0.3, 0, 0.4, 0, 0],
      hindL: [-0.3, 0, -0.4, 0, 0],
    },
  ],
  [
    1.8,
    {
      hip: [0.2, -1.1, 0.15],
      Hips: [2, 0, 14],
      Neck1: [26, 24, 0],
      Neck2: [8, 16, 0],
      Head: [-6, 14, 12],
      ...wings(23, 16, 6),
      foreR: [0.5, 0, 0.4, 0, 0],
      foreL: [0.3, 0, -0.4, 0, 0],
      hindR: [-0.3, 0, 0.4, 0, 0],
      hindL: [-0.3, 0, -0.4, 0, 0],
    },
  ],
]);
export const drake = [
  loopOf('Idle', 5.6, (t) =>
    add(idle(t), {
      ...ripple('Tail', 5, t, 5.6, 6, 2),
      Chest: [-1.2 * wave(t, 2.8), 0, 0],
      hip: [0, 0.03 * wave(t, 2.8), 0],
    }),
  ),
  loopOf('Walk', LOOP, walk, { stride: GAIT.stride }),
  once('Attack', 1.45, bite, { hits: [HIT] }),
  once('Breath', 2.3, breath, { hits: BREATH }),
  meteor,
  once('Hurt', 0.5, hurt),
  once('Death', 2, fall),
];
