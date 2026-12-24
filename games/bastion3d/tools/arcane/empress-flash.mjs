// The empress crosses the field between two heartbeats: she coils, is gone, stands behind them with her back turned,
// and snaps her fingers.
import { table } from '../duty/keys.mjs';
import { REST } from './empress-stand.mjs';

/** Gone, back again, and the snap. */
export const FLASHES = [0.36, 1.02, 1.5];
const upright = {
  hip: [0, 0.01, 0],
  hips: [0, 0, 0],
  waist: [0, 0, 0],
  chest: [-7, 0, 0],
  head: [8, 0, 0],
  clavR: [0, 0],
  handR: [0.3, 0.06, 0.32],
  poleR: [-0.5, -0.7, 0.6],
  wristR: [0, 0, 0],
  curlR: [0.3],
  handL: [-0.04, -0.4, 0.22],
  poleL: [-0.7, -0.4, 0.6],
  wristL: [0, 0, 10],
  footR: [-0.05, 0, -0.02, 0, 8],
  footL: [0.05, 0, -0.03, 0, 4],
};
export const flash = table(REST, [
  [0, REST],
  [
    0.2,
    {
      hip: [-0.05, -0.17, 0],
      hips: [6, 28, 0],
      chest: [12, 26, 0],
      head: [-8, -48, 0],
      handR: [0.24, 0.02, -0.3],
      poleR: [0.1, -0.5, 1],
      wristR: [0, 0, 0],
      curlR: [0.6],
      handL: [-0.1, -0.36, 0.28],
      wristL: [0, 0, 10],
      footL: [0.16, 0, -0.03, 0, 4],
      footR: [-0.16, 0, 0, -10, 16],
    },
  ],
  [0.31, { hip: [-0.07, -0.2, 0], chest: [15, 30, 0], handR: [0.2, 0.04, -0.33] }],
  [
    FLASHES[0],
    {
      hip: [0.14, -0.2, 0],
      hips: [10, -16, 0],
      chest: [24, -22, 0],
      head: [-16, 32, 0],
      handR: [0.46, 0.04, 0.26],
      curlR: [0],
      footL: [0.32, 0, -0.03, 0, 4],
      footR: [-0.24, 0, 0, -28, 20],
    },
  ],
  // unseen from here until she stands behind them
  [0.7, upright],
  [FLASHES[1], { ...upright, handR: [0.3, 0.14, 0.33] }],
  // she does not look round, only a little over her shoulder
  [1.4, { chest: [-10, -5, 0], head: [6, -24, 0], handR: [0.26, 0.32, 0.34], curlR: [0.75] }],
  [
    FLASHES[2],
    { chest: [-13, -8, 0], head: [8, -28, 0], handR: [0.22, 0.35, 0.38], wristR: [0, 0, -24], curlR: [0.1] },
  ],
  [1.8, { chest: [-11, -6, 0], head: [10, -14, 0], handR: [0.2, 0.3, 0.4], wristR: [0, 0, -10] }],
  [2.4, REST],
]);
