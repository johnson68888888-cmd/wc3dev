// The runaway god-body's ram, his plates and the three beats of his heart, as in engine-keys.mjs.
import { DUG, FLUNG, GUN, HUGGED, KNEEL, RAMMING } from './engine-poses.mjs';

export const ram = {
  seconds: 3,
  hits: [0.46, 1.1, 1.58],
  rows: [
    [0, {}],
    [
      0.32,
      {
        ...RAMMING,
        hang: 0,
        y: -0.19,
        x: -0.08,
        lean: 26,
        FR: [-0.12, 0, 0.04, 24, 10],
        FL: [0.1, 0, 0.03, 0, 6],
        WR: { lift: 26, fore: -40, fan: 0.6 },
        shake: 0.5,
      },
    ],
    [
      0.42,
      {
        ...RAMMING,
        hang: 0,
        y: -0.21,
        x: -0.1,
        lean: 26,
        FR: [-0.12, 0, 0.04, 24, 10],
        FL: [0.1, 0, 0.03, 0, 6],
        WR: { lift: 28, fore: -44, fan: 0.7 },
        shake: 1.2,
      },
    ],
    [0.5, { ...RAMMING }, 'in'],
    [0.78, { ...RAMMING, lean: 42 }],
    [0.88, { ...DUG }, 'in'],
    [1.06, { ...DUG, y: -0.21, bow: 30 }],
    [1.14, { ...RAMMING, roll: 10, lean: 44 }, 'in'],
    [1.34, { ...RAMMING, roll: 14, lean: 46 }],
    [1.42, { ...DUG, roll: -20 }, 'in'],
    [1.54, { ...DUG, roll: -22, y: -0.215, bow: 32 }],
    [1.62, { ...RAMMING, roll: -16, lean: 48, twist: 44 }, 'in'],
    [1.8, { ...RAMMING, roll: -20, lean: 48, twist: 46 }],
    // he has to stop himself with everything he has
    [1.94, { ...DUG, lean: -6, bow: 8, x: -0.06 }, 'in'],
    [2.25, { ...DUG, lean: 4, bow: 20, shake: 0.4 }, 'out'],
    [3, {}],
  ],
};
/** His plates burst off, hang glowing for half a breath, and come home. */
export const overload = {
  seconds: 2.4,
  hits: [0.56, 1.28],
  rows: [
    [0, {}],
    [0.34, { ...HUGGED, y: -0.12, heart: -0.5, shake: 0.6 }],
    [0.48, { ...HUGGED, y: -0.14, bow: 37, heart: -0.9, shake: 1.6 }],
    [0.56, { ...FLUNG, y: 0.0, heart: 1.2, FR: [0, 0, 0.05, 0, 14], FL: [0, 0, 0.05, 0, 14] }, 'in'],
    [0.74, { ...FLUNG, y: -0.01, bow: -28, heart: 0.6, FR: [0, 0, 0.05, 0, 14], FL: [0, 0, 0.05, 0, 14] }, 'out'],
    [1.06, { ...FLUNG, y: -0.03, bow: -18, nod: 10, shake: 0.5, FR: [0, 0, 0.05, 0, 14], FL: [0, 0, 0.05, 0, 14] }],
    [
      1.28,
      { ...HUGGED, bow: 18, nod: -12, y: -0.1, heart: 1, shake: 1.8, FR: [0, 0, 0.05, 0, 14], FL: [0, 0, 0.05, 0, 14] },
      'in',
    ],
    [1.5, { ...HUGGED, bow: 14, nod: -14, y: -0.12, shake: 0.5 }, 'out'],
    [2.4, {}],
  ],
};
/** Three beats of the heart; the third fires. Then the recoil has him on one knee. */
const COVER = { at: [0.165, -0.08, -0.075], f: [0.1, 0.1, -1], p: [-1, 0, -0.1], curl: 0.25 };
const SEIZE = { at: [0.235, -0.09, -0.11], f: [-0.3, 0.1, -1], p: [-1, 0, 0.3], curl: 0.8 };
const TORN = { at: [0.165, -0.24, -0.05], f: [0.4, -0.5, -0.8], p: [-1, 0, -0.4], curl: 0.5 };
const TEAR = { at: [0.215, -0.22, -0.11], f: [-0.3, -0.1, -1], p: [-1, 0, 0.3], curl: 1 };
const DRAWN = { at: [-0.05, -0.2, 0.19], f: [0.2, -0.9, 0.4], p: [0.8, 0, -0.6], curl: -0.3, elbow: -0.1 };
export const beats = {
  seconds: 5.3,
  hits: [0.66, 1.3, 2.02, 2.62],
  rows: [
    [0, {}],
    [0.28, { y: 0.02, bow: -10, FR: [0.05, 0.09, 0.07, 0, 14], WR: { lift: 20, fore: -20, fan: 0.8 } }],
    [0.42, { ...GUN, heart: -0.4 }, 'in'],
    [0.6, { ...GUN, bow: 8, heart: -0.8 }],
    [0.66, { ...GUN, bow: -7, heart: 1.5 }, 'in'],
    // the steel hand covers the heart to hold it in; the claw takes that hand by the wrist
    [0.9, { ...GUN, bow: 8, heart: 0, R: COVER }, 'io'],
    [1.08, { ...GUN, bow: 8, twist: 5, R: COVER, L: { ...SEIZE, curl: -0.6 } }],
    [1.22, { ...GUN, bow: 11, heart: -0.8, shakeL: 1, shake: 0.3, R: COVER, L: SEIZE }],
    // and tears it down off the light
    [1.3, { ...GUN, twist: -9, roll: -5, bow: 0, heart: 1.7, shakeL: 1.4, R: TORN, L: TEAR }, 'in'],
    [1.52, { ...GUN, twist: -4, roll: -2, bow: 8, shakeL: 1.2, shake: 0.4, R: TORN, L: TEAR }],
    // everything stands still, the breast laid open, but the ribs that close on the heart
    [1.72, { ...GUN, y: -0.125, lean: 10, bow: 12, heart: -1.4, R: DRAWN, L: DRAWN }, 'out'],
    [1.98, { ...GUN, y: -0.135, lean: 11, bow: 15, heart: -2.2, R: DRAWN, L: DRAWN }, 'line'],
    [2.02, { ...GUN, y: -0.11, lean: 0, bow: -10, heart: 2.6, R: FLUNG.R, L: FLUNG.L }, 'in'],
    [
      2.14,
      {
        ...GUN,
        y: -0.14,
        x: -0.08,
        lean: -16,
        bow: -18,
        nod: 26,
        heart: 1,
        R: FLUNG.R,
        L: FLUNG.L,
        WR: { lift: 14, fore: -26, fan: 1 },
        WL: { lift: 14, fore: -26, fan: 0.8 },
        FR: [0.09, 0, 0.07, -8, 14],
        FL: [-0.05, 0, 0.06, 0, 22],
      },
      'out',
    ],
    [
      2.5,
      {
        ...GUN,
        y: -0.16,
        x: -0.06,
        lean: 4,
        bow: 16,
        nod: -6,
        WR: { lift: 20, fore: -30, fan: 1.1 },
        WL: { lift: 10, fore: -30, fan: 0.6 },
        R: { at: [0.08, -0.2, 0.14], f: [0.4, -1, 0], p: [-0.6, 0, -1], curl: 0.6 },
      },
    ],
    ...[
      [2.74, 0.215, 40, 'in'],
      [2.95, 0.225, 45, 'out'],
      [3.6, 0.215, 36, 'io'],
    ].map(([t, low, bow, how], i) => [
      t,
      {
        ...KNEEL,
        y: -low,
        bow,
        lean: 14,
        nod: [-20, -8, -40][i],
        heart: [0, 0.6, 0.2][i],
        shake: [0.8, 0.3, 0.2][i],
        R: { at: [0.18, -0.2, 0.02], f: [0.2, -1, 0], p: [-1, 0, -0.2], curl: 1, plant: 1, up: 0.13 },
        L: { at: [0.1, -0.2, 0.0], f: [0.5, -0.6, -0.4], p: [-0.5, -0.4, -0.6], curl: 0.3 },
        WR: { lift: [-10, -20, -4][i], fore: -16, fan: [1.2, 1, 0.5][i] },
        WL: { lift: [-14, -26, -8][i], fore: -14, fan: [0.3, 0.1, 0.2][i] },
      },
      how,
    ]),
    [
      4.3,
      {
        y: -0.12,
        lean: 14,
        bow: 26,
        nod: -30,
        FR: [0.13, 0, 0.03, 0, 8],
        FL: [-0.06, 0, 0.02, 20, 6],
        R: { at: [0.17, -0.24, 0.0], f: [0.4, -1, 0], p: [-1, 0, -0.2], curl: 0.2 },
      },
    ],
    [5.3, {}],
  ],
};
