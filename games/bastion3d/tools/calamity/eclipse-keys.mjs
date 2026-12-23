// The fallen emperor's motions as a few poses each: [second, pose, how it is come to]. Whatever a pose leaves out is as
// at rest. Lengths are the art's unit, angles degrees; see eclipse-rig.mjs for the names.
import { BURIED, COILED, HIGH, KNELT, TUCKED, WIDE } from './eclipse-poses.mjs';

const cleave = {
  seconds: 1.9,
  hits: [0.74],
  rows: [
    [0, {}],
    [0.42, { ...COILED, y: 0.03, x: -0.06, fore: [22, 16], lift: [10, 4], legs: [-8, 24, 2, 0, 16, 34, 2, 0] }],
    [0.62, { ...COILED, az: 138, y: 0.035, x: -0.075, twist: -44, fore: [28, 20], lift: [12, 6] }, 'out'],
    [0.74, { grip: [0.3, 0.05, 0.05], az: 8, el: -16, cut: 88, twist: 14, bow: 14, lean: 8, x: 0.14 }, 'in'],
    [
      0.84,
      { grip: [0.16, 0.06, -0.1], az: -104, el: -6, cut: 88, twist: 48, bow: 14, x: 0.2, ...WIDE, look: -8 },
      'line',
    ],
    [1.14, { grip: [0.12, 0.08, -0.12], az: -122, el: 2, cut: 88, twist: 50, bow: 10, x: 0.18, ...WIDE }, 'out'],
    [1.9, {}],
  ],
};
/** The point goes into the ground behind him and is torn forward and up. */
const rift = {
  seconds: 2.3,
  hits: [0.92],
  rows: [
    [0, {}],
    [
      0.45,
      { grip: [-0.02, 0.02, 0.27], az: 140, el: -34, cut: -30, twist: -40, bow: 6, y: -0.02, roll: 10, ...TUCKED },
    ],
    [0.76, { grip: [-0.05, -0.02, 0.27], az: 146, el: -42, cut: -30, twist: -46, bow: 12, y: -0.05, roll: 13 }, 'out'],
    [0.92, { grip: [0.24, -0.03, 0.16], az: 12, el: -62, cut: 180, twist: 4, bow: 18, lean: 12, x: 0.12 }, 'in'],
    [
      1.04,
      { grip: [0.27, 0.26, 0.0], az: -16, el: 46, cut: 180, twist: 30, bow: -10, lean: -6, x: 0.2, y: 0.06, ...WIDE },
      'line',
    ],
    [
      1.42,
      { grip: [0.2, 0.3, -0.02], az: -24, el: 74, cut: 180, twist: 34, bow: -14, x: 0.18, y: 0.07, ...WIDE },
      'out',
    ],
    [2.3, {}],
  ],
};
/** Wings drawn back like bows, let go from the uppermost pair down, and called home again. */
const quills = {
  seconds: 3.1,
  hits: [0.94, 1.06, 1.18, 2.2],
  rows: [
    [0, {}],
    [0.5, { fore: [-46, -40], lift: [20, -8], curl: [-26, -22], bow: 10, y: 0.05, left: [0.08, 0.02, 0.27] }],
    [0.86, { fore: [-60, -52], lift: [26, -12], curl: [-34, -30], fold: [0.2, 0.2], bow: 16, y: 0.07, shake: 0.5 }],
    [0.94, { fore: [44, -46], lift: [-4, -10], curl: [30, -20], bow: -2, y: 0.09 }, 'line'],
    [
      1.18,
      {
        fore: [34, 46],
        lift: [-10, 4],
        curl: [22, 30],
        bow: -12,
        y: 0.06,
        left: [0.22, 0.08, 0.26],
        point: [1, 0.1, 0.2],
      },
      'out',
    ],
    [1.7, { fore: [10, 12], lift: [0, 0], left: [0.26, 0.16, 0.2], point: [0.9, 0.5, 0], fist: -0.5, bow: -4 }],
    // the hand closes and they come
    [
      1.95,
      { fore: [-6, -6], ...{ lift: [10, 0] }, left: [0.12, 0.1, 0.2], point: [0.6, 0.8, -0.2], fist: 1, bow: -8 },
      'in',
    ],
    [
      2.2,
      { fore: [-34, -30], lift: [6, -6], curl: [-16, -16], bow: 12, x: -0.06, left: [0.06, 0.04, 0.24], fist: 1 },
      'in',
    ],
    [2.42, { fore: [-14, -12], bow: 4, x: -0.03, fist: 0.6 }, 'out'],
    [3.1, {}],
  ],
};
/** Up out of sight, and down on the point of his sword. While he is up there the fight moves him. */
const starfall = {
  seconds: 3.1,
  hits: [0.52, 1.4],
  rows: [
    [0, {}],
    [
      0.38,
      { y: -0.08, bow: 26, lean: 14, nod: -26, ...TUCKED, legs: [46, 92, 4, 0, 30, 84, 4, 0], grip: [0.06, 0.0, 0.25] },
    ],
    [0.52, { y: 0.1, bow: -8, nod: 20, lift: [-34, -30], fore: [6, 6], legs: [-6, 8, 2, 20, -10, 14, 2, 20] }, 'in'],
    [0.86, { y: 2.6, bow: -10, nod: 24, ...TUCKED, legs: [-6, 8, 2, 20, -10, 14, 2, 20] }, 'line'],
    [1.12, { y: 3, hold: 1, grip: [0.2, 0.2, 0.03], el: -88, az: 0, pitch: 10, ...TUCKED }, 'out'],
    [
      1.4,
      {
        y: -0.24,
        hold: 1,
        grip: [0.27, 0.23, 0.03],
        el: -86,
        az: 0,
        bow: 30,
        lean: 16,
        nod: -10,
        legs: KNELT,
        ...TUCKED,
      },
      'in',
    ],
    [
      1.56,
      {
        y: -0.28,
        hold: 1,
        grip: [0.27, 0.19, 0.03],
        el: -84,
        az: 0,
        bow: 36,
        lean: 18,
        nod: -20,
        legs: KNELT,
        ...WIDE,
      },
      'out',
    ],
    [
      2.15,
      { y: -0.27, hold: 1, grip: [0.27, 0.2, 0.03], el: -84, az: 0, bow: 28, lean: 14, nod: -30, legs: KNELT, ...WIDE },
    ],
    [2.45, { y: 0.02, hold: 0.6, grip: [0.2, 0.12, 0.08], el: -70, az: 6, bow: 4, lift: [-16, -10] }],
    [3.1, {}],
  ],
};
/** The cut, and then the wings do the work: they hook the two halves of the night and tear them apart. */
const HOOKED = { fore: [72, 58], curl: [34, 30], lift: [14, 6] };
const sunder = {
  seconds: 4.9,
  hits: [1.98, 3.3],
  rows: [
    [0, {}],
    [0.45, { grip: [0.12, -0.02, 0.14], az: 10, el: -60, bow: 12, lean: 8, y: -0.03, hold: 0.3, ...TUCKED }],
    [1.05, { ...HIGH, y: 0.12, ...WIDE }],
    [
      1.78,
      {
        ...HIGH,
        el: 132,
        grip: [0.06, 0.35, 0.05],
        bow: -23,
        lean: -9,
        y: 0.17,
        lift: [26, -14],
        fore: [-40, -30],
        shake: 0.7,
      },
    ],
    [1.98, { ...BURIED, x: 0.1, y: -0.06, lift: [-20, -18], fore: [-6, -4] }, 'in'],
    [2.14, { ...BURIED, x: 0.11, y: -0.09, el: -60, bow: 33, lift: [-26, -20] }, 'out'],
    [2.46, { ...BURIED, x: 0.1, y: -0.07, ...HOOKED }, 'over'],
    [2.62, { ...BURIED, x: 0.09, y: -0.07, ...HOOKED, bow: 30, shake: 0.6 }],
    [
      3.1,
      {
        ...BURIED,
        x: 0.06,
        y: -0.02,
        bow: 2,
        lean: 10,
        nod: 6,
        fore: [-34, -26],
        curl: [30, 26],
        lift: [30, 6],
        shake: 1.3,
      },
      'in',
    ],
    [3.3, { ...BURIED, x: 0.1, y: -0.08, bow: 30, fore: [-20, -14], lift: [-42, -30], curl: [-10, -10] }, 'in'],
    [3.75, { ...BURIED, x: 0.1, y: -0.08, bow: 28, fore: [-24, -18], lift: [-34, -24] }, 'out'],
    [4.2, { hold: 0.4, grip: [0.2, 0.08, 0.1], el: -44, az: 8, bow: 6, lean: 4, lift: [6, 0] }],
    [4.9, {}],
  ],
};
/** His five blows. */
export const BLOWS = { Cleave: cleave, Rift: rift, Quills: quills, Starfall: starfall, Sunder: sunder };
