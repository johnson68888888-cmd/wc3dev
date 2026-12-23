// What the widow's warlock does; rows as in widow-keys.mjs, poses as in retinue-rig.mjs.
import { steps } from './coffin-keys.mjs';

const hands = (left, point, palm) => ({ left, point, palm });
const HANGS = hands([0.05, 0.02, 0.2], [0.3, -1, 0.1], [0, 0, -1]);
const both = (own) => ({ right: own, ...own });
const CUPPED = both(hands([0.15, 0.17, 0.07], [0.8, 0.4, -0.5], [0, 0.6, -1]));
const rested = both(HANGS);
export const warlock = {
  Idle: {
    seconds: 3.927,
    loop: true,
    rows: [
      [0, rested],
      [2, { ...both(hands([0.08, 0.05, 0.18], [0.5, -1, 0], [0, 0, -1])), nod: -6 }],
    ],
  },
  Walk: {
    seconds: 1.1,
    loop: true,
    stride: 0.52,
    rows: [
      [0, { ...rested, lean: 6, y: -0.02, feet: [0.13, 0, -8, -0.12, 0, 20], tail: 20 }],
      [0.28, { ...rested, lean: 6, y: -0.008, feet: [0, 0, 0, 0, 0.04, 14], tail: 22 }, 'line'],
      [0.55, { ...rested, lean: 6, y: -0.02, feet: [-0.12, 0, 20, 0.13, 0, -8], tail: 20 }, 'line'],
      [0.82, { ...rested, lean: 6, y: -0.008, feet: [0, 0.04, 14, 0, 0, 0], tail: 22 }, 'line'],
    ],
  },
  /** Between his palms he gathers a drop and throws it. */
  Strike: {
    seconds: 1,
    hits: [0.45],
    rows: [
      [0, rested],
      [0.28, { ...CUPPED, bow: -6, nod: 6, twist: -10 }],
      [
        0.45,
        {
          ...both(hands([0.3, 0.17, 0.08], [1, 0.5, 0], [1, 0, 0])),
          bow: 14,
          lean: 6,
          nod: -10,
          tail: 24,
          feet: [0.12, 0, 0, -0.12, 0, 20],
          y: -0.03,
        },
        'in',
      ],
      [
        0.62,
        {
          ...both(hands([0.3, 0.16, 0.09], [1, 0.4, 0], [1, 0, 0])),
          bow: 15,
          lean: 6,
          nod: -10,
          feet: [0.12, 0, 0, -0.12, 0, 20],
          y: -0.03,
        },
        'out',
      ],
      [1, rested],
    ],
  },
  /** He rises on his own blood, pulls a star of it together over his head and throws it down. */
  Feat: {
    seconds: 1.75,
    hits: [1],
    rows: [
      [0, rested],
      [0.25, { ...both(hands([0.14, 0.0, 0.16], [0.8, -0.5, 0.3], [0, 1, 0])), bow: 14, nod: -14, y: -0.03, tail: 10 }],
      [
        0.55,
        {
          ...both(hands([0.06, 0.4, 0.19], [0, 1, 0.3], [0.3, 0.4, -1])),
          bow: -14,
          nod: 20,
          y: 0.06,
          feet: [0.02, 0.05, 24, -0.05, 0.07, 34],
          tail: 24,
          lap: -8,
        },
        'out',
      ],
      [
        0.86,
        {
          ...both(hands([-0.02, 0.43, 0.13], [-0.2, 1, 0], [0.3, 0.4, -1])),
          bow: -20,
          nod: 24,
          y: 0.08,
          feet: [0, 0.07, 30, -0.09, 0.09, 40],
          tail: 30,
          lap: -10,
        },
        'line',
      ],
      [
        1,
        {
          ...both(hands([0.31, 0.1, 0.1], [1, -0.4, 0], [0, -1, 0])),
          bow: 26,
          lean: 10,
          nod: -14,
          y: -0.05,
          feet: [0.14, 0, 0, -0.16, 0, 26],
          tail: 44,
        },
        'in',
      ],
      [
        1.25,
        {
          ...both(hands([0.3, 0.05, 0.11], [1, -0.6, 0], [0, -1, 0])),
          bow: 28,
          lean: 10,
          nod: -14,
          y: -0.06,
          feet: [0.14, 0, 0, -0.16, 0, 26],
          tail: 14,
        },
        'out',
      ],
      [1.75, rested],
    ],
  },
  Emerge: { seconds: 1.25, rows: steps(CUPPED, rested) },
  Death: {
    seconds: 1.7,
    rows: [
      [0, rested],
      [0.18, { ...both(hands([0.02, 0.2, 0.28], [0, 0.4, 1], [1, 0, 0])), bow: -20, nod: 24, x: -0.05 }, 'out'],
      [0.8, { ...CUPPED, y: -0.24, bow: 30, nod: -34, feet: [-0.02, 0.03, 60, -0.12, 0.03, 60], lap: -24 }, 'in'],
      [1.7, { ...CUPPED, y: -0.25, bow: 40, nod: -40, feet: [-0.02, 0.03, 60, -0.12, 0.03, 60], lap: -26, sway: 0 }],
    ],
  },
};
