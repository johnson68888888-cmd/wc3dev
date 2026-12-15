// Effect numbers: particle pools, bursts and jets, embers, impacts (rings, flash, debris, decals), boss feel.
import { BREATH_POOL } from '@wc3dev/brute';
import { type BurstShape, EMBERS, type JetShape, type PoolDef, SPARKS } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { RUBBLE_LIFE } from './rubble.ts';

const normal = THREE.NormalBlending;
export const POOLS = {
  dust: {
    n: 2400,
    color: [0.1, 0.09, 0.075],
    blending: normal,
    motion: { grav: 0.5, drag: 1.6, grow: 2.5, floor: 0.05, fadeIn: 0.08, peak: 0.55, wind: 0.4 },
  },
  blood: {
    n: 2400,
    color: [0.05, 0.09, 0.02],
    blending: normal,
    motion: { grav: 12, drag: 0.5, floor: 0.03, fadeIn: 0.02, peak: 0.9 },
  },
  sparks: { ...SPARKS, n: 1200 },
  embers: { ...EMBERS, n: 700, motion: { ...EMBERS.motion, wind: 0.3 } },
  breath: BREATH_POOL,
  /** blood mist and wisps of the frost knight's aura (lich-aura.ts), soul lights of the summons (summon-fx.ts) */
  mist: {
    n: 320,
    color: [0.2, 0.012, 0.016],
    blending: normal,
    motion: { drag: 1.2, grow: 1.8, floor: 0.08, fadeIn: 0.35, peak: 0.2, swirl: 0.5, wind: 0.25 },
  },
  spores: {
    n: 112,
    color: [0.036, 0.096, 0.049],
    blending: normal,
    motion: { drag: 1.2, grow: 1.8, floor: 0.08, fadeIn: 0.35, peak: 0.34, swirl: 0.5, wind: 0.25 },
  },
  wisps: {
    n: 500,
    color: [0.9, 0.015, 0.025],
    blending: THREE.AdditiveBlending,
    motion: { drag: 1.4, grow: -0.75, fadeIn: 0.08, peak: 0.32, swirl: 0.8 },
  },
  souls: {
    n: 900,
    color: [0.22, 0.85, 1.55],
    blending: THREE.AdditiveBlending,
    motion: { drag: 1.4, grow: -0.75, fadeIn: 0.08, peak: 0.3, swirl: 0.8 },
  },
} as const satisfies Record<string, PoolDef>;
/** Burst shapes at speed scale 1 (fxDust / fxBlood / fxSparks scale speed, dust also size and life). */
export const BURSTS = {
  dust: { speed: [0.4, 1.4], up: [0.2, 0.7], life: [0.6, 1.4], size: [0.6, 1.4], spread: 0.5, rise: 0.3 },
  blood: { speed: [0.3, 1.3], up: [0.5, 1.5], life: [0.6, 1.2], size: [0.12, 0.27] },
  sparks: { speed: [0.3, 1.3], up: [0.33, 1.33], life: [0.4, 1.1], size: [0.05, 0.12] },
  motes: { speed: [0.02, 0.15], up: [0.2, 0.6], life: [0.8, 1.6], size: [0.05, 0.11], spread: 0.6, rise: 0.8 },
  souls: { speed: [0.3, 1.5], up: [0.7, 2.6], life: [0.7, 1.5], size: [0.1, 0.24], spread: 0.6, rise: 0.4 },
} as const satisfies Record<string, BurstShape>;
/** The roaring boss breathes a puff on `odds` of its breath frames, level along its heading. */
export const BREATH = {
  odds: 0.6,
  jet: { speed: [3, 3], jitter: 1, up: [-0.6, -0.1], life: [1, 1.6], size: [0.35, 0.65] },
} as const satisfies { odds: number; jet: JetShape };
/** A flame of scale s sheds an ember on `odds` of frames, from y × s + lift above it, within ± area / 2. */
export const EMBER = {
  odds: 0.08,
  y: 0.5,
  lift: 0.3,
  area: 0.3,
  jet: { speed: [1, 2.4], jitter: 0.5, life: [1.5, 3.5], size: [0.04, 0.08] },
} as const satisfies Record<string, number | JetShape>;
/** Boss feel. A footstep raises dust, thumps and shakes the camera when within `seen` m of view; a hit flashes
 * `hurt.flash` for `hurt.window` s, fading at `hurt.fade`/s. */
export const BOSS_FX = {
  step: { dust: 8, spd: 1.6, size: 0.9, thump: 0.5, shake: 0.12, seen: 3 },
  hurt: { flash: 0.4, window: 0.05, fade: 2 },
  /** Death: tilts back (tilt × t², up to `maxTilt` rad), shedding dust, slams at `slamAt` s `slamBack` m behind,
   * sinks at `sink` m/s after `sinkAt` s, gone at `hideAt` s. */
  fall: {
    maxTilt: 1.35,
    tilt: 0.9,
    dustUntil: 2,
    dustOdds: 0.5,
    dustArea: 3,
    dust: { n: 2, spd: 2, size: 1.2 },
    slamAt: 1.45,
    slamBack: 2.5,
    shock: 12,
    slamDust: { n: 60, spd: 5, size: 1.6, life: 2.5 },
    slamShake: 0.8,
    sinkAt: 2,
    sink: 0.8,
    hideAt: 7,
  },
} as const;
/** One-shot impacts. Rings: `rings` of each look; the dust one grows to scale × size. Flash: `n` pooled lights
 * fading at `decay`/s. Debris: chunks size × s0..s1. Blood decals: `max` pooled, fading in over `fadeIn` s and out
 * between `fadeOut` s, length × aspect. */
export const IMPACT = {
  rings: 3,
  hot: { y: 0.06, life: 0.7 },
  dust: { y: 0.1, scale: 0.75, life: 1.5 },
  flash: { n: 3, color: 0xff7a30, range: 16, decay: 6 },
  debris: { max: 120, y: 0.3, s0: 0.4, s1: 2, life: 5 },
  decal: { max: 900, y: 0.03, fadeIn: 0.25, fadeOut: [60, 90], dark: 0.6, alpha: 0.85, aspect: [0.8, 1.2] },
} as const;

/** Rubble heaps left by a destroyed building (rubble-view.ts): `max` rocks pooled, `perM` rocks per m of heap size
 *  (at least `min`) scattered within size × `spread`, each size × s0..s1 wide; they last `life` s, sink by `sink` ×
 *  their size and shrink away over the last `fade` of it. */
export const RUBBLE = {
  max: 300,
  perM: 2,
  min: 4,
  spread: 0.45,
  s0: 0.12,
  s1: 0.28,
  life: RUBBLE_LIFE,
  sink: 0.8,
  fade: 0.25,
} as const;
