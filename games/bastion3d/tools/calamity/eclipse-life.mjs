// Everything the fallen emperor does besides striking, up to his death; as in eclipse-keys.mjs.
import { birth } from './eclipse-birth.mjs';
import { BLOWS } from './eclipse-keys.mjs';
import { KNELT, SHROUD, WIDE } from './eclipse-poses.mjs';

const hurt = {
  seconds: 0.55,
  rows: [
    [0, {}],
    [0.08, { bow: -14, twist: -16, nod: -12, x: -0.05, fore: [16, 12], lift: [8, 4] }, 'out'],
    [0.55, {}],
  ],
};
const stagger = {
  seconds: 2,
  rows: [
    [0, {}],
    [
      0.12,
      { bow: -24, lean: -10, nod: 18, x: -0.14, y: 0.02, az: 60, el: -20, fore: [36, 30], lift: [22, -6], roll: -8 },
      'out',
    ],
    [
      0.5,
      {
        bow: 26,
        lean: 14,
        nod: -26,
        x: -0.2,
        y: -0.12,
        az: 24,
        el: -66,
        legs: [40, 80, 4, 0, 10, 70, 4, 0],
        lift: [-30, -20],
      },
    ],
    [
      1.2,
      {
        bow: 22,
        lean: 12,
        nod: -20,
        x: -0.2,
        y: -0.1,
        az: 24,
        el: -66,
        legs: [36, 74, 4, 0, 8, 64, 4, 0],
        lift: [-26, -16],
      },
    ],
    [2, {}],
  ],
};
/** He loses his lift, holds himself up on the sword, and it does not hold. */
const PROPPED = { hold: 1, grip: [0.27, 0.2, 0.03], el: -80, az: 0, legs: KNELT };
const death = {
  seconds: 4.4,
  rows: [
    [0, {}],
    [0.35, { bow: -20, nod: 24, y: 0.04, lift: [30, 0], fore: [10, 8], az: 50, el: -30, shake: 0.6 }, 'out'],
    [0.95, { ...PROPPED, y: -0.27, bow: 30, lean: 14, nod: -34, lift: [-10, -6], fore: [-14, -10] }, 'in'],
    [1.2, { ...PROPPED, y: -0.265, bow: 24, lean: 12, nod: -28, lift: [-24, -14], fore: [-20, -14] }, 'out'],
    [2.3, { ...PROPPED, y: -0.27, bow: 28, lean: 14, nod: -8, lift: [-34, -18], fold: [0.3, 0.2], shake: 0.4 }],
    [2.75, { ...PROPPED, y: -0.28, bow: 32, lean: 18, nod: -30, lift: [-38, -20], fold: [0.4, 0.3] }],
    [
      3.35,
      {
        x: 0.12,
        y: -0.4,
        pitch: 76,
        bow: 6,
        nod: 26,
        az: 24,
        el: 80,
        cut: 90,
        grip: [0.02, 0.16, 0.24],
        left: [-0.02, 0.24, 0.2],
        point: [0, 1, 0.1],
        legs: [8, 24, 4, 20, -4, 14, 4, 20],
        lift: [-10, -12],
        fore: [10, 6],
        fold: [0.5, 0.4],
        sway: 0,
      },
      'in',
    ],
    [
      3.7,
      {
        x: 0.13,
        y: -0.445,
        pitch: 84,
        bow: 2,
        nod: 14,
        az: 26,
        el: 83,
        cut: 90,
        grip: [0.02, 0.16, 0.24],
        left: [-0.02, 0.24, 0.2],
        point: [0, 1, 0.1],
        legs: [2, 12, 4, 20, -2, 8, 4, 20],
        lift: [-14, -14],
        fore: [18, 12],
        fold: [0.6, 0.5],
        sway: 0,
      },
      'out',
    ],
  ],
};
/** The first form closes its wings; the second opens its own. */
const shroud = {
  seconds: 1.5,
  rows: [
    [0, {}],
    [
      0.35,
      { bow: -18, nod: 20, y: 0.05, ...WIDE, shake: 0.8, left: [0.1, 0.1, 0.3], point: [0.4, -0.6, 1], fist: -0.8 },
      'out',
    ],
    [
      1.05,
      { bow: 20, nod: -30, y: 0.16, ...SHROUD, legs: [30, 60, 0, 10, 24, 56, 0, 10], left: [0.16, 0.12, 0.02] },
      'io',
    ],
    [
      1.5,
      {
        bow: 26,
        nod: -36,
        y: 0.2,
        ...SHROUD,
        legs: [38, 74, 0, 10, 32, 70, 0, 10],
        left: [0.16, 0.12, 0.02],
        shake: 1,
      },
    ],
  ],
};
const arise = {
  seconds: 1.7,
  rows: [
    [
      0,
      {
        bow: 26,
        nod: -36,
        y: 0.2,
        ...SHROUD,
        legs: [38, 74, 0, 10, 32, 70, 0, 10],
        left: [0.16, 0.12, 0.02],
        shake: 1,
      },
    ],
    [
      0.28,
      {
        bow: -28,
        nod: 26,
        y: 0.26,
        lift: [30, -16],
        fore: [-34, -26],
        curl: [-20, -16],
        left: [0.02, 0.12, 0.34],
        point: [0.1, -0.2, 1],
        fist: -1,
        az: 70,
        el: -10,
      },
      'in',
    ],
    [
      0.95,
      {
        bow: -22,
        nod: 22,
        y: 0.24,
        lift: [22, -10],
        fore: [-28, -20],
        left: [0.02, 0.12, 0.34],
        point: [0.1, -0.2, 1],
        fist: -1,
        az: 72,
        el: -8,
        shake: 0.7,
      },
      'out',
    ],
    [1.7, {}],
  ],
};
const idle = {
  seconds: 3.927,
  loop: true,
  rows: [
    [0, {}],
    [1.3, { look: 10, nod: -4, az: 24, el: -53, left: [0.12, 0.04, 0.2], fist: -0.2 }],
    [2.7, { look: -8, nod: -2, az: 16, el: -50, left: [0.1, 0.03, 0.2], fist: 0.4 }],
  ],
};
const ON_GUARD = { hold: 1, grip: [0.2, -0.02, 0.1], az: -4, el: 26, cut: 0, bow: 12, lean: 8, nod: -14, ...WIDE };
const alert = {
  seconds: 3.927,
  loop: true,
  rows: [
    [0, ON_GUARD],
    [2, { ...ON_GUARD, az: -10, el: 30, bow: 15, look: 6, twist: -6 }],
  ],
};
const ONWARD = { pitch: 16, bow: 6, nod: -18, az: 118, el: -26, cut: 60, grip: [-0.02, -0.02, 0.24], fist: 0.6 };
const TRAIL = [-14, 30, 2, 22, -26, 44, 2, 22];
/** One great beat of the wings to a stride: they gather slowly and drive him on. */
const walk = {
  seconds: 1.5,
  loop: true,
  stride: 0.62,
  rows: [
    [0, { ...ONWARD, legs: TRAIL, y: 0.02, lift: [24, 8], fore: [12, 8] }],
    [0.42, { ...ONWARD, legs: TRAIL, pitch: 20, y: 0.075, lift: [-24, -20], fore: [-14, -12], fold: [0, 0] }, 'line'],
    [
      0.8,
      { ...ONWARD, legs: TRAIL, pitch: 17, y: 0.07, lift: [-16, -12], fore: [-24, -18], fold: [0.35, 0.25] },
      'out',
    ],
  ],
};
export const KEYS = {
  ...BLOWS,
  Idle: idle,
  Alert: alert,
  Walk: walk,
  Hurt: hurt,
  Stagger: stagger,
  Death: death,
  Shroud: shroud,
  Arise: arise,
  Birth: birth,
};
