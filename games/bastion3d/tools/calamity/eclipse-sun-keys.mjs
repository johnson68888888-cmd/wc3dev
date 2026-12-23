// The five blows of the eclipsed god, whose sword carries a sun; as in eclipse-keys.mjs.
import { BURIED, COILED, HIGH, KNELT, TUCKED, WIDE } from './eclipse-poses.mjs';

/** Right to left, and back again before the first has landed. */
const reap = {
  seconds: 2.2,
  hits: [0.6, 1.14],
  rows: [
    [0, {}],
    [0.36, { ...COILED, y: 0.03, x: -0.06, fore: [22, 16], lift: [10, 4] }],
    [0.5, { ...COILED, az: 140, x: -0.08, twist: -46, fore: [30, 22], lift: [14, 6] }, 'out'],
    [0.6, { grip: [0.3, 0.05, 0.05], az: 8, el: -10, cut: 88, twist: 14, bow: 16, lean: 8, x: 0.14 }, 'in'],
    [0.7, { grip: [0.16, 0.08, -0.1], az: -108, el: 0, cut: 88, twist: 50, bow: 12, x: 0.2, ...WIDE }, 'line'],
    [0.98, { grip: [0.1, 0.1, -0.13], az: -130, el: 10, cut: 88, twist: 56, bow: 8, x: 0.12, fore: [26, 20] }, 'out'],
    [1.14, { grip: [0.3, 0.1, -0.02], az: -8, el: 4, cut: 88, twist: -8, bow: 14, lean: 8, x: 0.24 }, 'in'],
    [1.24, { grip: [0.12, 0.2, 0.24], az: 104, el: 26, cut: 88, twist: -44, bow: 0, x: 0.26, ...WIDE }, 'line'],
    [1.55, { grip: [0.06, 0.22, 0.26], az: 120, el: 34, cut: 88, twist: -48, bow: -6, x: 0.22, ...WIDE }, 'out'],
    [2.2, {}],
  ],
};
/** Gone between the first blow and 1.3 s; then he kneels behind them with the sword out, and stands. */
const DONE = {
  y: -0.24,
  legs: KNELT,
  bow: 24,
  nod: -12,
  grip: [0.08, 0.05, 0.28],
  az: 104,
  el: 2,
  cut: 88,
  twist: -42,
};
const flash = {
  seconds: 2.8,
  hits: [0.5, 1.8],
  rows: [
    [0, {}],
    [0.36, { y: -0.1, bow: 30, lean: 16, nod: -30, ...COILED, ...TUCKED, legs: [46, 92, 4, 0, 30, 84, 4, 0] }],
    [0.5, { x: 0.5, y: 0.02, pitch: 46, bow: 8, nod: -30, az: 160, el: -8, ...TUCKED }, 'in'],
    [1.3, { ...DONE, x: -0.3, ...TUCKED }],
    [1.42, { ...DONE, x: 0, ...WIDE }, 'out'],
    [1.66, { ...DONE, bow: 27, ...WIDE }],
    [1.8, { ...DONE, bow: 6, nod: 16, y: -0.22, lift: [30, -12], fore: [-32, -24] }, 'in'],
    [2.1, { ...DONE, bow: 10, nod: 8, y: -0.22, lift: [20, -10], fore: [-26, -20] }, 'out'],
    [2.8, {}],
  ],
};
const pyre = {
  seconds: 2.7,
  hits: [0.9],
  rows: [
    [0, {}],
    [0.5, { ...HIGH, y: 0.12, ...WIDE }],
    [0.76, { ...HIGH, el: 132, bow: -22, y: 0.16, lift: [26, -14], fore: [-40, -30] }, 'out'],
    [0.9, { ...BURIED, x: 0.1, y: -0.08, lift: [-20, -18] }, 'in'],
    [1.04, { ...BURIED, x: 0.11, y: -0.11, el: -60, bow: 34, lift: [-26, -20], fore: [-6, -4] }, 'out'],
    [1.9, { ...BURIED, x: 0.1, y: -0.09, bow: 28, ...WIDE, shake: 0.8 }],
    [2.7, {}],
  ],
};
/**
 * Gathered, high in the air with the point down, and down on it with one knee; from `t` on, as he leaves the ground.
 */
const DOWN = { hold: 1, az: 0, el: -88 };
const LANDED = { ...DOWN, grip: [0.27, 0.2, 0.03], el: -84, legs: KNELT };
const vault = (t, high) => [
  [t, { y: -0.1, bow: 28, lean: 15, nod: -28, ...TUCKED, legs: [46, 92, 4, 0, 30, 84, 4, 0], grip: [0.06, 0, 0.25] }],
  [t + 0.5, { ...DOWN, y: high, grip: [0.18, 0.26, 0.03], pitch: 8, bow: -12, nod: -6, ...WIDE, lift: [34, 4] }, 'out'],
  [t + 0.85, { ...LANDED, y: -0.25, bow: 30, lean: 16, nod: -10, ...TUCKED }, 'in'],
  [t + 1, { ...LANDED, y: -0.28, bow: 36, lean: 18, nod: -20, ...WIDE }, 'out'],
  [t + 1.6, { ...LANDED, y: -0.27, bow: 28, lean: 14, nod: -30, ...WIDE }],
];
/** The free hand calls them down, sends them up again, and he comes down as the last of them. */
const blades = {
  seconds: 4.7,
  hits: [0.8, 2.05, 3.3],
  rows: [
    [0, {}],
    [0.42, { left: [0.04, 0.32, 0.18], point: [0, 1, 0], fist: -0.8, bow: -16, nod: 16, y: 0.06, ...WIDE }],
    [0.68, { left: [0.0, 0.34, 0.18], point: [-0.3, 1, 0], fist: -1, bow: -20, nod: 20, y: 0.08, ...WIDE }, 'out'],
    [0.8, { left: [0.3, 0.0, 0.18], point: [1, -0.4, 0], fist: -0.8, bow: 16, x: 0.06, lift: [-16, -14] }, 'in'],
    [1.6, { left: [0.3, -0.04, 0.18], point: [1, 0, 0], fist: -0.9, bow: 12, x: 0.05, ...WIDE, shake: 0.7 }],
    [1.9, { left: [0.28, -0.1, 0.18], point: [1, -0.2, 0], fist: 1, bow: 20, x: 0.04, lift: [-14, -14] }, 'out'],
    [2.05, { left: [0.08, 0.32, 0.18], point: [0, 1, 0], fist: 1, bow: -14, nod: 16, y: 0.05, lift: [26, -8] }, 'in'],
    ...vault(2.45, 0.8),
    [4.7, {}],
  ],
};
/**
 * Gone with the first blow; back with the sword drawn round to his left hip, one level cut, and he turns his back on
 * it.
 */
const HIP = {
  y: -0.08,
  legs: [40, 60, 6, 0, -24, 40, 6, 0],
  grip: [0.1, 0.0, -0.15],
  az: -140,
  el: -8,
  cut: 88,
  twist: 46,
  bow: 22,
  lean: 10,
  nod: -14,
};
const THROUGH = { grip: [0.1, 0.13, 0.27], az: 116, el: 4, cut: 88, twist: -46, bow: 6, lean: 4 };
const seven = {
  seconds: 4.4,
  hits: [0.5, 2, 3],
  rows: [
    [0, {}],
    [0.36, { ...HIP, y: -0.12, bow: 30, nod: -26, ...TUCKED }],
    [0.5, { ...HIP, x: 0.5, y: 0.02, pitch: 40, bow: 12, nod: -28, ...TUCKED }, 'in'],
    [1.45, { ...HIP, x: -0.3, ...TUCKED }],
    [1.6, { ...HIP, x: 0, ...WIDE }, 'out'],
    [1.9, { ...HIP, y: -0.12, twist: 56, bow: 28, az: -152, ...WIDE, lift: [30, -4], shake: 1 }],
    [2, { grip: [0.32, 0.08, 0.02], az: 4, el: 0, cut: 88, twist: 0, bow: 14, lean: 10, x: 0.14, y: -0.05 }, 'in'],
    [2.07, { ...THROUGH, x: 0.18, y: -0.03, ...WIDE }, 'line'],
    [2.3, { ...THROUGH, x: 0.19, y: -0.03, ...WIDE }, 'out'],
    [2.82, { yaw: 180, grip: [0.12, 0.2, 0.22], az: 60, el: 40, cut: 88, bow: 0, nod: 0, lift: [6, 0], x: 0.1 }],
    [3, { yaw: 180, grip: [0.14, -0.06, 0.24], az: 30, el: -52, cut: 88, bow: 8, nod: -14, ...WIDE, x: 0.1 }, 'in'],
    [3.6, { yaw: 180, grip: [0.13, -0.05, 0.24], az: 26, el: -50, cut: 88, bow: 6, nod: -10, ...WIDE, x: 0.1 }],
    [4.4, { yaw: 360 }],
  ],
};
/** What only his shadows do; each is shown from its wound-up pose on. */
const stab = {
  seconds: 1.1,
  hits: [0.5],
  rows: [
    [0, {}],
    [0.36, { grip: [-0.06, 0.08, 0.24], az: 6, el: 2, cut: 90, twist: -44, bow: 14, lean: 8, x: -0.06, ...TUCKED }],
    [0.5, { grip: [0.36, 0.1, 0.08], az: 0, el: -4, cut: 90, twist: 34, bow: 22, lean: 14, x: 0.14, y: -0.04 }, 'in'],
    [0.62, { grip: [0.36, 0.1, 0.08], az: 0, el: -4, cut: 90, twist: 38, bow: 24, lean: 14, x: 0.15, ...WIDE }, 'out'],
    [1.1, {}],
  ],
};
const upcut = {
  seconds: 1.2,
  hits: [0.52],
  rows: [
    [0, {}],
    [0.36, { grip: [-0.05, -0.02, 0.27], az: 146, el: -30, cut: -30, twist: -46, bow: 16, y: -0.05, ...TUCKED }],
    [0.52, { grip: [0.27, 0.06, 0.1], az: 4, el: -8, cut: 180, twist: 10, bow: 8, lean: 8, x: 0.1 }, 'in'],
    [0.64, { grip: [0.2, 0.32, 0], az: -16, el: 66, cut: 180, twist: 32, bow: -14, x: 0.14, y: 0.07, ...WIDE }, 'line'],
    [1.2, {}],
  ],
};
const whirl = {
  seconds: 1.4,
  hits: [0.56],
  rows: [
    [0, {}],
    [0.36, { ...COILED, y: 0.02, fore: [28, 20], lift: [10, 4] }],
    [0.56, { yaw: 180, grip: [0.24, 0.05, 0.16], az: 60, el: -4, cut: 88, twist: 10, bow: 12, lean: 6 }, 'in'],
    [0.76, { yaw: 360, grip: [0.14, 0.07, -0.1], az: -100, el: 0, cut: 88, twist: 46, bow: 10, ...WIDE }, 'out'],
    [1.4, { yaw: 360 }],
  ],
};
export const SUN_BLOWS = {
  Reap: reap,
  Flash: flash,
  Pyre: pyre,
  Blades: blades,
  Seven: seven,
  Stab: stab,
  Upcut: upcut,
  Whirl: whirl,
};
