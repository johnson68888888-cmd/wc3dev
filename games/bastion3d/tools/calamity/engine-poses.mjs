// Poses of the runaway god-body that several of his motions share; see engine-rig.mjs for the names.
export const FIST = { f: [1, 0, 0], p: [0, -1, -0.3], curl: 1 };
export const OPEN = { f: [1, 0.1, 0], p: [0, -1, -0.2], curl: -0.8 };
/** Both fists locked high over his head, and driven into the ground before him. */
export const OVER = {
  bow: -20,
  lean: -8,
  nod: 14,
  R: { at: [0.02, 0.31, -0.1], f: [-0.1, 0.8, -0.6], p: [0.4, 0, -1], curl: 1 },
  L: { at: [0.02, 0.31, -0.1], f: [-0.1, 0.8, -0.6], p: [0.4, 0, -1], curl: 0.9 },
};
const down = { at: [0.26, -0.18, -0.1], f: [0.45, -0.9, -0.15], p: [-0.9, -0.4, -0.3], curl: 1, plant: 1, up: 0.13 };
export const SMASH = { bow: 44, lean: 26, nod: -44, y: -0.17, R: down, L: { ...down, curl: 0.9 } };
export const KNEEL = { y: -0.215, FL: [-0.2, 0, 0.01, 54, 4], FR: [0.13, 0, 0.03, 0, 8] };
const thrown = { f: [0.1, 0.35, 1], p: [1, 0.1, 0] };
/** Breast out, everything flung open. */
export const FLUNG = {
  bow: -24,
  lean: -8,
  nod: 26,
  R: { at: [-0.06, 0.02, 0.31], ...thrown, curl: -0.4, elbow: -0.2 },
  L: { at: [-0.06, 0.06, 0.31], ...thrown, curl: -0.9, elbow: -0.2 },
  WR: { lift: 24, fore: -24, fan: 0.9, rail: 0 },
  WL: { lift: 26, fore: -26, fan: 0.9, rail: 0 },
};
/** Drawn together over the heart. */
export const HUGGED = {
  bow: 32,
  lean: 12,
  nod: -20,
  R: { at: [0.17, -0.12, -0.16], f: [0.25, 0.5, -0.8], p: [-1, 0, -0.2], curl: 1 },
  L: { at: [0.2, -0.1, -0.14], f: [0.25, 0.5, -0.8], p: [-1, 0, -0.2], curl: 0.8 },
  WR: { lift: -14, fore: 26, fan: -0.5, rail: 0 },
  WL: { lift: -14, fore: 26, fan: -0.4, rail: 0 },
};
const SWEPT = { lift: 6, fore: -34, fan: -0.7, rail: 0 };
/** Head down, the steel shoulder first, carried by the jet of his wing. */
export const RAMMING = {
  hang: 1,
  y: -0.04,
  lean: 40,
  bow: 18,
  nod: -46,
  twist: 34,
  R: { at: [0.13, -0.2, 0.05], f: [0.8, 0.4, -0.6], p: [-0.6, 0, -1], curl: 1 },
  L: { at: [-0.22, -0.16, 0.14], f: [-0.8, -0.5, 0.2], p: [0, -0.6, -1], curl: -0.5 },
  FR: [-0.15, 0.13, 0, 44, 0],
  FL: [0.06, 0.09, 0.02, 14, 0],
  WR: { ...SWEPT, lift: 14 },
  WL: SWEPT,
};
/** The claw in the ground, and all of him swinging round it. */
export const DUG = {
  y: -0.2,
  lean: 18,
  bow: 24,
  nod: -34,
  roll: -14,
  twist: 16,
  L: { at: [0.06, -0.2, 0.2], f: [0.2, -1, 0.3], p: [1, 0.1, 0], curl: -0.1, plant: 1, up: 0.11, out: 0.4 },
  R: { at: [-0.06, -0.02, 0.28], f: [0, 0.1, 1], p: [0.6, -1, 0], curl: 0.3 },
  FR: [0.02, 0, 0.12, 0, 24],
  FL: [-0.08, 0, 0.05, 20, 14],
  WR: { lift: 16, fore: -6, fan: 0.8, rail: 0 },
  WL: { lift: 24, fore: 10, fan: 0.7, rail: 0 },
};
/** Feet set wide and locked; a wing on each side of the breast makes the rails. */
export const GUN = {
  y: -0.1,
  lean: 6,
  bow: 2,
  nod: 2,
  FR: [0.05, 0, 0.07, 0, 14],
  FL: [-0.09, 0, 0.06, 0, 22],
  R: { at: [0.17, -0.16, 0.07], f: [1, 0.2, -0.1], p: [0, 0.6, -1], curl: 0.6 },
  L: { at: [0.02, -0.26, 0.16], f: [0.3, -1, 0.2], p: [-0.5, 0, -1], curl: 0.2 },
  WR: { lift: 0, fore: 0, fan: 0, rail: 1 },
  WL: { lift: 0, fore: 0, fan: 0, rail: 1 },
};
