// The drake at rest, and its great leap: up on three strokes, a burning sweep, and down as a star.
import { table } from '../duty/keys.mjs';
import { once, pair } from './motion.mjs';

/** `down` lowers the wings, `ahead` swings them forward, `open` spreads the blades. */
export const wings = (down, ahead = 0, open = 0) => ({
  ...pair('Wing', [0, ahead, down], '1'),
  ...pair('Wing', [0, ahead * 0.4, down * 0.6], '2'),
  ...pair('Wing', [open * 0.3, 0, down * 0.35], '3'),
  ...pair('Wing', [-open * 0.3, 0, down * 0.35], '4'),
});
const FOLD = wings(-12, -12, -6);
const FEET = { foreR: [0, 0, 0, 0, 0], foreL: [0, 0, 0, 0, 0], hindR: [0, 0, 0, 0, 0], hindL: [0, 0, 0, 0, 0] };
const TAIL = Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`Tail${i}`, [0, 0, 0]]));
export const REST = {
  hip: [0, -0.08, 0],
  Hips: [0, 0, 0],
  Chest: [0, 0, 0],
  Neck1: [-10, 0, 0],
  Neck2: [2, 0, 0],
  Head: [8, 0, 0],
  Jaw: [-26, 0, 0],
  loose: [0],
  ...FOLD,
  ...TAIL,
  ...FEET,
};
/** The skill: three strokes lift it off, it hangs with its breath burning on the ground, folds, and falls as a star. */
const RAKE = [1.5, 1.7, 1.9, 2.1];
const STAR = 2.75;
const FLY = {
  ...REST,
  hip: [0, 4.6, 0],
  Hips: [-14, 0, 0],
  Chest: [-6, 0, 0],
  loose: [1],
  foreR: [-0.3, 0.1, 0, -30, 0],
  foreL: [-0.3, 0.1, 0, -30, 0],
  hindR: [-0.4, 0, 0, -30, 0],
  hindL: [-0.4, 0, 0, -30, 0],
};
const leap = table(REST, [
  [0, REST],
  [0.35, { hip: [-0.1, -0.7, 0], Chest: [-8, 0, 0], ...wings(-44, 8, 10), Neck1: [6, 0, 0] }],
  [0.6, { ...FLY, hip: [0, 1.6, 0], Hips: [-18, 0, 0], ...wings(38, 0, 12) }],
  [0.85, { ...FLY, hip: [0, 2.6, 0], ...wings(-36, 0, 10) }],
  [1.05, { ...FLY, hip: [0, 4, 0], ...wings(38, 0, 12), Neck1: [-40, 0, 0], Neck2: [20, 0, 0], Head: [22, 0, 0] }],
  [1.3, { ...FLY, ...wings(-22, 4, 12), Neck1: [-46, 0, 0], Neck2: [24, 0, 0], Head: [26, 0, 0] }],
  [
    1.45,
    {
      ...FLY,
      Hips: [6, 0, 0],
      ...wings(20, 6, 12),
      Neck1: [26, 0, 0],
      Neck2: [14, 0, 0],
      Head: [10, 0, 0],
      Jaw: [12, 0, 0],
    },
  ],
  [
    1.8,
    {
      ...FLY,
      Hips: [6, 0, 0],
      ...wings(-18, 6, 12),
      Neck1: [18, 0, 0],
      Neck2: [8, 0, 0],
      Head: [4, 0, 0],
      Jaw: [12, 0, 0],
    },
  ],
  [
    2.15,
    {
      ...FLY,
      Hips: [4, 0, 0],
      ...wings(26, 6, 12),
      Neck1: [8, 0, 0],
      Neck2: [2, 0, 0],
      Head: [0, 0, 0],
      Jaw: [12, 0, 0],
    },
  ],
  [2.4, { ...FLY, hip: [-0.3, 5.6, 0], Hips: [-22, 0, 0], ...wings(-50, 0, 10), Neck1: [-20, 0, 0] }],
  [
    2.6,
    { ...FLY, hip: [0.3, 4.4, 0], Hips: [34, 0, 0], ...wings(-30, -60, -10), Neck1: [-20, 0, 0], Head: [-10, 0, 0] },
  ],
  [
    STAR,
    {
      ...REST,
      hip: [0.9, -0.85, 0],
      Hips: [6, 0, 0],
      Chest: [8, 0, 0],
      Neck1: [14, 0, 0],
      Head: [-10, 0, 0],
      Jaw: [4, 0, 0],
      ...wings(28, 20, 16),
      foreR: [1.2, 0, 0.35, 0, 0],
      foreL: [1.1, 0, -0.35, 0, 0],
      hindR: [0.7, 0, 0.3, 0, 0],
      hindL: [0.7, 0, -0.3, 0, 0],
    },
  ],
  [
    3.05,
    {
      hip: [0.9, -0.9, 0],
      Neck1: [10, 0, 0],
      ...wings(24, 14, 14),
      foreR: [1.2, 0, 0.35, 0, 0],
      foreL: [1.1, 0, -0.35, 0, 0],
      hindR: [0.7, 0, 0.3, 0, 0],
      hindL: [0.7, 0, -0.3, 0, 0],
    },
  ],
  [3.8, REST],
]);
export const meteor = once('Skill', 3.8, leap, { hits: [...RAKE, STAR] });
