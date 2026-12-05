// Particle pools of the game (dust, smoke, blood, sparks, embers, breath) and helpers that emit bursts.
import { TAU } from '@wc3dev/core';
import { emit, pointPools } from '@wc3dev/render';
import { POOLS } from './data/fx.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

export { emit };

const particles = pointPools(POOLS);
scene.add(particles.group);
export const FX = particles.pools;
export function stepParticles(dt: number): void {
  particles.step(dt, GU.uTime.value);
}

/** Visual-only randomness (never used by the simulation). */
export const R = Math.random;

export function fxDust(x: number, z: number, n: number, spd = 1.5, size = 0.6, life = 1.4): void {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU;
    const s = spd * (0.4 + R());
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const px = x + c * R() * 0.5;
    const py = 0.1 + R() * 0.3;
    const pz = z + sn * R() * 0.5;
    emit(FX.dust, px, py, pz, c * s, 0.3 + R() * spd * 0.5, sn * s, life * (0.6 + R() * 0.8), size * (0.6 + R() * 0.8));
  }
}
export function fxBlood(x: number, y: number, z: number, n: number, spd = 2): void {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU;
    const s = spd * (0.3 + R());
    emit(FX.blood, x, y, z, Math.cos(a) * s, 1 + R() * spd, Math.sin(a) * s, 0.6 + R() * 0.6, 0.12 + R() * 0.15);
  }
}
export function fxSparks(x: number, y: number, z: number, n: number, spd = 6): void {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU;
    const s = spd * (0.3 + R());
    emit(FX.sparks, x, y, z, Math.cos(a) * s, 2 + R() * spd, Math.sin(a) * s, 0.4 + R() * 0.7, 0.05 + R() * 0.07);
  }
}
