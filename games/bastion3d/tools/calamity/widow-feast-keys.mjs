// How the widow comes out of the bud, awake; as in widow-wing-keys.mjs.
import { both, rights, WRAPPED } from './widow-hands.mjs';

const CURLED = { ...both([0.1, 0.17, 0.0], [0.1, 0.9, -0.4], [-1, 0, 0], 0.3), flare: -16, drift: [0, 0] };
/** Out of the bud, all of her at once; then one claw through the air that is left. */
export const unfurl = {
  seconds: 2.7,
  hits: [0.7],
  rows: [
    [0, { ...WRAPPED, ...CURLED, y: 0, bow: 20, nod: -28 }],
    [0.4, { ...WRAPPED, ...CURLED, fore: 100, curl: 94, y: 0, bow: 26, nod: -32, shake: 0.6 }],
    [0.56, { ...WRAPPED, ...CURLED, fore: 102, curl: 96, y: 0, bow: 30, nod: -34, shake: 1 }],
    [
      0.7,
      {
        ...both([-0.02, 0.17, 0.26], [0, 0.3, 1], [1, 0, 0], -0.4),
        lift: 42,
        fore: -40,
        curl: -30,
        y: 0.2,
        bow: -24,
        nod: 26,
        flare: 10,
        drift: [-10, 0],
      },
      'in',
    ],
    [
      1.3,
      {
        ...both([-0.02, 0.15, 0.26], [0, 0.2, 1], [1, 0, 0], -0.4),
        lift: 34,
        fore: -34,
        curl: -24,
        y: 0.25,
        bow: -18,
        nod: 16,
        flare: 0,
      },
    ],
    [
      1.62,
      {
        ...rights([-0.06, 0.28, 0.19], [0, 1, 0.5], [1, 0, 0], -0.4),
        lift: 28,
        fore: -24,
        y: 0.18,
        twist: -38,
        bow: -6,
      },
    ],
    [
      1.76,
      {
        ...rights([0.17, 0.06, -0.03], [0.8, -0.6, -0.5], [-0.4, 0, -1], -0.4),
        lift: -16,
        y: 0.08,
        twist: 36,
        bow: 18,
        lean: 14,
      },
      'in',
    ],
    [
      1.98,
      { ...rights([0.11, 0.0, 0.02], [0.5, -0.9, -0.3], [-0.3, 0, -1], -0.4), lift: -4, y: 0.08, twist: 40, bow: 16 },
      'out',
    ],
    [2.7, {}],
  ],
};
