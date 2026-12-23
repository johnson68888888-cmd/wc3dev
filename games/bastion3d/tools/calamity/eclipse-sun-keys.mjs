// The five blows of the eclipsed god, whose sword carries a sun; as in eclipse-keys.mjs.
import { BURIED, COILED, HIGH, KNELT, TUCKED, WIDE } from './eclipse-poses.mjs';

/** The sword held straight up in one hand. */
export const ALOFT = { grip: [0.1, 0.34, 0.12], az: 0, el: 88, bow: -18, nod: 22, y: 0.08, ...WIDE };
/** Right to left, and back again before the first has landed. */
const reap = {
  seconds: 2.2,
  hits: [0.6, 1.14],
  rows: [
    [0, {}],
    [0.36, { ...COILED, y: 0.03, x: -0.06, fore: [22, 16], lift: [10, 4] }],
    [0.5, { ...COILED, az: 140, x: -0.08, twist: -46, fore: [30, 22], lift: [14, 6] }, 'out'],
    [0.6, { grip: [0.3, 0.05, 0.05], az: 8, el: -10, cut: 88, twist: 14, bow: 16, lean: 8, x: 0.14 }, 'in'],
    [0.7, { grip: [0.16, 0.08, -0.1], az: -108, el: 0, cut: 88, twist: 50, bow: 12, x: 0.2, ...WIDE }, 'line'],
    [0.98, { grip: [0.1, 0.1, -0.13], az: -130, el: 10, cut: 88, twist: 56, bow: 8, x: 0.12, fore: [26, 20] }, 'out'],
    [1.14, { grip: [0.3, 0.1, -0.02], az: -8, el: 4, cut: 88, twist: -8, bow: 14, lean: 8, x: 0.24 }, 'in'],
    [1.24, { grip: [0.12, 0.2, 0.24], az: 104, el: 26, cut: 88, twist: -44, bow: 0, x: 0.26, ...WIDE }, 'line'],
    [1.55, { grip: [0.06, 0.22, 0.26], az: 120, el: 34, cut: 88, twist: -48, bow: -6, x: 0.22, ...WIDE }, 'out'],
    [2.2, {}],
  ],
};
/** Gone between the first blow and 1.3 s; then he kneels behind them with the sword out, and stands. */
const DONE = {
  y: -0.24,
  legs: KNELT,
  bow: 24,
  nod: -12,
  grip: [0.08, 0.05, 0.28],
  az: 104,
  el: 2,
  cut: 88,
  twist: -42,
};
const flash = {
  seconds: 2.8,
  hits: [0.5, 1.8],
  rows: [
    [0, {}],
    [0.36, { y: -0.1, bow: 30, lean: 16, nod: -30, ...COILED, ...TUCKED, legs: [46, 92, 4, 0, 30, 84, 4, 0] }],
    [0.5, { x: 0.5, y: 0.02, pitch: 46, bow: 8, nod: -30, az: 160, el: -8, ...TUCKED }, 'in'],
    [1.3, { ...DONE, x: -0.3, ...TUCKED }],
    [1.42, { ...DONE, x: 0, ...WIDE }, 'out'],
    [1.66, { ...DONE, bow: 27, ...WIDE }],
    [1.8, { ...DONE, bow: 6, nod: 16, y: -0.22, lift: [30, -12], fore: [-32, -24] }, 'in'],
    [2.1, { ...DONE, bow: 10, nod: 8, y: -0.22, lift: [20, -10], fore: [-26, -20] }, 'out'],
    [2.8, {}],
  ],
};
const pyre = {
  seconds: 2.7,
  hits: [0.9],
  rows: [
    [0, {}],
    [0.5, { ...HIGH, y: 0.12, ...WIDE }],
    [0.76, { ...HIGH, el: 132, bow: -22, y: 0.16, lift: [26, -14], fore: [-40, -30] }, 'out'],
    [0.9, { ...BURIED, x: 0.1, y: -0.08, lift: [-20, -18] }, 'in'],
    [1.04, { ...BURIED, x: 0.11, y: -0.11, el: -60, bow: 34, lift: [-26, -20], fore: [-6, -4] }, 'out'],
    [1.9, { ...BURIED, x: 0.1, y: -0.09, bow: 28, ...WIDE, shake: 0.8 }],
    [2.7, {}],
  ],
};
/** The free hand calls them down, and closes. */
const blades = {
  seconds: 3.3,
  hits: [0.8, 2.05],
  rows: [
    [0, {}],
    [0.42, { left: [0.04, 0.32, 0.18], point: [0, 1, 0], fist: -0.8, bow: -16, nod: 16, y: 0.06, ...WIDE }],
    [0.68, { left: [0.0, 0.34, 0.18], point: [-0.3, 1, 0], fist: -1, bow: -20, nod: 20, y: 0.08, ...WIDE }, 'out'],
    [0.8, { left: [0.3, 0.0, 0.18], point: [1, -0.4, 0], fist: -0.8, bow: 16, x: 0.06, lift: [-16, -14] }, 'in'],
    [1.6, { left: [0.3, 0.06, 0.18], point: [1, 0, 0], fist: -0.9, bow: 8, x: 0.05, ...WIDE, shake: 0.7 }],
    [
      1.92,
      { left: [0.32, 0.16, 0.18], point: [1, 0.4, 0], fist: -1, bow: -8, lift: [22, -8], fore: [-30, -22] },
      'out',
    ],
    [2.05, { left: [0.1, 0.05, 0.24], point: [0.6, 0.8, -0.2], fist: 1, bow: 16, x: -0.04, fore: [10, 6] }, 'in'],
    [2.4, { left: [0.1, 0.05, 0.24], point: [0.6, 0.8, -0.2], fist: 1, bow: 10, ...WIDE }, 'out'],
    [3.3, {}],
  ],
};
/** He lets the sun out of the sword, and strikes it in two. */
const fall = {
  seconds: 5.3,
  hits: [2.3, 3.5],
  rows: [
    [0, {}],
    [0.5, { grip: [0.12, -0.02, 0.14], az: 10, el: -50, bow: 16, lean: 8, y: -0.05, ...TUCKED }],
    [0.9, { ...ALOFT, y: 0.14 }, 'in'],
    [1.7, { ...ALOFT, y: 0.16, bow: -22, shake: 0.6 }],
    [
      2.12,
      { ...HIGH, el: 136, grip: [0.04, 0.35, 0.05], bow: -26, lean: -9, y: 0.2, lift: [30, -14], fore: [-44, -34] },
      'out',
    ],
    [2.3, { ...BURIED, x: 0.12, y: -0.08, lift: [-20, -18], fore: [-6, -4] }, 'in'],
    [2.46, { ...BURIED, x: 0.13, y: -0.12, el: -60, bow: 35, lift: [-26, -20] }, 'out'],
    [3.3, { ...BURIED, x: 0.11, y: -0.1, bow: 26, nod: -30, lift: [24, 0], fore: [-10, -6], shake: 0.5 }],
    [3.5, { ...BURIED, x: 0.1, y: -0.12, bow: 34, fore: [-30, -22], lift: [-36, -26] }, 'in'],
    [4.1, { ...BURIED, x: 0.1, y: -0.1, bow: 26, nod: -34, ...WIDE }, 'out'],
    [5.3, {}],
  ],
};
export const SUN_BLOWS = { Reap: reap, Flash: flash, Pyre: pyre, Blades: blades, Fall: fall };
