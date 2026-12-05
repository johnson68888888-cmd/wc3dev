// Effect numbers: particle pools (size, colour, blending, motion) and burst shapes.
import { BREATH_POOL } from '@wc3dev/brute';
import type { BurstShape, PoolDef } from '@wc3dev/render';
import * as THREE from 'three/webgpu';

const normal = THREE.NormalBlending;
const add = THREE.AdditiveBlending;
export const POOLS = {
  dust: {
    n: 2400,
    color: [0.1, 0.09, 0.075],
    blending: normal,
    motion: { grav: 0.5, drag: 1.6, grow: 2.5, floor: 0.05, fadeIn: 0.08, peak: 0.55 },
  },
  smoke: {
    n: 900,
    color: [0.05, 0.048, 0.045],
    blending: normal,
    motion: { grav: -0.9, drag: 0.8, grow: 3, fadeIn: 0.15, peak: 0.45, swirl: 0.4 },
  },
  blood: {
    n: 2400,
    color: [0.05, 0.09, 0.02],
    blending: normal,
    motion: { grav: 12, drag: 0.5, floor: 0.03, fadeIn: 0.02, peak: 0.9 },
  },
  sparks: {
    n: 1200,
    color: [5.0, 1.6, 0.3],
    blending: add,
    motion: { grav: 14, drag: 0.6, floor: 0.03, fadeIn: 0.02 },
  },
  embers: {
    n: 700,
    color: [3.2, 1.0, 0.18],
    blending: add,
    motion: { grav: -0.15, drag: 0.4, fadeIn: 0.05, swirl: 0.8 },
  },
  breath: BREATH_POOL,
} as const satisfies Record<string, PoolDef>;
/** Burst shapes at speed scale 1 (fxDust / fxBlood / fxSparks scale speed, dust also size and life). */
export const BURSTS = {
  dust: { speed: [0.4, 1.4], up: [0.2, 0.7], life: [0.6, 1.4], size: [0.6, 1.4], spread: 0.5, rise: 0.3 },
  blood: { speed: [0.3, 1.3], up: [0.5, 1.5], life: [0.6, 1.2], size: [0.12, 0.27] },
  sparks: { speed: [0.3, 1.3], up: [0.33, 1.33], life: [0.4, 1.1], size: [0.05, 0.12] },
} as const satisfies Record<string, BurstShape>;
