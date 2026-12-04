// Particle pools of the game (dust, smoke, blood, sparks, embers, breath) and helpers that emit bursts.
import { TAU } from '@wc3dev/core';
import { emit, makePoints, motion, type Motion, type Points, stepPoints } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

export { emit, type Points };

const pool = (n: number, color: THREE.Color, blending: THREE.Blending): Points => {
  const ps = makePoints(n, color, blending);
  scene.add(ps.sprite);
  return ps;
};
const C = (r: number, g: number, b: number): THREE.Color => new THREE.Color(r, g, b);
const N = THREE.NormalBlending;
const A = THREE.AdditiveBlending;
export const FX = {
  dust: pool(2400, C(0.1, 0.09, 0.075), N),
  smoke: pool(900, C(0.05, 0.048, 0.045), N),
  blood: pool(2400, C(0.05, 0.09, 0.02), N),
  sparks: pool(1200, C(5.0, 1.6, 0.3), A),
  embers: pool(700, C(3.2, 1.0, 0.18), A),
  breath: pool(900, C(0.35, 1.3, 0.25), A),
};
const MOTION: readonly [Points, Required<Motion>][] = [
  [FX.dust, motion({ grav: 0.5, drag: 1.6, grow: 2.5, floor: 0.05, fadeIn: 0.08, peak: 0.55 })],
  [FX.smoke, motion({ grav: -0.9, drag: 0.8, grow: 3, fadeIn: 0.15, peak: 0.45, swirl: 0.4 })],
  [FX.blood, motion({ grav: 12, drag: 0.5, floor: 0.03, fadeIn: 0.02, peak: 0.9 })],
  [FX.sparks, motion({ grav: 14, drag: 0.6, floor: 0.03, fadeIn: 0.02, peak: 1 })],
  [FX.embers, motion({ grav: -0.15, drag: 0.4, fadeIn: 0.05, peak: 1, swirl: 0.8 })],
  [FX.breath, motion({ grav: -0.4, drag: 2.2, grow: 5, fadeIn: 0.1, peak: 0.35 })],
];
export function stepParticles(dt: number): void {
  const t = GU.uTime.value;
  for (const [ps, o] of MOTION) stepPoints(ps, dt, o, t);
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
