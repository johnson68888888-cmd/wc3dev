// What the widow does once she is awake: off the ground, leaning after what she hunts; as in widow-keys.mjs. A pose
// leaves out what is as in AIR.
import { banquet, DRAWN, drink, SPREAD, unfurl, WRAPPED } from './widow-feast-keys.mjs';

export const AIR = {
  y: 0.1,
  lean: 9,
  bow: 6,
  nod: -11,
  grip: [0.09, 0.03, 0.2],
  az: 30,
  el: -28,
  left: [0.07, 0.05, 0.2],
  point: [0.5, -0.8, 0.4],
  fist: 0.2,
  drift: [-13, 0],
  flare: -9,
  lift: 8,
  fore: -6,
};
const STAB = { az: 0, cut: 90, lift: -16, fore: 14, bow: 15, nod: -14 };
const idle = {
  seconds: 3.927,
  loop: true,
  rows: [
    [0, {}],
    [1, { y: 0.115, lift: -4, fore: 2, look: 8, tilt: 5 }],
    [2, { y: 0.095, lift: 14, look: -4 }],
    [3, { y: 0.115, lift: -2, look: -8, tilt: -4 }],
  ],
};
const alert = {
  seconds: 3.927,
  loop: true,
  rows: [
    [
      0,
      {
        ...SPREAD,
        lean: 22,
        bow: 14,
        nod: -30,
        y: 0.06,
        grip: [0.0, 0.04, 0.23],
        az: 60,
        el: -20,
        left: [0.17, 0.08, 0.14],
        point: [1, -0.2, 0.2],
        fist: 0.6,
      },
    ],
    [
      2,
      {
        ...SPREAD,
        lift: 38,
        lean: 24,
        bow: 17,
        nod: -34,
        y: 0.075,
        grip: [0.0, 0.05, 0.235],
        az: 64,
        el: -18,
        left: [0.17, 0.1, 0.14],
        point: [1, -0.2, 0.2],
        fist: 0.8,
        look: 7,
      },
    ],
  ],
};
const ONWARD = {
  pitch: 30,
  bow: 4,
  nod: -26,
  trail: 0.7,
  drift: [-16, 0],
  flare: -14,
  grip: [0.0, 0.0, 0.21],
  az: 140,
  el: -20,
};
const walk = {
  seconds: 1.25,
  loop: true,
  stride: 0.52,
  rows: [
    [0, { ...ONWARD, y: 0.1, lift: 38, fore: 6 }],
    [0.42, { ...ONWARD, y: 0.16, lift: -30, fore: -8, curl: 14 }, 'line'],
    [0.75, { ...ONWARD, y: 0.15, lift: -14, fore: -16, fold: 0.35 }, 'out'],
  ],
};
const hurt = {
  seconds: 0.5,
  rows: [
    [0, {}],
    [0.07, { bow: -12, twist: -16, nod: 4, x: -0.04, lift: 26, fore: 14, drift: [16, 0] }, 'out'],
    [0.5, {}],
  ],
};
const stagger = {
  seconds: 1.9,
  rows: [
    [0, {}],
    [
      0.12,
      { bow: -24, lean: -8, nod: 20, x: -0.12, y: 0.16, lift: 40, fore: 30, drift: [26, 0], grip: [0.0, 0.1, 0.24] },
      'out',
    ],
    [
      0.55,
      { bow: 26, lean: 16, nod: -34, x: -0.17, y: 0.0, lift: -26, fore: 24, curl: 30, drift: [-4, 0], flare: 14 },
      'in',
    ],
    [1.2, { bow: 22, lean: 14, nod: -30, x: -0.17, y: 0.01, lift: -20, fore: 18, curl: 22, flare: 10 }],
    [1.9, {}],
  ],
};
const KNEELS = { bow: 26, lean: 10, nod: -38, flare: 24, drift: [0, 0], grip: [0.16, 0.0, 0.1], az: 10, el: -62 };
const death = {
  seconds: 4.2,
  rows: [
    [0, {}],
    [
      0.3,
      { bow: -26, nod: 28, y: 0.17, lift: 46, fore: -30, shake: 0.8, grip: [0.0, 0.14, 0.24], az: 90, el: 20 },
      'out',
    ],
    [0.95, { bow: -18, nod: 20, y: 0.1, lift: -10, fore: -10, shake: 1, grip: [0.02, 0.1, 0.24], az: 70, el: -10 }],
    [1.3, { ...KNEELS, y: -0.2, lift: 34, fore: -10 }, 'in'],
    [1.5, { ...KNEELS, y: -0.23, bow: 34, lift: -12, fore: 10, flare: 26 }, 'out'],
    [2.6, { ...KNEELS, ...WRAPPED, y: -0.24, bow: 36, flare: 26, shake: 0.4 }],
    [4.2, { ...KNEELS, ...WRAPPED, y: -0.26, bow: 42, flare: 26, sway: 0 }],
  ],
};
/** One beat of the wings carries her in; three stabs, and the blade is wiped before the first wound opens. */
const thrust = {
  seconds: 1.4,
  hits: [0.4, 0.53, 0.68, 0.98],
  rows: [
    [0, {}],
    [0.24, { ...DRAWN, grip: [-0.05, 0.12, 0.17], twist: -34, y: 0.07 }],
    [0.4, { ...STAB, grip: [0.27, 0.13, 0.05], el: -34, twist: 30, y: 0.05 }, 'in'],
    [0.46, { ...STAB, grip: [0.08, 0.13, 0.13], el: -22, twist: -6, y: 0.06, lift: 6 }, 'line'],
    [0.53, { ...STAB, grip: [0.27, 0.1, 0.06], el: -40, twist: 28, y: 0.05 }, 'in'],
    [0.59, { ...STAB, grip: [0.04, 0.14, 0.15], el: -16, twist: -18, y: 0.07, lift: 16 }, 'line'],
    [0.68, { ...STAB, grip: [0.29, 0.15, 0.04], el: -31, twist: 38, y: 0.05, lean: 16 }, 'in'],
    [0.82, { ...STAB, grip: [0.28, 0.15, 0.04], el: -32, twist: 38, y: 0.05, lean: 17 }, 'out'],
    [0.98, { grip: [0.02, 0.09, 0.25], az: 104, el: -18, twist: -20, bow: -4, nod: -4, lift: 26, fore: -20 }, 'in'],
    [1.4, {}],
  ],
};
/** Both wings go up and wide, clap together before her with their claws out, and tear apart again. */
const rend = {
  seconds: 1.7,
  hits: [0.6, 1.04],
  rows: [
    [0, {}],
    [
      0.36,
      {
        lift: 40,
        fore: -40,
        curl: -26,
        bow: -18,
        lean: 0,
        nod: 10,
        y: 0.17,
        grip: [0.0, 0.04, 0.24],
        az: 70,
        left: [0.0, 0.06, 0.26],
      },
    ],
    [
      0.45,
      {
        lift: 43,
        fore: -44,
        curl: -28,
        bow: -20,
        lean: -2,
        nod: 12,
        y: 0.18,
        grip: [0.0, 0.04, 0.24],
        az: 72,
        left: [0.0, 0.06, 0.26],
      },
      'out',
    ],
    [0.6, { ...WRAPPED, lift: -10, bow: 24, lean: 14, nod: -20, y: 0.03, drift: [20, 0] }, 'in'],
    [0.76, { ...WRAPPED, fore: 98, lift: -12, bow: 27, lean: 15, nod: -24, y: 0.02 }, 'out'],
    [0.92, { ...WRAPPED, fore: 102, curl: 92, lift: -10, bow: 30, lean: 16, nod: -26, y: 0.01, shake: 0.5 }],
    [1.04, { lift: 30, fore: -34, curl: -24, bow: -14, lean: 2, nod: 8, y: 0.14, drift: [-26, 0] }, 'in'],
    [1.22, { lift: 34, fore: -38, curl: -26, bow: -16, lean: 0, nod: 8, y: 0.15 }, 'out'],
    [1.7, {}],
  ],
};
/** Straight up, over, and along the ground through all of them. */
const DIVES = {
  trail: 1,
  drift: [0, 0],
  flare: -17,
  fold: 0.85,
  fore: -24,
  bow: 0,
  lean: 0,
  grip: [0.18, 0.14, 0.07],
  az: 0,
  el: 60,
  cut: 90,
  left: [-0.02, 0.0, 0.17],
  point: [-0.2, -1, 0.1],
};
const hunt = {
  seconds: 2.15,
  hits: [0.86, 1.68],
  rows: [
    [0, {}],
    [0.24, { y: -0.03, lean: 22, bow: 16, nod: -8, lift: 46, fore: 4, flare: 12 }],
    [0.48, { y: 0.95, lift: -44, fore: -10, bow: -10, lean: 0, nod: 24, flare: -16, drift: [0, 0] }, 'in'],
    [0.62, { ...DIVES, y: 1.12, pitch: 60, nod: -20, lift: 10, fold: 0.5 }, 'out'],
    [0.86, { ...DIVES, y: -0.27, pitch: 88, nod: 30 }, 'in'],
    [1.24, { ...DIVES, y: -0.29, pitch: 90, nod: 34 }, 'line'],
    [
      1.48,
      {
        y: 0.2,
        pitch: 4,
        bow: -16,
        nod: 10,
        lift: 42,
        fore: -20,
        drift: [-34, 0],
        grip: [0.02, 0.1, 0.25],
        az: 100,
        el: 10,
      },
      'out',
    ],
    [1.68, { y: 0.15, twist: 20, lift: -10, drift: [16, 0], grip: [0.02, 0.05, 0.24], az: 96, el: -20 }, 'io'],
    [2.15, {}],
  ],
};
export const CRIMSON = {
  Idle: idle,
  Alert: alert,
  Walk: walk,
  Hurt: hurt,
  Stagger: stagger,
  Death: death,
  Thrust: thrust,
  Rend: rend,
  Hunt: hunt,
  Drink: drink,
  Banquet: banquet,
  Unfurl: unfurl,
};
