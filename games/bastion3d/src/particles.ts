// Particle pools of the game (dust, smoke, blood, sparks, embers, breath) and helpers that emit bursts.
import { burst, jet, pointPools } from '@wc3dev/render';
import { BURSTS, EMBER, POOLS, SMOKE } from './data/fx.ts';
import { groundY, RELIEF_SPAN } from './heights.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';
import { wind } from './wind-state.ts';

const particles = pointPools(POOLS, { at: groundY, span: RELIEF_SPAN }, wind);
scene.add(particles.group);
export const FX = particles.pools;
export function stepParticles(dt: number): void {
  particles.step(dt, GU.uTime.value);
}

/** Visual-only randomness (never used by the simulation). */
export const R = Math.random;

export function fxDust(x: number, z: number, n: number, spd = 1.5, size = 0.6, life = 1.4): void {
  burst(FX.dust, x, groundY(x, z) + 0.1, z, n, BURSTS.dust, spd, size, life);
}
export function fxBlood(x: number, y: number, z: number, n: number, spd = 2): void {
  burst(FX.blood, x, y, z, n, BURSTS.blood, spd);
}
export function fxSparks(x: number, y: number, z: number, n: number, spd = 6): void {
  burst(FX.sparks, x, y, z, n, BURSTS.sparks, spd);
}

/** n smoke puffs rising from within ± w / 2 of (x, z), from y m above the ground. */
export function fxSmoke(x: number, z: number, n: number, w: number, y: number): void {
  for (let i = 0; i < n; i++) {
    const px = x + (R() - 0.5) * w;
    const pz = z + (R() - 0.5) * w;
    jet(FX.smoke, px, groundY(px, pz) + y * R(), pz, 0, 1, 0, 1, SMOKE.jet);
  }
}
/** n embers rising from within ± w / 2 of (x, z). */
export function fxEmbers(x: number, z: number, n: number, w: number): void {
  for (let i = 0; i < n; i++) {
    const px = x + (R() - 0.5) * w;
    const pz = z + (R() - 0.5) * w;
    jet(FX.embers, px, groundY(px, pz) + 0.3, pz, 0, 1, 0, 1, EMBER.jet);
  }
}
