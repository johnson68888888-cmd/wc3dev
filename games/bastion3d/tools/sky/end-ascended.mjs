// The second form at his greatest: the last night, how he is born out of the shell, hurt, and his fall.
import { table } from '../duty/keys.mjs';
import { COCOON, neck, tail } from './emperor-kit.mjs';
import { twins } from './motion.mjs';
import { AIR, LANDED, REST, wings } from './rest-ascended.mjs';

/** The end of heaven. He opens the night, stops it, closes his hands on what is in it, and lets go. */
export const END = { night: 1.15, still: 2.5, press: 3.3, shut: 5.0, burst: 5.45, seconds: 8.6 };
const THRONE = {
  ...REST,
  ...AIR,
  hip: [0, 7.5, 0],
  Chest: [-14, 0, 0],
  ...neck(-10, 0, 16),
  ...wings(14, -12, 12, 24, -12, 26),
  ...twins('hand', [0.2, 2.4, 2.0]),
};
const BEARING = {
  Chest: [-18, 0, 0],
  ...neck(-16, 0, 4),
  ...twins('hand', [0.8, 5.2, 1.6]),
  ...twins('Hand', [-70, 0, 0]),
  ...wings(36, -4, 34, 40, -8, 44),
};
export const ending = table(REST, [
  [0, REST],
  [
    0.4,
    { hip: [0, -2.2, 0], Hips: [12, 0, 0], Chest: [22, 0, 0], ...neck(20, 0, 14), ...wings(20, 40, 12, 34, 34, 30) },
  ],
  [0.8, { ...THRONE, hip: [0, 5.5, 0], ...wings(-30, 0, -8, -14, 0, -6), ...twins('hand', [0.6, 0.4, -0.6]) }],
  [END.night, THRONE],
  [END.still, { ...THRONE, hip: [0, 7.9, 0], ...BEARING }],
  [END.press, { ...THRONE, hip: [0, 7.4, 0], ...BEARING, ...neck(-20, 0, 6) }],
  [4.75, { ...THRONE, hip: [0, 6.9, 0], ...BEARING, ...twins('hand', [0.6, 4.6, 2.2]), Chest: [-24, 0, 0] }],
  // he takes it down into himself, and there is nothing to hear
  [
    END.shut,
    {
      ...THRONE,
      hip: [0, 6.6, 0],
      Chest: [30, 0, 0],
      ...neck(40, 0, 22),
      ...wings(10, 70, -10, 22, 64, 8),
      ...twins('hand', [2.4, 1.2, -2.7]),
    },
  ],
  [
    5.38,
    {
      ...THRONE,
      hip: [0, 6.3, 0],
      Chest: [36, 0, 0],
      ...neck(46, 0, 24),
      ...wings(8, 80, -16, 20, 72, 2),
      ...twins('hand', [2.2, 1.0, -2.9]),
    },
  ],
  [
    END.burst,
    {
      ...THRONE,
      hip: [-0.4, 9.2, 0],
      Chest: [-28, 0, 0],
      ...neck(-46, 0, -18),
      ...wings(30, -44, 34, 42, -40, 52),
      ...twins('hand', [-1.6, 1.6, 2.4]),
    },
  ],
  [
    6.4,
    { ...THRONE, hip: [-0.2, 8.9, 0], Chest: [-22, 0, 0], ...neck(-36, 0, -12), ...twins('hand', [-1.2, 1.4, 2.2]) },
  ],
  [7.6, { ...THRONE, hip: [0, 1, 0], ...neck(10), ...twins('hand', [0.2, 0.2, 0.6]) }],
  [7.85, { ...REST, hip: [0, -1.3, 0], Chest: [14, 0, 0], ...neck(-14), ...wings(20, -10, 16) }],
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
