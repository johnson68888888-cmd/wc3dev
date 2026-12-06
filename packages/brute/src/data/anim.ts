// Boss animation numbers: rest pose, attack / roar keyframe tables, rig crossfade and glow (seconds, radians, metres).

/** [time, value] or [time, value, 'in'] (cubic ease-in into this key; default smoothstep). */
export type Key = readonly [number, number] | readonly [number, number, 'in'];
/** Joint angles (rad), hips offset, foot targets (root space) and rage glow. */
export const BASE = {
  hipsY: 2.28,
  hipsX: 0,
  hipsRx: 0,
  hipsRy: 0,
  hipsRz: 0,
  spineX: 0.42,
  spineY: 0,
  spineZ: 0,
  neckX: -0.3,
  neckY: 0,
  headX: -0.12,
  headY: 0,
  headZ: 0,
  jaw: 0.1,
  shLX: -0.54,
  shLY: 0,
  shLZ: 0.28,
  elLX: -0.4,
  wrLX: -0.15,
  shRX: -0.54,
  shRY: 0,
  shRZ: -0.28,
  elRX: -0.4,
  wrRX: -0.15,
  gripL: 0.35,
  gripR: 0.35,
  fLx: 0.64,
  fLy: 0.29,
  fLz: 0.18,
  fRx: -0.64,
  fRy: 0.29,
  fRz: -0.14,
  rage: 0,
};
/** Both arms raised (0.85 s), slammed down (impact at 1.1 s), recovered by 2.4 s. */
export const ATTACK = {
  spineX: [
    [0, 0.42],
    [0.85, -0.12],
    [1.1, 1.0, 'in'],
    [1.6, 0.92],
    [2.4, 0.42],
  ],
  hipsY: [
    [0, 2.28],
    [0.85, 2.36],
    [1.1, 1.92, 'in'],
    [1.6, 1.97],
    [2.4, 2.28],
  ],
  shX: [
    [0, -0.54],
    [0.85, -2.75],
    [1.1, -1.7, 'in'],
    [1.6, -1.6],
    [2.4, -0.54],
  ],
  shLZ: [
    [0, 0.28],
    [0.85, 0.45],
    [1.1, 0.2],
    [2.4, 0.28],
  ],
  elX: [
    [0, -0.4],
    [0.85, -1.1],
    [1.1, -0.15, 'in'],
    [1.6, -0.25],
    [2.4, -0.4],
  ],
  wrX: [
    [0, -0.15],
    [0.85, 0.5],
    [1.1, -0.4],
    [2.4, -0.15],
  ],
  neckX: [
    [0, -0.3],
    [0.85, -0.45],
    [1.1, -0.75],
    [1.6, -0.7],
    [2.4, -0.3],
  ],
  headX: [
    [0, -0.12],
    [0.85, -0.45],
    [1.1, -0.3],
    [1.6, -0.25],
    [2.4, -0.12],
  ],
  jaw: [
    [0, 0.1],
    [0.6, 0.7],
    [1.1, 0.75],
    [1.6, 0.3],
    [2.4, 0.1],
  ],
  grip: [
    [0, 0.35],
    [0.85, 0.0],
    [1.1, 1.0],
    [2.4, 0.35],
  ],
  rage: [
    [0, 0.1],
    [0.85, 1],
    [1.3, 1],
    [2.4, 0.1],
  ],
} as const satisfies Record<string, readonly Key[]>;
/** Rears up with arms spread (0.55 s), shakes while roaring until 2.2 s, settles by 2.8 s. */
export const ROAR = {
  spineX: [
    [0, 0.42],
    [0.55, 0.0],
    [2.2, 0.02],
    [2.8, 0.42],
  ],
  hipsY: [
    [0, 2.28],
    [0.55, 2.4],
    [2.2, 2.37],
    [2.8, 2.28],
  ],
  neckX: [
    [0, -0.3],
    [0.55, -0.25],
    [2.2, -0.2],
    [2.8, -0.3],
  ],
  headX: [
    [0, -0.12],
    [0.55, -0.55],
    [1.1, -0.35],
    [2.2, -0.3],
    [2.8, -0.12],
  ],
  shX: [
    [0, -0.54],
    [0.55, -0.35],
    [2.2, -0.3],
    [2.8, -0.54],
  ],
  shLZ: [
    [0, 0.28],
    [0.55, 1.25],
    [2.2, 1.3],
    [2.8, 0.28],
  ],
  elX: [
    [0, -0.4],
    [0.55, -1.4],
    [2.2, -1.45],
    [2.8, -0.4],
  ],
  wrX: [
    [0, -0.15],
    [0.55, 0.3],
    [2.8, -0.15],
  ],
  jaw: [
    [0, 0.1],
    [0.5, 0.9],
    [2.2, 0.85],
    [2.8, 0.1],
  ],
  grip: [
    [0, 0.35],
    [0.55, 0.0],
    [2.2, 0.1],
    [2.8, 0.35],
  ],
  rage: [
    [0, 0.1],
    [0.55, 1.6],
    [2.2, 1.6],
    [2.8, 0.1],
  ],
} as const satisfies Record<string, readonly Key[]>;

/** Rig timing and glow (rig.ts). */
export const RIG = {
  /** crossfade into the slam / any other act, s */
  fade: { attack: 0.25, other: 0.4 },
  /** footstep events only at this walk-cycle weight or more */
  stepWalkW: 0.6,
  /** breath puffs while the roar's jaw is open, s into the act */
  breathFrom: 0.5,
  breathTo: 2.2,
  /** puffs start this far ahead of the jaw and this far below it, m */
  breathAhead: 0.75,
  breathDrop: 0.1,
  /** pus emissive: base + rage gain, plus a pulse (amplitude, rad/s) */
  pus: { base: 0.7, rage: 1.8, pulse: 0.3, freq: 3 },
  /** eye point-light intensity: base + rage gain */
  eyeLight: { base: 2.5, rage: 6 },
  /** eye colour (HDR RGB): base + rage gain per channel */
  eye: { base: [7, 2.4, 0.4], rage: [6, 2, 0] },
} as const;
