// How the widow kills with her bare hands once she is awake; as in widow-wing-keys.mjs.
import { both, lefts, rights, SPREAD, WRAPPED } from './widow-hands.mjs';

const OPEN = -0.4;
/** Left claw, right claw, and both at once torn apart crosswise. */
export const rip = {
  seconds: 1.45,
  hits: [0.34, 0.52, 0.86],
  rows: [
    [0, {}],
    [
      0.2,
      {
        ...lefts([-0.04, 0.27, 0.2], [0, 1, 0.5], [1, 0, 0], OPEN),
        ...rights([0.08, 0.06, 0.18], [0.6, -0.6, 0.3], [0, 0, -1], 0.3),
        twist: 36,
        bow: -4,
        lift: 30,
        fore: -28,
        y: 0.13,
      },
    ],
    [
      0.34,
      {
        ...lefts([0.17, 0.09, -0.03], [0.8, -0.6, -0.5], [-0.4, -0.2, -1], OPEN),
        ...rights([-0.06, 0.2, 0.2], [0, 0.6, 0.8], [1, 0, 0], OPEN),
        twist: -34,
        bow: 14,
        lean: 14,
        lift: -14,
        fore: 10,
        y: 0.05,
      },
      'in',
    ],
    [
      0.41,
      {
        ...lefts([0.12, 0.05, 0.0], [0.6, -0.8, -0.4], [-0.4, 0, -1], OPEN),
        ...rights([-0.05, 0.27, 0.2], [0, 1, 0.5], [1, 0, 0], OPEN),
        twist: -40,
        bow: 12,
        lean: 14,
        y: 0.06,
      },
      'out',
    ],
    [
      0.52,
      {
        ...rights([0.17, 0.09, -0.03], [0.8, -0.6, -0.5], [-0.4, -0.2, -1], OPEN),
        ...lefts([-0.02, 0.14, 0.21], [0.2, 0.2, 1], [1, 0, 0], OPEN),
        twist: 36,
        bow: 16,
        lean: 15,
        lift: -18,
        fore: 14,
        y: 0.04,
      },
      'in',
    ],
    [
      0.74,
      {
        ...both([-0.01, 0.33, 0.13], [-0.2, 1, 0.2], [1, 0, 0], OPEN),
        bow: -20,
        nod: 10,
        y: 0.19,
        ...SPREAD,
        lift: 44,
      },
      'out',
    ],
    [
      0.86,
      {
        ...both([0.17, 0.02, 0.05], [0.7, -0.8, -0.5], [-0.3, 0, -1], OPEN),
        bow: 30,
        lean: 20,
        nod: -22,
        y: 0.0,
        lift: -34,
        fore: 20,
        drift: [18, 0],
      },
      'in',
    ],
    [
      1.06,
      {
        ...both([0.05, 0.0, 0.2], [0.2, -0.8, 0.8], [0, 0, -1], OPEN),
        bow: 31,
        lean: 20,
        nod: -26,
        y: -0.01,
        lift: -24,
        fore: 10,
      },
      'out',
    ],
    [1.45, {}],
  ],
};
/** What runs together over her palm is as long as a tower is high; she throws it with her whole back. */
export const lance = {
  seconds: 1.95,
  hits: [0.96],
  rows: [
    [0, {}],
    [
      0.22,
      {
        ...rights([0.08, 0.0, 0.16], [0.7, -0.5, 0.3], [0, 1, 0], OPEN),
        ...lefts([0.1, 0.02, 0.15], [0.7, -0.5, 0.3], [0, -1, 0]),
        bow: 18,
        lean: 14,
        y: 0.03,
        lift: -14,
      },
    ],
    [
      0.5,
      {
        ...rights([-0.02, 0.39, 0.11], [-0.3, 1, 0], [0.2, 1, 0], -0.2),
        ...lefts([0.17, 0.2, 0.1], [1, 0.1, 0], [0, -1, 0], OPEN),
        twist: -20,
        bow: -12,
        nod: 6,
        y: 0.2,
        ...SPREAD,
      },
      'out',
    ],
    [
      0.82,
      {
        ...rights([-0.09, 0.36, 0.14], [-0.6, 1, 0.1], [0.4, 1, 0], 0.4),
        ...lefts([0.18, 0.2, 0.08], [1, 0.05, 0], [0, -1, 0], OPEN),
        twist: -38,
        bow: -24,
        nod: 14,
        y: 0.24,
        lift: 46,
        fore: -38,
        shake: 0.3,
      },
    ],
    [
      0.96,
      {
        ...rights([0.18, 0.2, 0.02], [1, 0, -0.1], [0, -1, 0], OPEN),
        ...lefts([-0.06, 0.06, 0.18], [-0.4, -0.6, 0.6], [0, 0, -1]),
        twist: 38,
        bow: 26,
        lean: 18,
        nod: -18,
        y: 0.06,
        lift: -30,
        fore: 14,
        drift: [26, 0],
      },
      'in',
    ],
    [
      1.3,
      {
        ...rights([0.14, 0.05, 0.0], [0.7, -0.7, -0.3], [0, -0.3, -1], -0.2),
        ...lefts([-0.07, 0.07, 0.18], [-0.4, -0.6, 0.6], [0, 0, -1]),
        twist: 42,
        bow: 28,
        lean: 18,
        nod: -22,
        y: 0.05,
        lift: -14,
      },
      'out',
    ],
    [1.95, {}],
  ],
};
/** Wrapped in her wings she falls apart, and opens them again where the swarm has gone. */
export const swarm = {
  seconds: 1.95,
  hits: [0.32, 1.38],
  rows: [
    [0, {}],
    [
      0.16,
      { ...both([0.0, 0.16, 0.24], [0, 0.3, 1], [1, 0, 0], OPEN), bow: -16, nod: 10, y: 0.18, lift: 42, fore: -34 },
    ],
    [
      0.32,
      { ...both([0.08, 0.16, -0.03], [0.2, 0.8, -0.6], [-1, 0, 0]), ...WRAPPED, bow: 26, nod: -28, y: 0.1, lean: 12 },
      'in',
    ],
    [1.3, { ...both([0.08, 0.16, -0.03], [0.2, 0.8, -0.6], [-1, 0, 0]), ...WRAPPED, bow: 26, nod: -28, y: 0.12 }],
    [
      1.38,
      {
        ...both([0.0, 0.18, 0.24], [0, 0.3, 1], [1, 0, 0], OPEN),
        bow: -20,
        nod: 18,
        y: 0.17,
        lift: 42,
        fore: -38,
        curl: -24,
      },
      'in',
    ],
    [
      1.6,
      { ...both([0.0, 0.17, 0.24], [0, 0.2, 1], [1, 0, 0], OPEN), bow: -17, nod: 14, y: 0.16, lift: 34, fore: -32 },
      'out',
    ],
    [1.95, {}],
  ],
};
/** Ten threads from ten fingers: up, together, and the hands close. */
export const puppets = {
  seconds: 2.55,
  hits: [0.36, 1.78],
  rows: [
    [0, {}],
    [0.2, { ...both([0.02, 0.2, 0.1], [0.4, 0.9, 0], [1, 0, 0], 0.4), bow: -8, nod: -2, lift: 20, fore: -14 }],
    [
      0.36,
      { ...both([0.2, 0.17, 0.1], [1, -0.1, 0.15], [0, -1, 0], OPEN), bow: 14, lean: 12, nod: -14, lift: -10, y: 0.06 },
      'in',
    ],
    [
      0.78,
      {
        ...both([0.11, 0.33, 0.14], [0.7, 0.3, 0.2], [0.3, -1, 0], -0.2),
        bow: -10,
        nod: 2,
        y: 0.2,
        ...SPREAD,
        shake: 0.2,
      },
      'out',
    ],
    [
      1.2,
      {
        ...rights([0.13, 0.3, 0.2], [0.7, 0.2, 0.5], [0.3, -1, 0], 0.1),
        ...lefts([0.12, 0.36, 0.12], [0.7, 0.4, 0], [0.3, -1, 0], 0.1),
        bow: -12,
        roll: 6,
        nod: 4,
        y: 0.22,
        lift: 36,
        fore: -28,
        shake: 0.3,
      },
    ],
    [
      1.62,
      {
        ...both([0.05, 0.35, 0.19], [0.4, 0.8, 0.3], [0.5, -0.8, 0], 0.2),
        bow: -20,
        nod: 12,
        y: 0.25,
        lift: 44,
        fore: -36,
        shake: 0.5,
      },
    ],
    [
      1.78,
      {
        ...both([0.14, 0.14, 0.02], [0.6, 0.4, -0.6], [-0.4, 0, -1], 1),
        bow: 20,
        lean: 12,
        nod: -16,
        y: 0.08,
        lift: -26,
        fore: 16,
      },
      'in',
    ],
    [
      2.08,
      { ...both([0.03, 0.16, 0.22], [0.1, 0.4, 1], [0, 1, 0], -0.2), bow: -20, nod: 28, y: 0.14, lift: 30, fore: -30 },
      'out',
    ],
    [2.55, {}],
  ],
};
