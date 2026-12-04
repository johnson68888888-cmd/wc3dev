// Demo numbers: walk path, act lengths, auto sequence, camera framing.
import type { BruteAct } from '@wc3dev/brute';

/** Seconds per walk cycle (two steps). */
export const T_WALK = 1.7;
/** Radius of the circle the boss walks, m. */
export const PATH_R = 6.5;
/** Length of the one-shot acts, s. */
export const DUR = { attack: 2.4, roar: 2.8 } as const satisfies Partial<Record<BruteAct, number>>;
/** Moment the slam lands / the roar sound starts, s into the act. */
export const HIT_T = 1.1;
export const ROAR_T = 0.45;
/** Auto demo: [act, hold seconds] (one-shot acts hold until they end). */
export const SEQ = [
  ['walk', 7],
  ['attack', 0],
  ['walk', 5],
  ['roar', 0],
  ['idle', 2.5],
  ['walk', 6],
  ['attack', 0],
  ['roar', 0],
  ['idle', 2],
] as const satisfies readonly (readonly [BruteAct, number])[];
export const CAM = {
  fov: 38,
  minDist: 5,
  maxDist: 32,
  focusY: 2.6,
  /** idle seconds before the camera glides back to a three-quarter view */
  idle: 4,
  glidePhi: 1.33,
  glideDist: 13,
  /** yaw offset of the glide target from the boss heading */
  glideYaw: 0.75,
} as const;

/** Adaptive detail levels (packages/render autoQuality), full detail first: moon shadow map edge, px. */
export const DETAIL = [{ shadowMap: 4096 }, { shadowMap: 2048 }, { shadowMap: 1024 }] as const satisfies readonly {
  shadowMap: number;
}[];
