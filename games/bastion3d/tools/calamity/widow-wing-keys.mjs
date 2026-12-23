// What the widow does once she is awake: off the ground, leaning after what she hunts; as in widow-keys.mjs. A pose
// leaves out what is as in AIR.
import { lance, puppets, rip, swarm } from './widow-claw-keys.mjs';
import { unfurl } from './widow-feast-keys.mjs';
import { both, lefts, rights, SPREAD, WRAPPED } from './widow-hands.mjs';
import { banquet } from './widow-waltz-keys.mjs';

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
/** Low, both claws out before her. */
const STALKS = { ...SPREAD, ...both([0.17, 0.09, 0.13], [1, -0.2, 0.2], [0, -1, -0.2], 0.4) };
const alert = {
  seconds: 3.927,
  loop: true,
  rows: [
    [0, { ...STALKS, lean: 22, bow: 14, nod: -30, y: 0.06 }],
    [2, { ...STALKS, lift: 38, lean: 24, bow: 17, nod: -34, y: 0.075, fist: 0.7, grasp: 0.1, look: 7 }],
  ],
};
/** Upright and at her ease, chest first; only the hem and the sleeves are left behind. */
const ONWARD = {
  pitch: 0,
  lean: 13,
  bow: -7,
  nod: -2,
  trail: 0.25,
  drift: [-30, 0],
  flare: -4,
  ...both([-0.02, 0.05, 0.2], [-0.35, -0.75, 0.55], [-0.3, 0, -1], 0.1),
};
/** Two slow strokes of the wings to a round: they push down and ahead and are drawn back half shut. */
const walk = {
  seconds: 1.9,
  loop: true,
  stride: 0.79,
  rows: [
    [0, { ...ONWARD, y: 0.045, lift: 30, fore: -46, curl: -12, roll: 2 }],
    [0.8, { ...ONWARD, y: 0.085, lift: -14, fore: -8, curl: 22, lean: 16, drift: [-36, 0], roll: -2 }],
    [1.3, { ...ONWARD, y: 0.07, lift: 2, fore: -38, curl: 12, fold: 0.22, roll: -1 }],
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
/** One hand to the wound. */
const HOLDS = {
  ...lefts([0.07, 0.13, 0.0], [0.1, 0.2, -1], [-1, 0, 0], 0.3),
  ...rights([0.08, 0.0, 0.17], [0.4, -0.8, 0.3], [0, 0, -1], 0.2),
};
const stagger = {
  seconds: 1.9,
  rows: [
    [0, {}],
    [
      0.12,
      {
        bow: -24,
        lean: -8,
        nod: 20,
        x: -0.12,
        y: 0.16,
        lift: 40,
        fore: 30,
        drift: [26, 0],
        ...both([-0.02, 0.16, 0.24], [0, 0.2, 1], [1, 0, 0]),
      },
      'out',
    ],
    [
      0.55,
      {
        bow: 26,
        lean: 16,
        nod: -34,
        x: -0.17,
        y: 0.0,
        lift: -26,
        fore: 24,
        curl: 30,
        drift: [-4, 0],
        flare: 14,
        ...HOLDS,
      },
      'in',
    ],
    [1.2, { bow: 22, lean: 14, nod: -30, x: -0.17, y: 0.01, lift: -20, fore: 18, curl: 22, flare: 10, ...HOLDS }],
    [1.9, {}],
  ],
};
const KNEELS = { bow: 26, lean: 10, nod: -38, flare: 24, drift: [0, 0], ...HOLDS };
const death = {
  seconds: 4.2,
  rows: [
    [0, {}],
    [
      0.3,
      {
        bow: -26,
        nod: 28,
        y: 0.17,
        lift: 46,
        fore: -30,
        shake: 0.8,
        ...both([-0.02, 0.18, 0.25], [0, 0.4, 1], [1, 0, 0], -0.4),
      },
      'out',
    ],
    [
      0.95,
      {
        bow: -18,
        nod: 20,
        y: 0.1,
        lift: -10,
        fore: -10,
        shake: 1,
        ...both([0.0, 0.14, 0.24], [0.1, 0.1, 1], [1, 0, 0]),
      },
    ],
    [1.3, { ...KNEELS, y: -0.2, lift: 34, fore: -10 }, 'in'],
    [1.5, { ...KNEELS, y: -0.23, bow: 34, lift: -12, fore: 10, flare: 26 }, 'out'],
    [2.6, { ...KNEELS, ...WRAPPED, y: -0.24, bow: 36, flare: 26, shake: 0.4 }],
    [4.2, { ...KNEELS, ...WRAPPED, y: -0.26, bow: 42, flare: 26, sway: 0 }],
  ],
};
export const CRIMSON = {
  Idle: idle,
  Alert: alert,
  Walk: walk,
  Hurt: hurt,
  Stagger: stagger,
  Death: death,
  Rip: rip,
  Lance: lance,
  Swarm: swarm,
  Puppets: puppets,
  Banquet: banquet,
  Unfurl: unfurl,
};
