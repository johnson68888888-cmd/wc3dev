// The empress brings down a dead star with one hand.
import { table } from '../duty/keys.mjs';
import { REST } from './empress-stand.mjs';

/** The dead star. She reaches up without looking for effort, closes her fist on it, looks down at them, and pulls. Then
 *  she opens the hand. */
export const SUN = [2.5, 3];
export const lifted = (up) => ({ footR: [-0.04, up, -0.05, -42, 5], footL: [-0.16, up + 0.12, -0.05, -56, 5] });
export const sunfall = table(REST, [
  [0, REST],
  [
    0.45,
    {
      hip: [-0.03, -0.1, 0],
      hips: [6, 0, 0],
      chest: [16, 0, 0],
      head: [8, 0, 0],
      handR: [0.24, -0.42, 0.14],
      handL: [0.24, -0.42, 0.14],
      poleL: [-0.7, -0.4, 0.6],
      wristR: [0, 0, -60],
      wristL: [0, 0, -60],
      curlR: [0],
      curlL: [0],
    },
  ],
  [
    0.95,
    {
      hip: [0, 0.34, 0],
      hips: [-4, 0, 0],
      chest: [-16, 0, 0],
      head: [-16, 0, 0],
      handR: [0.12, 0.34, 0.36],
      handL: [0.12, 0.34, 0.36],
      poleR: [-0.4, -0.5, 0.8],
      poleL: [-0.4, -0.5, 0.8],
      wristR: [0, 0, -40],
      wristL: [0, 0, -40],
      ...lifted(0.36),
    },
  ],
  [
    1.45,
    {
      hip: [0, 0.62, 0],
      chest: [-24, -4, 0],
      head: [-24, 4, 0],
      handR: [0.06, 0.55, 0.1],
      curlR: [1],
      wristR: [0, 0, 0],
      handL: [0.0, 0.1, 0.44],
      wristL: [0, 0, 0],
      ...lifted(0.64),
    },
  ],
  // the hush: only the arm rises that last hand's breadth, and she looks down at them
  [
    2.36,
    {
      hip: [-0.02, 0.68, 0],
      hips: [-6, -8, 0],
      chest: [-24, -10, 0],
      head: [16, 16, 0],
      handR: [0.0, 0.57, 0.1],
      ...lifted(0.7),
    },
  ],
  [
    SUN[0],
    {
      hip: [0.1, 0.42, 0],
      hips: [12, 8, 0],
      waist: [6, 0, 0],
      chest: [28, 10, 0],
      head: [-14, -14, 0],
      handR: [0.46, -0.3, 0.1],
      wristR: [0, 0, -10],
      handL: [-0.22, 0.08, 0.42],
      footR: [-0.2, 0.46, -0.05, -44, 5],
      footL: [-0.36, 0.62, -0.05, -60, 5],
    },
  ],
  [2.66, { hip: [0.12, 0.34, 0], chest: [32, 12, 0], handR: [0.42, -0.4, 0.1] }],
  [2.88, { hip: [0.1, 0.34, 0], chest: [26, 10, 0], curlR: [1], head: [-8, -8, 0] }],
  [
    SUN[1],
    {
      hip: [0, 0.44, 0],
      hips: [-4, -6, 0],
      waist: [0, 0, 0],
      chest: [-14, -14, 0],
      head: [-4, 18, 0],
      handR: [0.2, 0.06, 0.45],
      curlR: [0],
      wristR: [0, 0, -30],
      ...lifted(0.46),
    },
  ],
  [3.5, { hip: [0, 0.3, 0], chest: [-8, -8, 0], handR: [0.14, 0, 0.44], ...lifted(0.32) }],
  [
    4.2,
    {
      hip: [0, -0.06, 0],
      hips: [2, -4, 0],
      chest: [4, -2, 0],
      head: [2, 8, 0],
      footR: [-0.06, 0, -0.02, 0, 10],
      footL: [0.06, 0, -0.03, 0, 4],
    },
  ],
  [4.8, REST],
]);
