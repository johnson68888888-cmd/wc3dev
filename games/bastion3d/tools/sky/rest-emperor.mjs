// How the first form stands and folds his wings: every motion of his starts and ends here.
import { neck, tail, wingsOf } from './emperor-kit.mjs';
import { twins } from './motion.mjs';

// J2, the emperor of the pale wings: he never hurries. Every blow is a sentence, spoken with the whole body.

export const wings = (up, ahead = 0, open = 0) => wingsOf('Wing', up, ahead, open);
export const REST = {
  hip: [0, -0.16, 0],
  Hips: [0, 0, 0],
  Chest: [0, 0, 0],
  HandR: [0, 0, 0],
  HandL: [0, 0, 0],
  loose: [0],
  ...neck(0),
  ...tail(),
  ...wings(4, -8, 6),
  ...twins('hand', [0.1, -0.2, 0.1]),
  ...twins('foot', [0, 0, 0.12, 0, 4]),
};
