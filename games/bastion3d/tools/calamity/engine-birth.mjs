// How the runaway god-body leaves his furnace, already at his full: through its mouth, up on the jet of his wing, and
// down with both fists; as in engine-keys.mjs. The clip ends where he stands.
import { FIST, FLUNG, HUGGED, OVER, SMASH } from './engine-poses.mjs';

/** Where the mouth is, in his unit behind the place he comes down at; and how high he goes. */
const MOUTH = -1.42;
const HIGH = 0.86;
/** How far the threshold lies above the ground. */
const SILL = 0.28;
const LOW = {
  hang: 1,
  x: MOUTH,
  y: SILL - 0.17,
  bow: 26,
  lean: 14,
  nod: -34,
  FR: [0.08, 0, 0.02, 0, 8],
  FL: [-0.1, 0, 0.02, 14, 10],
};
const SHUT = { lift: -10, fore: 10, fan: -0.6, rail: 0 };
const PACKED = { WR: SHUT, WL: SHUT };
const DANGLE = { FR: [-0.03, 0.03, 0, 40, 0], FL: [-0.12, 0.09, 0.01, 56, 0] };
export const birth = {
  seconds: 7.6,
  hits: [0.5, 1.12, 1.72, 3.42, 4.14, 6.08],
  rows: [
    [0, { ...LOW, ...PACKED, twist: -36, R: { at: [-0.15, 0, 0.12], ...FIST }, shake: 0.6 }],
    [0.36, { ...LOW, ...PACKED, twist: -42, R: { at: [-0.18, 0, 0.12], ...FIST }, shake: 1.2 }],
    // the steel fist comes through the door
    [0.5, { ...LOW, ...PACKED, x: MOUTH + 0.14, twist: 34, R: { at: [0.32, 0.04, -0.05], ...FIST } }, 'in'],
    [0.78, { ...LOW, ...PACKED, x: MOUTH + 0.12, twist: 24, R: { at: [0.3, 0.05, 0.02], ...FIST, curl: 0.2 } }, 'out'],
    // the claw takes the frame and tears it off
    [
      0.96,
      {
        ...LOW,
        ...PACKED,
        x: MOUTH + 0.14,
        twist: -20,
        R: { at: [0.26, 0.02, 0.1], ...FIST, curl: 0.4 },
        L: { at: [0.3, 0.12, 0.02], f: [0.6, 0.6, 0.4], p: [-0.2, -0.3, 1], curl: -0.6 },
      },
      'in',
    ],
    [
      1.12,
      {
        ...LOW,
        ...PACKED,
        x: MOUTH + 0.12,
        twist: 40,
        R: { at: [0.24, 0.0, 0.12], ...FIST, curl: 0.4 },
        L: { at: [-0.02, 0.06, 0.32], f: [0.2, 0.2, 1], p: [-0.8, -0.3, 0], curl: 0.9 },
      },
      'in',
    ],
    [1.5, { ...LOW, ...HUGGED, x: MOUTH - 0.02, y: SILL - 0.22, shake: 0.9, heart: -1 }],
    [1.66, { ...LOW, ...HUGGED, x: MOUTH - 0.05, y: SILL - 0.235, shake: 1.8, heart: -1.4 }],
    [
      1.8,
      { hang: 1, x: MOUTH + 0.42, y: SILL + 0.06, lean: 44, bow: 16, nod: -40, ...PACKED, ...DANGLE, heart: 1 },
      'in',
    ],
    // straight up on the jet
    [
      2.35,
      {
        hang: 1,
        x: MOUTH + 0.86,
        y: HIGH - 0.06,
        lean: 6,
        bow: -4,
        nod: 10,
        ...DANGLE,
        R: { at: [-0.05, -0.29, 0.12], curl: 1 },
        L: { at: [-0.05, -0.28, 0.14], curl: -0.6 },
        WR: { lift: -16, fore: -10, fan: -0.5, rail: 0 },
        WL: { lift: -16, fore: -10, fan: -0.4, rail: 0 },
      },
      'out',
    ],
    // his plates come home, one blow after the other
    [2.75, { ...HUGGED, hang: 1, x: MOUTH + 0.92, y: HIGH, bow: 18, nod: -10, ...DANGLE, shake: 1.4 }],
    [3.26, { ...HUGGED, hang: 1, x: MOUTH + 0.95, y: HIGH + 0.02, bow: 26, ...DANGLE, shake: 1.8, heart: -1.4 }],
    [3.42, { ...FLUNG, hang: 1, x: MOUTH + 0.97, y: HIGH + 0.05, ...DANGLE, heart: 2 }, 'in'],
    [3.66, { ...FLUNG, hang: 1, x: MOUTH + 1, y: HIGH + 0.06, bow: -20, ...DANGLE, heart: 0.8 }, 'out'],
    [
      3.88,
      {
        ...OVER,
        hang: 1,
        x: MOUTH + 1.12,
        y: HIGH + 0.05,
        ...DANGLE,
        WR: { lift: 20, fore: -30, fan: 0.2, rail: 0 },
        WL: { lift: 20, fore: -30, fan: 0.2, rail: 0 },
      },
    ],
    [
      4.14,
      { ...SMASH, hang: 1, x: -0.02, y: -0.18, FR: [0.12, 0.17, 0.03, 0, 10], FL: [-0.08, 0.17, 0.03, 20, 12] },
      'in',
    ],
    [
      4.3,
      {
        ...SMASH,
        hang: 0,
        x: -0.02,
        y: -0.19,
        FR: [0.1, 0, 0.03, 0, 10],
        FL: [-0.1, 0, 0.03, 20, 12],
        WR: { lift: 26, fore: -10, fan: 0.9, rail: 0 },
        WL: { lift: 28, fore: -10, fan: 0.8, rail: 0 },
      },
      'out',
    ],
    [4.75, { ...SMASH, x: -0.02, y: -0.175, nod: -58, FR: [0.1, 0, 0.03, 0, 10], FL: [-0.1, 0, 0.03, 20, 12] }],
    // the claw goes for his own heart and the steel hand catches it
    [
      5.12,
      {
        y: -0.08,
        bow: 14,
        lean: 6,
        nod: -20,
        L: { at: [0.17, -0.06, -0.09], f: [-0.4, -0.1, -1], p: [-1, 0, 0.1], curl: -0.5 },
        FR: [0.06, 0, 0.03, 0, 10],
        FL: [-0.08, 0, 0.03, 8, 14],
      },
    ],
    ...[
      [5.3, 0.2, 1],
      [5.86, 0.23, 2.2],
    ].map(([t, off, shake]) => [
      t,
      {
        y: -0.1,
        bow: 12,
        lean: 4,
        nod: -14,
        twist: 8,
        shakeL: shake,
        shake: shake * 0.3,
        heart: -1,
        L: { at: [off, -0.08, -0.07], f: [-0.4, -0.1, -1], p: [-1, 0, 0.1], curl: 0.2 },
        R: { at: [0.2, -0.13, -0.17], f: [0.4, 0.4, -1], p: [-0.7, 0.3, -0.3], curl: 0.8 },
        FR: [0.06, 0, 0.03, 0, 10],
        FL: [-0.08, 0, 0.03, 8, 14],
      },
      'in',
    ]),
    [6.08, { ...FLUNG, y: -0.03, heart: 2.6, FR: [0.06, 0, 0.05, 0, 14], FL: [-0.08, 0, 0.05, 0, 18] }, 'in'],
    [
      6.7,
      { ...FLUNG, y: -0.045, bow: -18, nod: 20, shake: 0.6, FR: [0.06, 0, 0.05, 0, 14], FL: [-0.08, 0, 0.05, 0, 18] },
      'out',
    ],
    [7.6, {}],
  ],
};
