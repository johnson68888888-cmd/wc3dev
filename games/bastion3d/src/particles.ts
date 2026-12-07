// Particle pools of the game (dust, smoke, blood, sparks, embers, breath) and helpers that emit bursts.
import { burst, pointPools } from '@wc3dev/render';
import { BURSTS, POOLS } from './data/fx.ts';
import { groundY } from './heights.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

const particles = pointPools(POOLS, groundY);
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
