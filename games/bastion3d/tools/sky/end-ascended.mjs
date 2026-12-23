// The second form at his greatest: the last night, how he is born out of the shell, hurt, and his fall.
import { table } from '../duty/keys.mjs';
import { COCOON, neck, tail } from './emperor-kit.mjs';
import { twins } from './motion.mjs';
import { AIR, LANDED, REST, wings } from './rest-ascended.mjs';

/** The end of heaven. He opens the night, stops it, holds its sun up in one hand, bears it down on them, rolls it over
 *  the ground under his palm, and drives it in. */
export const END = { night: 1.15, still: 2.5, press: 3, cast: 4.3, land: 4.74, burst: 6.02, seconds: 8.6 };
const THRONE = {
  ...REST,
  ...AIR,
  hip: [0, 7.5, 0],
  Chest: [-14, 0, 0],
  ...neck(-10, 0, 16),
  ...wings(14, -12, 12, 24, -12, 26),
  ...twins('hand', [0.2, 2.4, 2.0]),
};
/** One hand is enough: upright, the other fist at his side, looking down on them. */
const HOLD = {
  ...THRONE,
  hip: [0, 4.6, 0],
  Chest: [-10, 6, 0],
  ...neck(12, 6, 10),
  handR: [0.5, 6.1, -0.8],
  HandR: [-80, 0, 0],
  handL: [0.3, 0.3, -0.7],
  ...wings(24, -16, 22, 32, -16, 36),
};
const DRAWN = {
  ...HOLD,
  hip: [-1.9, 5.6, 0],
  Hips: [-14, -10, 0],
  Chest: [-32, -30, 0],
  ...neck(26, 24, 8),
  handR: [-2.2, 5.9, 0.2],
  handL: [2.8, 2.2, 0.4],
  ...wings(38, -44, 36, 48, -40, 54),
};
/** Over the sun, all of him behind one arm. */
const BEARS = {
  ...REST,
  ...AIR,
  hip: [1.4, 5.6, 0],
  Hips: [34, 10, 0],
  Chest: [30, 28, 0],
  ...neck(-44, -22, -8),
  handR: [3.6, 0.5, -1.5],
  HandR: [30, 0, 0],
  handL: [-2.2, 1.6, -0.4],
  ...wings(30, -34, 26, 38, -30, 42),
  ...tail(-16, 12, 0),
};
const DROVE = {
  ...BEARS,
  hip: [3.0, 3.2, 0],
  Hips: [36, 14, 0],
  Chest: [44, 36, 0],
  handR: [3.8, -2.4, -1.8],
  ...wings(-26, 34, -20, -12, 30, -6),
};
export const ending = table(REST, [
  [0, REST],
  [
    0.4,
    { hip: [0, -2.2, 0], Hips: [12, 0, 0], Chest: [22, 0, 0], ...neck(20, 0, 14), ...wings(20, 40, 12, 34, 34, 30) },
  ],
  [0.8, { ...THRONE, hip: [0, 4.4, 0], ...wings(-30, 0, -8, -14, 0, -6), ...twins('hand', [0.6, 0.4, -0.6]) }],
  [END.night, { ...THRONE, hip: [0, 5, 0] }],
  [1.75, HOLD],
  [3.9, { ...HOLD, hip: [0, 5, 0], Chest: [-13, 4, 0] }],
  [4.18, DRAWN],
  [END.cast, { ...DRAWN, hip: [-2.1, 5.8, 0] }],
  [END.land, BEARS],
  // every beat of the wings pushes it on
  [5.0, { ...BEARS, hip: [1.7, 5.2, 0], ...wings(-20, 24, -14, -8, 20, 0) }],
  [5.28, { ...BEARS, hip: [1.5, 5.3, 0] }],
  [5.5, { ...BEARS, hip: [1.9, 4.8, 0], Chest: [36, 30, 0], ...wings(-24, 28, -18, -10, 24, -4) }],
  // the palm comes off it, and down again
  [
    5.84,
    {
      ...BEARS,
      hip: [-0.4, 6.8, 0],
      Hips: [8, -4, 0],
      Chest: [-14, -18, 0],
      ...neck(4, 12, 4),
      handR: [0.4, 5.2, -0.6],
      ...wings(40, -40, 36, 50, -36, 54),
    },
  ],
  [END.burst, DROVE],
  [6.35, { ...DROVE, hip: [3.1, 2.9, 0], Chest: [46, 37, 0] }],
  // the blast goes past him; he only straightens up in it
  [6.6, { ...DROVE, hip: [2.4, 3.0, 0], ...wings(30, -40, 30, 42, -36, 48) }],
  [
    7.2,
    {
      ...THRONE,
      hip: [0.4, 3, 0],
      Hips: [0, 0, 0],
      ...neck(6, 0, 8),
      ...twins('hand', [0.4, 0, 0.9]),
      ...wings(26, -26, 24, 36, -24, 40),
    },
  ],
  [7.7, { ...THRONE, hip: [0, 2.4, 0], ...neck(4, 0, 6), ...twins('hand', [0.3, 0, 0.7]) }],
  [END.seconds, REST],
]);
/** Out of the first form's cocoon: the four wings are flung open in the air, and he comes down on his feet. */
const wrapped = {
  ...REST,
  ...AIR,
  hip: [0, COCOON.hip, 0],
  Hips: [10, 0, 0],
  Chest: [26, 0, 0],
  ...neck(40, 0, 20),
  ...wings(-30, 86, -44, 30, 80, 10),
  handR: [1.8, 1.0, -2.8],
  handL: [1.8, 1.0, 2.8],
  ...tail(6, 0, 10),
};
export const FLUNG = 0.92;
export const LANDS = 2.2;
export const born = table(wrapped, [
  [0, wrapped],
  [0.8, { ...wrapped, hip: [0, COCOON.hip + 0.3, 0], Chest: [32, 0, 0] }],
  [
    FLUNG,
    {
      ...THRONE,
      hip: [0, 5, 0],
      Chest: [-26, 0, 0],
      ...neck(-44, 0, -16),
      ...wings(28, -36, 30, 40, -34, 50),
      ...twins('hand', [-1.4, 1.2, 2.2]),
      ...tail(-10, 0, -6),
    },
  ],
  [1.75, { ...THRONE, hip: [0, 5.3, 0], Chest: [-20, 0, 0], ...neck(-36, 0, -12), ...twins('hand', [-1.2, 1, 2]) }],
  [LANDS, { ...LANDED, hip: [0.6, -2.3, 0], ...wings(36, -10, 30, 46, -10, 52) }],
  [2.6, { ...LANDED, hip: [0.6, -2.4, 0], ...wings(26, -10, 20, 36, -10, 40) }],
  [3.6, REST],
]);
export const hurt = table(REST, [
  [0, REST],
  [0.1, { hip: [-0.5, -0.3, 0], Chest: [-14, -16, 0], ...neck(-20, 18, 10), ...wings(12, 14, 10, 24, 14, 26) }],
  [0.5, REST],
]);
export const fall = table(REST, [
  [0, REST],
  [
    0.35,
    { ...THRONE, hip: [0, 1.6, 0], Chest: [-28, 0, 0], ...neck(-46, 10, -14), ...wings(30, -30, 30, 40, -30, 48) },
  ],
  [0.95, { ...THRONE, hip: [0, 2.2, 0], Chest: [-22, 8, 0], ...neck(-30, 20, 0) }],
  [
    1.3,
    {
      hip: [0, -2.7, 0],
      loose: [0],
      Hips: [12, 0, 0],
      Chest: [26, 0, 0],
      ...neck(36, 0, 20),
      footR: [-1.8, 0.25, 0.1, -46, 0],
      footL: [1.0, 0, -0.2, 0, 0],
      ...wings(-34, 20, -20, 10, 20, 0),
    },
  ],
  [2.0, { hip: [0, -2.75, 0], loose: [0], Chest: [30, 0, 0], ...neck(42, 0, 24), ...wings(-46, 30, -30, 6, 26, -4) }],
  [
    2.7,
    {
      hip: [1.4, -6.6, 0],
      Hips: [77, -6, 0],
      Chest: [6, 0, 0],
      ...neck(14, -24, -12),
      ...wings(-30, -14, -20, -4, -10, 0),
      ...twins('hand', [1.0, 1.4, 0.8]),
      ...twins('foot', [-1.0, 1.9, 0.9, -80, 0]),
      loose: [1],
      ...tail(-76, -20, 0),
    },
  ],
]);
