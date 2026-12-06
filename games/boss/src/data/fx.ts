// Effect numbers: particle pools and their motion, shock rings, slam / footstep bursts.
import { BREATH_POOL } from '@wc3dev/brute';
import { type BurstShape, EMBERS, type JetShape, type PoolDef, SPARKS } from '@wc3dev/render';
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
  sparks: { ...SPARKS, n: 500 },
  embers: { ...EMBERS, n: 500 },
  breath: BREATH_POOL,
} as const satisfies Record<string, PoolDef>;
/** Hot inner ring and the slower dust ring of a slam: scale m, life s, height m. */
export const SHOCKS = [
  { color: [2.2, 1.0, 0.35], blending: add, inner: 0.82, scale: 11, life: 0.7, y: 0.06 },
  { color: [0.09, 0.08, 0.065], blending: normal, inner: 0.45, scale: 8, life: 1.6, y: 0.1 },
] as const;
/** A slam: burst counts and heights (m), a flash light of `light` fading at `lightDecay`/s, camera shake. */
export const SLAM = {
  dust: 220,
  dustY: 0.15,
  sparks: 160,
  sparksY: 0.2,
  debris: 40,
  light: 160,
  lightColor: 0xff7a30,
  lightRange: 16,
  lightY: 0.9,
  lightDecay: 5,
  shake: 0.6,
} as const;
/** A footstep: dust burst, shake × `near` / camera distance (clamped to `shakeMin`…`shakeMax`), thud volume. */
export const STEP = { dust: 22, dustY: 0.08, shake: 0.16, near: 14, shakeMin: 0.3, shakeMax: 1.2, sound: 0.6 } as const;
export const DEBRIS = { n: 60, grav: 16, speed: 6, s0: 0.05, s1: 0.27, life: 6 } as const;
export const ROAR_SHAKE = 0.22;
/** Breath puffs per frame while roaring, blown along the mouth's direction. */
export const BREATH_PUFFS = 5;
export const BREATH_JET = {
  speed: [5, 9],
  jitter: 2.2,
  up: [-0.48, 1.12],
  life: [0.9, 1.5],
  size: [0.25, 0.55],
} as const satisfies JetShape;
/** Braziers: the bowl's rim at `bowlY` holds a w × h flame; the light sits at `lightY`, dimmed by up to
 * 2 × `flicker` (noise, Hz) plus a ± `wobble` sine; embers leave the rim at `emberRate`/s within ± area / 2. */
export const TORCH = {
  bowlY: 2.25,
  flameW: 0.9,
  flameH: 1.5,
  color: 0xff7a2e,
  light: 30,
  range: 24,
  lightY: 2.9,
  flicker: 0.2,
  flickerHz: 7,
  wobble: 0.08,
  wobbleHz: 23,
  emberRate: 22,
  emberArea: 0.4,
  ember: { speed: [1.2, 2.8], jitter: 0.6, life: [2, 4.5], size: [0.05, 0.1] },
} as const satisfies Record<string, number | JetShape>;
/** Slam dust / sparks and footstep dust. */
export const BURSTS = {
  slamDust: { speed: [2, 9], up: [0.5, 3.5], life: [1.8, 3.6], size: [1.2, 2.8], spread: 1.5, rise: 0.4 },
  slamSparks: { speed: [3, 12], up: [3, 11], life: [0.6, 1.5], size: [0.06, 0.14] },
  stepDust: { speed: [0.6, 2.2], up: [0.25, 0.85], life: [1.2, 2.2], size: [0.5, 1.1] },
} as const satisfies Record<string, BurstShape>;
