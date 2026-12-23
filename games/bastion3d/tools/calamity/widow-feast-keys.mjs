// The widow's last supper once she is awake, and how she comes out of the bud; as in widow-wing-keys.mjs.
import { both, lefts, rights, SPREAD, WRAPPED } from './widow-hands.mjs';

const SNAPS = { ...lefts([0.13, 0.28, 0.08], [0.25, 1, 0], [1, 0, 0.2], 0.35) };
const CURLED = { ...both([0.1, 0.17, 0.0], [0.1, 0.9, -0.4], [-1, 0, 0], 0.3), flare: -16, drift: [0, 0] };
/** Both arms open the rose, her fingers close it; she goes up, and comes out of its heart. */
export const banquet = {
  seconds: 4.3,
  hits: [0.45, 2.05],
  rows: [
    [0, {}],
    [0.2, { ...both([0.12, -0.02, 0.1], [0.8, -0.6, 0], [0, 1, 0], 0.2), bow: 22, lean: 14, nod: -20, y: 0.02 }],
    [0.45, { ...both([0.12, 0.08, 0.16], [0.9, 0.1, 0.2], [0, 1, 0], -0.4), bow: 6, nod: -12, y: 0.12 }, 'in'],
    [
      1.2,
      { ...both([0.06, 0.28, 0.23], [0.3, 0.7, 0.7], [0.3, 1, 0], -0.4), bow: -16, nod: 12, y: 0.24, ...SPREAD },
      'out',
    ],
    [1.75, { ...SNAPS, ...rights([0.0, 0.1, 0.22], [0.3, -0.4, 1], [0, -1, 0]), nod: 8, bow: -6, lift: 28, y: 0.22 }],
    [1.96, { ...SNAPS, left: [0.13, 0.3, 0.08], nod: 8, bow: -7, lift: 30, fore: -22, y: 0.23 }],
    [2.05, { ...SNAPS, left: [0.145, 0.265, 0.075], fist: 1, nod: -12, bow: 5, lift: 16, y: 0.2 }, 'in'],
    [2.3, { ...SNAPS, fist: 1, y: 0.04, lift: 44, fore: 0, lean: 18, bow: 12 }],
    [2.52, { y: 2, lift: -40, bow: -8, nod: 20, flare: -16, drift: [0, 0] }, 'in'],
    [3.12, { y: 0.2, ...WRAPPED, ...CURLED, bow: 24, nod: -28 }, 'line'],
    [
      3.24,
      {
        ...both([0.0, 0.2, 0.25], [0, 0.4, 1], [1, 0, 0], -0.4),
        y: 0.46,
        lift: 44,
        fore: -36,
        curl: -24,
        bow: -22,
        nod: 26,
        flare: 6,
        drift: [0, 0],
      },
      'in',
    ],
    [
      3.62,
      {
        ...both([0.0, 0.19, 0.25], [0, 0.3, 1], [1, 0, 0], -0.4),
        y: 0.48,
        lift: 30,
        fore: -30,
        curl: -20,
        bow: -18,
        nod: 22,
      },
      'out',
    ],
    [4.3, {}],
  ],
};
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
