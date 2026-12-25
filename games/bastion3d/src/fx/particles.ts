// Particle pools of the game (dust, blood, sparks, embers, breath) and helpers that emit bursts.
import { TAU } from '@wc3dev/core';
import { burst, fxRandom, jet, pointPools } from '@wc3dev/render';
import { BURSTS, EMBER, POOLS } from '../data/fx.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { wind } from '../weather/wind-state.ts';
import { groundY, RELIEF_SPAN } from '../world/heights.ts';

const particles = pointPools(POOLS, { at: groundY, span: RELIEF_SPAN }, wind);
scene.add(particles.group);
export const FX = particles.pools;
export const clearParticles = particles.clear;
export function stepParticles(dt: number): void {
  particles.step(dt, GU.uTime.value);
}

/** Visual-only randomness (never used by the simulation). */
export const R = fxRandom;
/** Uniform random number in [r[0], r[1]). */
export const randIn = (r: readonly [number, number]): number => r[0] + R() * (r[1] - r[0]);
/** The point randDisc last picked (reused: read it before the next call). */
export const DISC = { x: 0, z: 0 };
/** Uniform random point in the disc of radius r round (x, z), written into DISC (angle drawn first, then distance). */
export function randDisc(x: number, z: number, r: number): typeof DISC {
  const a = R() * TAU;
  const d = Math.sqrt(R()) * r;
  DISC.x = x + Math.cos(a) * d;
  DISC.z = z + Math.sin(a) * d;
  return DISC;
}

export function fxDust(x: number, z: number, n: number, spd = 1.5, size = 0.6, life = 1.4): void {
  burst(FX.dust, x, groundY(x, z) + 0.1, z, n, BURSTS.dust, spd, size, life);
}
export function fxBlood(x: number, y: number, z: number, n: number, spd = 2): void {
  burst(FX.blood, x, y, z, n, BURSTS.blood, spd);
}
export function fxSparks(x: number, y: number, z: number, n: number, spd = 6): void {
  burst(FX.sparks, x, y, z, n, BURSTS.sparks, spd);
}

/** n embers rising from within ± w / 2 of (x, z). */
export function fxEmbers(x: number, z: number, n: number, w: number): void {
  for (let i = 0; i < n; i++) {
    const px = x + (R() - 0.5) * w;
    const pz = z + (R() - 0.5) * w;
    jet(FX.embers, px, groundY(px, pz) + 0.3, pz, 0, 1, 0, 1, EMBER.jet);
  }
}
