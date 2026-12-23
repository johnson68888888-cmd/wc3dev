// How the fallen emperor comes out of the crystal over his nest; as in eclipse-keys.mjs.
import { BURIED, COILED, HIGH, KNELT, SHROUD, TUCKED, WIDE } from './eclipse-poses.mjs';

/** Out of the crystal over his nest, and down to the foot of its stairs. `BIRTH`: where it hangs, in his unit. */
const BIRTH = { back: -1.9, high: 0.97 };
const IN = { x: BIRTH.back, y: BIRTH.high };
const CURLED = {
  ...SHROUD,
  bow: 24,
  nod: -34,
  legs: [38, 74, 0, 10, 32, 70, 0, 10],
  left: [0.16, 0.12, 0.02],
  el: -84,
  az: 6,
  grip: [0.13, 0.05, 0.14],
};
export const birth = {
  seconds: 6.6,
  hits: [0.9, 1.7, 4.3],
  rows: [
    [0, { ...IN, ...CURLED, shake: 0.3 }],
    [0.75, { ...IN, ...CURLED, bow: 27, shake: 1.2 }],
    // the sword comes through first
    [0.9, { ...IN, ...CURLED, grip: [0.24, 0.12, 0.12], az: 0, el: -8, bow: 14, twist: 18, nod: -10 }, 'in'],
    [1.5, { ...IN, ...CURLED, grip: [0.2, 0.12, 0.12], az: 0, el: -8, bow: 16, twist: 10, nod: -14, shake: 1.4 }],
    [
      1.7,
      {
        ...IN,
        bow: -26,
        nod: 24,
        ...WIDE,
        lift: [30, -14],
        az: 84,
        el: 6,
        cut: 88,
        left: [0.02, 0.12, 0.34],
        point: [0.1, -0.2, 1],
        fist: -1,
      },
      'in',
    ],
    [
      2.3,
      {
        x: BIRTH.back + 0.05,
        y: BIRTH.high + 0.06,
        bow: -12,
        nod: -6,
        ...WIDE,
        az: 78,
        el: 0,
        left: [0.06, 0.1, 0.32],
        point: [0.3, -0.3, 1],
      },
      'out',
    ],
    // he hangs before the fan of blades, breast out, and lifts the sword
    [
      3.2,
      {
        x: BIRTH.back + 0.05,
        y: BIRTH.high + 0.1,
        bow: -16,
        nod: -4,
        ...WIDE,
        lift: [26, -12],
        az: 80,
        el: -6,
        left: [0.02, 0.1, 0.34],
        point: [0.2, -0.3, 1],
      },
    ],
    [3.65, { x: BIRTH.back + 0.4, y: BIRTH.high + 0.26, ...HIGH, ...WIDE, legs: [20, 50, 2, 0, 0, 60, 2, 0] }],
    [
      3.9,
      { x: BIRTH.back + 0.9, y: BIRTH.high + 0.24, ...HIGH, el: 130, ...TUCKED, legs: [30, 60, 2, 0, 10, 70, 2, 0] },
    ],
    [4.3, { ...BURIED, grip: [0.27, 0.13, 0.03], x: -0.05, y: -0.24, legs: KNELT, ...TUCKED }, 'in'],
    [4.46, { ...BURIED, grip: [0.27, 0.11, 0.03], x: -0.04, y: -0.28, bow: 34, legs: KNELT, ...WIDE }, 'out'],
    [4.95, { ...BURIED, grip: [0.27, 0.12, 0.03], x: -0.04, y: -0.27, bow: 24, nod: -34, legs: KNELT, ...WIDE }],
    // out of the ground, drawn back, and one sweep
    [5.35, { ...COILED, x: -0.02, y: 0.02, ...WIDE }, 'io'],
    [
      5.55,
      {
        grip: [0.24, 0.1, 0.02],
        az: 0,
        el: 2,
        cut: 88,
        twist: 6,
        bow: 8,
        x: 0.04,
        y: 0.04,
        lift: [-10, -10],
        fore: [-20, -16],
      },
      'in',
    ],
    [5.72, { grip: [0.08, 0.06, -0.12], az: -96, el: 4, cut: 88, twist: 34, bow: 6, x: 0.05, y: 0.04, ...WIDE }, 'out'],
    [6.6, {}],
  ],
};
