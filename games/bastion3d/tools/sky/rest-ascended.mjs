// How the second form hangs in the air: every motion of his starts and ends here.
import { neck, tail, wingsOf } from './emperor-kit.mjs';
import { twins } from './motion.mjs';

// How the second form hangs in the air: every motion of his starts and ends here.

// J3, the verdict of heaven: the same emperor with nothing left to hold back. He hangs on four wings and only touches
// the ground to break it.

/** Upper and lower pair. */
export const wings = (up, ahead = 0, open = 0, lowUp = up * 0.5, lowAhead = ahead, lowOpen = open) => ({
  ...wingsOf('Wing', up, ahead, open),
  ...wingsOf('Low', lowUp, lowAhead, lowOpen),
});
export const REST = {
  hip: [0, -0.2, 0],
  Hips: [0, 0, 0],
  Chest: [0, 0, 0],
  HandR: [0, 0, 0],
  HandL: [0, 0, 0],
  loose: [0],
  ...neck(0),
  ...tail(),
  ...wings(-6, -14, -4, 4, -14, 4),
  ...twins('hand', [0.2, 0, 0.2]),
  ...twins('foot', [0, 0, 0.1, 0, 4]),
};

export const AIR = { loose: [1], ...twins('foot', [-0.8, -0.5, -0.2, -44, 0]) };
export const LANDED = {
  ...REST,
  hip: [1.4, -2.5, 0],
  Hips: [32, 8, 0],
  Chest: [34, 22, 0],
  ...neck(-46, -20, -16),
  handR: [2.6, 1.0, -2.6],
  handL: [-2.4, 2.0, -0.6],
  footL: [2.2, 0, -0.3, 0, 0],
  footR: [-1.4, 0.2, 0.3, -34, 0],
  ...wings(34, -20, 26, 44, -20, 50),
  ...tail(-14, 20, 0),
};
