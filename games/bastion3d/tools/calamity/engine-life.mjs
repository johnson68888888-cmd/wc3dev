// Everything the runaway god-body does besides striking: standing, going, being hurt, dying. As in engine-keys.mjs.
import { birth } from './engine-birth.mjs';
import { BLOWS } from './engine-keys.mjs';
import { FLUNG, KNEEL } from './engine-poses.mjs';

const { sin, cos, exp, PI, max, min } = Math;
const EASY = {
  twist: -5,
  R: { curl: 0.35 },
  L: { at: [0.075, -0.285, 0.1], f: [0.3, -1, 0.15], p: [-0.8, 0, -0.5], curl: 0.05 },
  FR: [0.03, 0, 0.01, 0, 8],
  FL: [-0.05, 0, 0.02, 0, 16],
  y: -0.045,
  bow: 7,
  lean: 4,
  nod: -8,
};
const idle = {
  seconds: 4,
  loop: true,
  rows: [
    [0, { ...EASY }],
    [0.9, { ...EASY, bow: 9, y: -0.05, L: { ...EASY.L, curl: 0.35 } }],
    // the claw jerks, the steel hand answers by closing
    [1.5, { ...EASY, bow: 6, L: { ...EASY.L, at: [0.11, -0.26, 0.11], curl: 0.75 }, shakeL: 0.7, tilt: 6 }, 'in'],
    [1.75, { ...EASY, bow: 9, L: { ...EASY.L, curl: 0.1 }, R: { curl: 1 }, tilt: -4, twist: 2 }, 'out'],
    [3, { ...EASY, bow: 8, R: { curl: 0.8 }, L: { ...EASY.L, curl: -0.2 } }],
  ],
};
const TAUT = {
  y: -0.09,
  lean: 10,
  bow: 14,
  nod: -22,
  FR: [0.1, 0, 0.03, 0, 10],
  FL: [-0.1, 0, 0.03, 12, 16],
  R: { at: [0.13, -0.17, 0.1], f: [0.8, 0.3, -0.4], p: [-0.2, 0, -1], curl: 1 },
  L: { at: [0.13, -0.17, 0.17], f: [0.7, -0.5, 0.2], p: [-0.3, -0.7, -0.4], curl: -0.6 },
  WR: { lift: 12, fore: -12, fan: 0.4, rail: 0 },
  WL: { lift: 14, fore: -12, fan: 0.4, rail: 0 },
};
const alert = {
  seconds: 2.2,
  loop: true,
  rows: [
    [0, { ...TAUT }],
    [0.6, { ...TAUT, y: -0.1, shakeL: 0.5, L: { ...TAUT.L, curl: 0.3 } }],
    [1.3, { ...TAUT, bow: 17, L: { ...TAUT.L, curl: -0.9 } }],
  ],
};
/**
 * Each foot covers `reach` while it stands; the steel one goes over quickly and locks, the bone one is dragged late.
 */
const GAIT = { seconds: 1.7, stands: 0.6, reach: 0.27 };
const STRIDE = GAIT.reach / GAIT.stands;
function step(u, steel) {
  const { stands, reach } = GAIT;
  if (u < stands) return [reach * (0.5 - u / stands), 0, 0.02, max(0, (u / stands - 0.72) * 90), 8];
  const v = (u - stands) / (1 - stands);
  const go = steel ? min(1, v * 1.25) ** 1.5 : v ** 2.2;
  const lift = steel ? 0.085 * sin(PI * min(1, v * 1.08)) ** 0.8 : 0.03 * sin(PI * v);
  const heel = steel ? 25 * (1 - v) ** 2 : 46 * (1 - v ** 3);
  return [reach * (go - 0.5), max(0, lift), steel ? 0.02 : 0.02 + 0.05 * sin(PI * v), max(0, heel), 8];
}
const beatAfter = (u, k) => exp(-(((u % 1) + 1) % 1) * k);
function walk(t) {
  const u = (t / GAIT.seconds) % 1;
  const v = (u + 0.5) % 1;
  // his weight falls on the steel foot at once and is let down on the other
  const drop = 0.03 * beatAfter(u, 9) + 0.02 * beatAfter(v, 6);
  const side = cos(2 * PI * (u - 0.2));
  const swing = sin(2 * PI * (u + 0.2));
  const late = sin(2 * PI * (u + 0.08));
  return {
    y: -0.062 - drop + 0.012 * cos(4 * PI * (u - 0.3)),
    z: 0.016 * side,
    lean: 9 + 3 * beatAfter(u, 7),
    bow: 11 + 4 * beatAfter(u, 7),
    nod: -20 - 4 * beatAfter(u, 7),
    roll: 5 * side,
    twist: -13 * swing,
    look: 4 * swing,
    FR: step(u, true),
    FL: step(v, false),
    R: { at: [0.05 - 0.1 * swing, -0.29, 0.1], f: [0.25, -1, 0.05], p: [-0.3, 0, -1], curl: 0.85 },
    L: {
      at: [0.07 + 0.13 * late, -0.275 + 0.02 * late, 0.12],
      f: [0.35 + 0.3 * late, -1, 0.15],
      p: [-0.8, 0, -0.5],
      curl: 0.1 - 0.3 * late,
    },
    WR: { lift: 4 - 6 * beatAfter(u, 6), fore: -8, fan: 0.12 + 0.12 * beatAfter(u, 6), rail: 0 },
    WL: { lift: 6 - 9 * beatAfter(v, 5), fore: -12, fan: 0.2 * beatAfter(v, 5), rail: 0 },
    heart: 0.6 * beatAfter(u, 8),
  };
}
const hurt = {
  seconds: 0.55,
  rows: [
    [0, {}],
    [
      0.08,
      { bow: -12, twist: -18, nod: 12, x: -0.05, y: -0.05, FL: [-0.06, 0, 0.02, 0, 10], L: { curl: -0.8 } },
      'out',
    ],
    [0.55, {}],
  ],
};
const stagger = {
  seconds: 2,
  rows: [
    [0, {}],
    [0.12, { ...FLUNG, x: -0.1, roll: -8, y: -0.05, FL: [-0.14, 0, 0.03, 0, 14], heart: 1.4 }, 'out'],
    [
      0.55,
      {
        x: -0.12,
        y: -0.17,
        bow: 34,
        lean: 16,
        nod: -14,
        roll: -8,
        shake: 0.7,
        FL: [-0.16, 0, 0.03, 20, 14],
        // the steel hand holds the claw off the heart
        R: { at: [0.18, -0.12, -0.14], f: [0.3, 0.2, -1], p: [-0.8, -0.4, 0], curl: 0.7 },
        L: { at: [0.16, -0.12, -0.1], f: [-0.2, 0.2, -1], p: [-1, 0, 0], curl: 0.5 },
        WL: { lift: -20, fore: -6, fan: -0.2, rail: 0 },
      },
    ],
    [
      1.2,
      {
        x: -0.12,
        y: -0.16,
        bow: 28,
        lean: 14,
        nod: -20,
        shake: 0.5,
        FL: [-0.16, 0, 0.03, 20, 14],
        R: { at: [0.18, -0.12, -0.14], f: [0.3, 0.2, -1], p: [-0.8, -0.4, 0], curl: 0.8 },
        L: { at: [0.2, -0.14, -0.05], f: [-0.1, 0, -1], p: [-1, 0, 0], curl: 0 },
      },
    ],
    [2, {}],
  ],
};
const PRESSED = { at: [0.17, -0.1, -0.13], f: [-0.3, 0.1, -1], p: [-1, 0, 0], curl: 0.7 };
/** The claw will not let go of the heart, and it stops. */
const death = {
  seconds: 4.6,
  rows: [
    [0, {}],
    [0.2, { ...FLUNG, y: -0.03, heart: 2, shake: 1 }, 'out'],
    [0.7, { y: -0.09, bow: 18, lean: 8, nod: -30, L: PRESSED, shake: 1.2, shakeL: 1, heart: -0.6 }],
    [
      0.95,
      {
        y: -0.1,
        bow: 6,
        nod: 8,
        L: { ...PRESSED, curl: 1 },
        shakeL: 2,
        heart: 2,
        WR: { lift: 26, fore: 0, fan: 1, rail: 0 },
      },
      'in',
    ],
    [
      1.55,
      {
        ...KNEEL,
        y: -0.22,
        FR: [-0.16, 0, 0.03, 54, 6],
        bow: 20,
        lean: 4,
        nod: -30,
        L: { ...PRESSED, curl: 1 },
        heart: -0.6,
        WR: { lift: -22, fore: -8, fan: 0.2, rail: 0 },
        WL: { lift: -26, fore: -8, fan: -0.2, rail: 0 },
      },
      'in',
    ],
    [
      2.5,
      {
        ...KNEEL,
        y: -0.225,
        FR: [-0.16, 0, 0.03, 54, 6],
        bow: 4,
        lean: -4,
        nod: 26,
        L: { ...PRESSED, curl: 1 },
        heart: -1.4,
        shake: 0.3,
        WR: { lift: -26, fore: -8, fan: 0.4, rail: 0 },
        WL: { lift: -30, fore: -8, fan: -0.2, rail: 0 },
      },
    ],
    [
      2.95,
      {
        ...KNEEL,
        y: -0.23,
        FR: [-0.16, 0, 0.03, 54, 6],
        bow: 26,
        lean: 14,
        nod: -36,
        L: { at: [0.1, -0.27, 0.02], curl: 0.2 },
        heart: -2.4,
        WR: { lift: -34, fore: -4, fan: 0.1, rail: 0 },
        WL: { lift: -36, fore: -4, fan: -0.3, rail: 0 },
      },
      'in',
    ],
    [
      3.45,
      {
        hang: 0.6,
        x: 0.05,
        y: -0.29,
        pitch: 66,
        bow: 14,
        lean: 6,
        nod: 24,
        roll: 6,
        FR: [-0.34, 0.03, 0.03, 78, 6],
        FL: [-0.36, 0.03, 0.02, 78, 6],
        R: { at: [0.27, -0.02, 0.13], f: [1, 0, 0.3], p: [0, -1, 0], curl: 0.3, plant: 1, up: 0.05 },
        L: { at: [0.3, -0.02, 0.06], f: [1, 0, 0.1], p: [0, -1, 0], curl: 0.1, plant: 1, up: 0.05 },
        WR: { lift: 10, fore: -30, fan: 0.6, rail: 0 },
        WL: { lift: 14, fore: -30, fan: 0.6, rail: 0 },
        heart: -2.4,
      },
      'in',
    ],
    [
      3.7,
      {
        hang: 0.6,
        x: 0.05,
        y: -0.305,
        pitch: 70,
        bow: 12,
        lean: 6,
        nod: 22,
        roll: 7,
        sway: 0,
        FR: [-0.34, 0.03, 0.03, 78, 6],
        FL: [-0.36, 0.03, 0.02, 78, 6],
        R: { at: [0.27, -0.02, 0.13], f: [1, 0, 0.3], p: [0, -1, 0], curl: 0.5, plant: 1, up: 0.05 },
        L: { at: [0.3, -0.02, 0.06], f: [1, 0, 0.1], p: [0, -1, 0], curl: 0.4, plant: 1, up: 0.05 },
        WR: { lift: -8, fore: -20, fan: 0.1, rail: 0 },
        WL: { lift: -8, fore: -20, fan: 0, rail: 0 },
        heart: -2.4,
      },
      'out',
    ],
  ],
};
death.rows.push([4.6, death.rows.at(-1)[1]]);
export const CYCLES = { Walk: { seconds: GAIT.seconds, at: walk, stride: STRIDE } };
export const KEYS = { Idle: idle, Alert: alert, ...BLOWS, Hurt: hurt, Stagger: stagger, Death: death, Birth: birth };
