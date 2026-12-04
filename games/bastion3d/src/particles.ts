// CPU-stepped particle pools drawn as instanced camera-facing sprites (soft discs): dust, smoke, blood, sparks, embers.
import { TAU } from '@wc3dev/core';
import { sstep } from '@wc3dev/render';
import { instancedDynamicBufferAttribute, length, uv, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

export interface Points {
  readonly n: number;
  /** Per particle (x, y, z, size); size 0 hides it. */
  readonly xyzs: Float32Array;
  readonly alpha: Float32Array;
  readonly vel: Float32Array;
  readonly life: Float32Array;
  readonly max: Float32Array;
  readonly s0: Float32Array;
  cur: number;
  live: number;
  readonly attrs: readonly THREE.BufferAttribute[];
}

/** Motion and fade of one pool. */
interface Motion {
  grav?: number;
  drag?: number;
  grow?: number;
  floor?: number;
  fadeIn?: number;
  peak?: number;
  swirl?: number;
}

function makePoints(n: number, color: THREE.Color, blending: THREE.Blending): Points {
  const xyzs = new Float32Array(n * 4);
  const alpha = new Float32Array(n);
  const a1 = new THREE.InstancedBufferAttribute(xyzs, 4).setUsage(THREE.DynamicDrawUsage);
  const a2 = new THREE.InstancedBufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage);
  const p = instancedDynamicBufferAttribute<'vec4'>(a1, 'vec4');
  const al = instancedDynamicBufferAttribute<'float'>(a2, 'float');
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending });
  m.positionNode = p.xyz;
  m.scaleNode = p.w;
  const a = sstep(0.5, 0, length(uv().sub(0.5)));
  m.colorNode = vec4(vec3(color.r, color.g, color.b), a.mul(a).mul(al));
  const sp = new THREE.Sprite(m);
  sp.count = n;
  sp.frustumCulled = false;
  scene.add(sp);
  const f = (k: number): Float32Array => new Float32Array(n * k);
  return { n, xyzs, alpha, vel: f(3), life: f(1), max: f(1), s0: f(1), cur: 0, live: 0, attrs: [a1, a2] };
}

export function emit(
  ps: Points,
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  life: number,
  size: number,
): void {
  const i = ps.cur;
  ps.cur = (ps.cur + 1) % ps.n;
  const q = i * 4;
  ps.xyzs[q] = x;
  ps.xyzs[q + 1] = y;
  ps.xyzs[q + 2] = z;
  ps.xyzs[q + 3] = 0;
  ps.vel[i * 3] = vx;
  ps.vel[i * 3 + 1] = vy;
  ps.vel[i * 3 + 2] = vz;
  ps.life[i] = life;
  ps.max[i] = life;
  ps.s0[i] = size;
  ps.live = ps.n;
}

/** Integrates one live particle and updates its fade and size (size 0 once faded out). */
function stepOne(ps: Points, i: number, dt: number, o: Required<Motion>, t: number): void {
  ps.life[i] -= dt;
  const k = i * 3;
  const q = i * 4;
  const v = ps.vel;
  const p = ps.xyzs;
  if (o.swirl) {
    v[k] += Math.sin(t * 2 + i) * dt * o.swirl;
    v[k + 2] += Math.cos(t * 1.7 + i) * dt * o.swirl;
  }
  v[k + 1] -= o.grav * dt;
  const dr = Math.exp(-o.drag * dt);
  for (let c = 0; c < 3; c++) {
    v[k + c] *= dr;
    p[q + c] += v[k + c] * dt;
  }
  if (p[q + 1] < o.floor) {
    p[q + 1] = o.floor;
    v[k + 1] *= -0.25;
    v[k] *= 0.6;
    v[k + 2] *= 0.6;
  }
  const u = 1 - ps.life[i] / ps.max[i];
  ps.alpha[i] = Math.max(0, o.peak * Math.min(1, u / o.fadeIn) * (1 - u));
  p[q + 3] = ps.alpha[i] > 0 ? ps.s0[i] * (1 + o.grow * u) : 0;
}

function stepPoints(ps: Points, dt: number, o: Required<Motion>): void {
  if (!ps.live) return;
  let live = 0;
  const t = GU.uTime.value;
  for (let i = 0; i < ps.n; i++) {
    if (ps.life[i] <= 0) {
      ps.alpha[i] = 0;
      ps.xyzs[i * 4 + 3] = 0;
      continue;
    }
    live++;
    stepOne(ps, i, dt, o, t);
  }
  ps.live = live;
  for (const a of ps.attrs) a.needsUpdate = true;
}

const motion = (m: Motion): Required<Motion> => ({
  grav: 0,
  drag: 0,
  grow: 0,
  floor: -1e9,
  fadeIn: 0.1,
  peak: 1,
  swirl: 0,
  ...m,
});
const C = (r: number, g: number, b: number): THREE.Color => new THREE.Color(r, g, b);
const N = THREE.NormalBlending;
const A = THREE.AdditiveBlending;
export const FX = {
  dust: makePoints(2400, C(0.1, 0.09, 0.075), N),
  smoke: makePoints(900, C(0.05, 0.048, 0.045), N),
  blood: makePoints(2400, C(0.05, 0.09, 0.02), N),
  sparks: makePoints(1200, C(5.0, 1.6, 0.3), A),
  embers: makePoints(700, C(3.2, 1.0, 0.18), A),
  breath: makePoints(900, C(0.35, 1.3, 0.25), A),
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
  for (const [ps, o] of MOTION) stepPoints(ps, dt, o);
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
