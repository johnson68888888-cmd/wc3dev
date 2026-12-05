// Effect numbers: particle pools and their motion, shock rings, slam / footstep bursts.
import { BREATH_POOL } from '@wc3dev/brute';
import type { BurstShape, PoolDef } from '@wc3dev/render';
import * as THREE from 'three/webgpu';

const add = THREE.AdditiveBlending;
const normal = THREE.NormalBlending;
export const POOLS = {
  dust: {
    n: 1600,
    color: [0.1, 0.09, 0.075],
    blending: normal,
    motion: { grav: 0.6, drag: 1.6, grow: 2.5, floor: 0.05, fadeIn: 0.08, peak: 0.55 },
  },
  sparks: { n: 500, color: [5, 1.6, 0.3], blending: add, motion: { grav: 14, drag: 0.6, floor: 0.03, fadeIn: 0.02 } },
  embers: {
    n: 500,
    color: [3.2, 1.0, 0.18],
    blending: add,
    motion: { grav: -0.15, drag: 0.4, fadeIn: 0.05, swirl: 0.8 },
  },
  breath: BREATH_POOL,
} as const satisfies Record<string, PoolDef>;
/** Hot inner ring and the slower dust ring of a slam: scale m, life s, height m. */
export const SHOCKS = [
  { color: [2.2, 1.0, 0.35], blending: add, inner: 0.82, scale: 11, life: 0.7, y: 0.06 },
  { color: [0.09, 0.08, 0.065], blending: normal, inner: 0.45, scale: 8, life: 1.6, y: 0.1 },
] as const;
export const SLAM = { dust: 220, sparks: 160, debris: 40, light: 160, lightDecay: 5, shake: 0.6 } as const;
export const STEP = { dust: 22, shake: 0.16, sound: 0.6 } as const;
export const DEBRIS = { n: 60, grav: 16, speed: 6, s0: 0.05, s1: 0.27, life: 6 } as const;
export const ROAR_SHAKE = 0.22;
/** Breath puffs per frame while roaring. */
export const BREATH_PUFFS = 5;
export const TORCH = { light: 30, emberRate: 22 } as const;
/** Slam dust / sparks and footstep dust. */
export const BURSTS = {
  slamDust: { speed: [2, 9], up: [0.5, 3.5], life: [1.8, 3.6], size: [1.2, 2.8], spread: 1.5, rise: 0.4 },
  slamSparks: { speed: [3, 12], up: [3, 11], life: [0.6, 1.5], size: [0.06, 0.14] },
  stepDust: { speed: [0.6, 2.2], up: [0.25, 0.85], life: [1.2, 2.2], size: [0.5, 1.1] },
} as const satisfies Record<string, BurstShape>;
