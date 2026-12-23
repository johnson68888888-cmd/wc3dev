// The first form between his fights: asleep, waking, closing into the shell he breaks, hurt, and dying.
import { table } from '../duty/keys.mjs';
import { COCOON, neck, tail } from './emperor-kit.mjs';
import { twins } from './motion.mjs';
import { REST, wings } from './rest-emperor.mjs';

export const SLEEP = {
  ...REST,
  hip: [-0.1, -2.35, 0],
  Hips: [14, 0, 0],
  Chest: [30, 0, 0],
  ...neck(48, 0, 22),
  ...wings(26, 66, 30),
  handR: [1.2, 0.2, -1.6],
  handL: [1.2, 0.2, 1.6],
  footR: [-1.7, 0.25, 0.1, -40, 0],
  footL: [1.0, 0, -0.2, 0, 0],
};
/** He wakes: the heart first, then the eyes, then the ground feels his weight; the wings come last and all at once. */
export const wake = table(SLEEP, [
  [0, SLEEP],
  [0.9, SLEEP],
  [1.5, { ...neck(20, 0, 6), Chest: [24, 0, 0] }],
  [1.8, { ...neck(-4, 14, 0), hip: [0, -2.2, 0] }],
  [
    2.6,
    { ...REST, hip: [0.2, -0.6, 0], Hips: [10, 0, 0], Chest: [18, 0, 0], ...neck(-20, 0, 4), ...wings(20, 50, 24) },
  ],
  [2.95, { ...REST, Chest: [14, 0, 0], ...neck(6, 0, 10), ...wings(16, 56, 14), hip: [0, -0.5, 0] }],
  [
    3.15,
    {
      ...REST,
      Chest: [-16, 0, 0],
      ...neck(-30, 0, -14),
      ...wings(58, -28, 78),
      ...twins('hand', [-1.0, 0.4, 1.3]),
      ...tail(10, 0, 10),
    },
  ],
  [
    4.1,
    { ...REST, Chest: [-14, 0, 0], ...neck(-28, 0, -12), ...wings(54, -24, 72), ...twins('hand', [-0.9, 0.4, 1.2]) },
  ],
  [5, REST],
]);
/** The end of the first form: his wings close over a heart that has grown too bright for him, and it lifts him. */
export const SWAP = 2.7;
const shell = {
  ...REST,
  hip: [0, -1.5, 0],
  Hips: [10, 0, 0],
  Chest: [26, 0, 0],
  ...neck(40, 0, 20),
  ...wings(30, 86, 34),
  handR: [1.6, 1.0, -2.6],
  handL: [1.6, 1.0, 2.6],
  ...tail(6, 0, 10),
};
export const ascend = table(REST, [
  [0, REST],
  [0.25, { hip: [-0.5, -0.3, 0], Chest: [-22, 10, 0], ...neck(-34, 10, -10), ...wings(40, -30, 50) }],
  [0.75, { ...shell, hip: [0.2, -1.8, 0], footR: [-1.5, 0.25, 0.1, -40, 0], footL: [0.9, 0, -0.2, 0, 0] }],
  [1.7, { ...shell, hip: [0.1, -1.95, 0], footR: [-1.5, 0.25, 0.1, -40, 0], footL: [0.9, 0, -0.2, 0, 0] }],
  [2.05, { ...shell, hip: [0, 0.4, 0], loose: [0.8], ...twins('foot', [0, 0, 0, -30, 0]) }],
  [SWAP, { ...shell, hip: [0, COCOON.hip, 0], loose: [1], ...twins('foot', [-0.3, -0.3, -0.2, -40, 0]) }],
  [3.4, { ...shell, hip: [0, COCOON.hip + 0.15, 0], loose: [1], ...twins('foot', [-0.3, -0.3, -0.2, -40, 0]) }],
]);
export const hurt = table(REST, [
  [0, REST],
  [0.12, { hip: [-0.5, -0.3, 0], Chest: [-13, 14, 0], ...neck(-18, -18, 12), ...wings(20, 12, 26) }],
  [0.55, REST],
]);
export const fall = table(REST, [
  [0, REST],
  [0.3, { hip: [-0.7, -0.2, 0], Chest: [-24, 8, 0], ...neck(-40, 10, -10), ...wings(56, -20, 60) }],
  [0.8, { hip: [-0.5, -0.5, 0], Chest: [-12, 0, 0], ...neck(-20), ...wings(40, -10, 30) }],
  [
    1.25,
    {
      hip: [0.2, -2.4, 0],
      Hips: [14, 0, 0],
      Chest: [26, 0, 0],
      ...neck(36, 0, 20),
      ...wings(24, 20, 8),
      footR: [-1.8, 0.25, 0.1, -46, 0],
      footL: [1.0, 0, -0.2, 0, 0],
      handR: [1.4, -0.6, -0.4],
    },
  ],
  [1.9, { hip: [0.25, -2.45, 0], Chest: [30, 0, 0], ...neck(42, 0, 24), ...wings(20, 26, 4), loose: [0] }],
  [
    2.5,
    {
      hip: [1.6, -5.4, 0],
      Hips: [76, 6, 0],
      Chest: [6, 0, 0],
      ...neck(14, 26, -12),
      ...wings(-4, -16, 26),
      ...twins('hand', [1.2, 1.4, 0.8]),
      ...twins('foot', [-1.0, 1.9, 0.9, -80, 0]),
      loose: [1],
      ...tail(-74, 20, 0),
    },
  ],
]);
