// CPU-stepped particle pools drawn as instanced camera-facing sprites (soft discs); no per-frame allocation.
import { instancedBufferAttribute, length, uniform, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { BurstQueue } from './burst-queue.ts';
import { fxRandom } from './fx-random.ts';
import { uploadFirst } from './instance.ts';
import { sstep } from './math.ts';
import { oneBlend } from './one-blend.ts';

/** Rows 0..live-1 are the live particles: a dead one is replaced by the last, so only live ones draw and upload. */
export interface Points {
  readonly n: number;
  /** Per particle (x, y, z, size); size 0 hides it. */
  readonly xyzs: Float32Array;
  readonly alpha: Float32Array;
  readonly vel: Float32Array;
  readonly life: Float32Array;
  readonly max: Float32Array;
  readonly s0: Float32Array;
  pending?: BurstQueue;
  /** Row overwritten next while the pool is full. */
  cur: number;
  live: number;
  /** (x, y, z, size) and alpha per row. */
  readonly attrs: readonly [THREE.BufferAttribute, THREE.BufferAttribute];
  readonly sprite: THREE.Sprite;
}

/** Ground height at (x, z): particles and debris stop on it (`floor` is above it). */
export type Ground = (x: number, z: number) => number;

/** A height field: `at(x, z)`, and its range (read on every use, so it may change per map). */
export interface Relief {
  readonly at: Ground;
  readonly span: { readonly lo: number; readonly hi: number };
}
export const FLAT: Relief = { at: () => 0, span: { lo: 0, hi: 0 } };
/** A `floor` at or below this means no floor: the ground is never queried. */
const NO_FLOOR = -1e8;

/** Motion and fade of one pool. */
export interface Motion {
  grav?: number;
  drag?: number;
  grow?: number;
  floor?: number;
  fadeIn?: number;
  peak?: number;
  swirl?: number;
  /** Acceleration toward the wind, 1/s of wind speed (smoke, embers); drag caps the drift. */
  wind?: number;
}

/** Wind velocity on the ground plane, m/s (read every step, so the caller may change it). */
export interface WindVel {
  readonly x: number;
  readonly z: number;
}
export const CALM: WindVel = { x: 0, z: 0 };

/** Pool of `n` soft round sprites in `color`; add `points.sprite` to the scene. */
export function makePoints(n: number, color: THREE.Color, blending: THREE.Blending): Points {
  const xyzs = new Float32Array(n * 4);
  const alpha = new Float32Array(n);
  const a1 = new THREE.InstancedBufferAttribute(xyzs, 4);
  const a2 = new THREE.InstancedBufferAttribute(alpha, 1);
  const p = instancedBufferAttribute<'vec4'>(a1, 'vec4');
  const al = instancedBufferAttribute<'float'>(a2, 'float');
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  oneBlend(m, blending);
  m.positionNode = p.xyz;
  m.scaleNode = p.w;
  const a = sstep(0.5, 0, length(uv().sub(0.5)));
  // a uniform, not a constant: every pool then shares one shader program (fewer compiles at load)
  m.colorNode = vec4(uniform(color), a.mul(a).mul(al));
  const sp = new THREE.Sprite(m);
  sp.frustumCulled = false;
  // shown while any particle lives: an idle pool costs no draw call
  sp.visible = false;
  const f = (k: number): Float32Array => new Float32Array(n * k);
  return { n, xyzs, alpha, vel: f(3), life: f(1), max: f(1), s0: f(1), cur: 0, live: 0, attrs: [a1, a2], sprite: sp };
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
  if (ps.pending?.count) ps.pending.flush(ps);
  let i = ps.live;
  if (i < ps.n) ps.live++;
  else {
    i = ps.cur;
    ps.cur = (ps.cur + 1) % ps.n;
  }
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
}

/** Random [min, max] ranges of a radial burst (`burst`); speed / up at speed scale 1. */
export interface BurstShape {
  /** Horizontal speed, random direction. */
  readonly speed: readonly [number, number];
  readonly up: readonly [number, number];
  readonly life: readonly [number, number];
  readonly size: readonly [number, number];
  /** Spawn up to this far out along the particle's direction. */
  readonly spread?: number;
  /** Spawn up to this far above y. */
  readonly rise?: number;
}

const pick = (r: readonly [number, number], k: number): number => k * (r[0] + fxRandom() * (r[1] - r[0]));

/** Emits n particles flying out from (x, y, z); `spd`, `size`, `life` scale the shape. Visual randomness. */
export function burst(
  ps: Points,
  x: number,
  y: number,
  z: number,
  n: number,
  b: BurstShape,
  spd = 1,
  size = 1,
  life = 1,
): void {
  if (ps.live === ps.n && ps.pending) {
    ps.pending.add(x, y, z, n, b, spd, size, life);
    return;
  }
  for (let i = 0; i < n; i++) {
    const a = fxRandom() * Math.PI * 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const s = pick(b.speed, spd);
    const d = fxRandom() * (b.spread ?? 0);
    const py = y + fxRandom() * (b.rise ?? 0);
    emit(ps, x + c * d, py, z + sn * d, c * s, pick(b.up, spd), sn * s, pick(b.life, life), pick(b.size, size));
  }
}

/** Random [min, max] ranges of a directed jet (`jet`). */
export interface JetShape {
  /** Speed along the jet's direction. */
  readonly speed: readonly [number, number];
  /** Sideways velocity added on x and z: ± jitter / 2. */
  readonly jitter: number;
  /** Vertical velocity added (none if absent). */
  readonly up?: readonly [number, number];
  readonly life: readonly [number, number];
  readonly size: readonly [number, number];
}

/** Emits n particles from (x, y, z) along the unit direction (dx, dy, dz) (breath, exhaust). Visual randomness. */
export function jet(
  ps: Points,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  n: number,
  j: JetShape,
): void {
  for (let i = 0; i < n; i++) {
    const s = pick(j.speed, 1);
    const vx = dx * s + (fxRandom() - 0.5) * j.jitter;
    const vy = dy * s + (j.up ? pick(j.up, 1) : 0);
    const vz = dz * s + (fxRandom() - 0.5) * j.jitter;
    emit(ps, x, y, z, vx, vy, vz, pick(j.life, 1), pick(j.size, 1));
  }
}

/** Integrates one live particle and updates its fade and size (size 0 once faded out). `dr` = drag factor of this
 *  step; the ground is queried only below `top` (floor over the highest ground), never when it is -Infinity. */
function stepOne(
  ps: Points,
  i: number,
  dt: number,
  dr: number,
  top: number,
  o: Required<Motion>,
  t: number,
  ground: Ground,
  wind: WindVel,
): void {
  ps.life[i] -= dt;
  const k = i * 3;
  const q = i * 4;
  const v = ps.vel;
  const p = ps.xyzs;
  if (o.swirl) {
    // phase from the particle's own random life span, not its row (rows move when others die)
    const ph = ps.max[i] * 13;
    v[k] += Math.sin(t * 2 + ph) * dt * o.swirl;
    v[k + 2] += Math.cos(t * 1.7 + ph) * dt * o.swirl;
  }
  v[k] += wind.x * o.wind * dt;
  v[k + 2] += wind.z * o.wind * dt;
  v[k + 1] -= o.grav * dt;
  v[k] *= dr;
  v[k + 1] *= dr;
  v[k + 2] *= dr;
  p[q] += v[k] * dt;
  p[q + 1] += v[k + 1] * dt;
  p[q + 2] += v[k + 2] * dt;
  if (p[q + 1] < top) {
    const floor = o.floor + ground(p[q], p[q + 2]);
    if (p[q + 1] < floor) {
      p[q + 1] = floor;
      v[k + 1] *= -0.25;
      v[k] *= 0.6;
      v[k + 2] *= 0.6;
    }
  }
  const u = 1 - ps.life[i] / ps.max[i];
  ps.alpha[i] = Math.max(0, o.peak * Math.min(1, u / o.fadeIn) * (1 - u));
  p[q + 3] = ps.alpha[i] > 0 ? ps.s0[i] * (1 + o.grow * u) : 0;
}

/** Moves the last live row into row i (a dead particle's). */
function removeRow(ps: Points, i: number): void {
  const j = --ps.live;
  if (i === j) return;
  ps.xyzs.copyWithin(i * 4, j * 4, j * 4 + 4);
  ps.vel.copyWithin(i * 3, j * 3, j * 3 + 3);
  ps.alpha[i] = ps.alpha[j];
  ps.life[i] = ps.life[j];
  ps.max[i] = ps.max[j];
  ps.s0[i] = ps.s0[j];
}

/** Advances every live particle, drops the dead; draws and uploads the live rows only. `t` = seconds (swirl phase).
 *  No allocations. */
export function stepPoints(
  ps: Points,
  dt: number,
  o: Required<Motion>,
  t: number,
  relief: Relief = FLAT,
  wind: WindVel = CALM,
): void {
  if (ps.pending?.count) ps.pending.flush(ps);
  if (!ps.live && !ps.sprite.visible) return;
  const dr = Math.exp(-o.drag * dt);
  const top = o.floor > NO_FLOOR ? o.floor + relief.span.hi : Number.NEGATIVE_INFINITY;
  const ground = relief.at;
  let i = 0;
  while (i < ps.live) {
    if (ps.life[i] <= 0) removeRow(ps, i);
    else stepOne(ps, i++, dt, dr, top, o, t, ground, wind);
  }
  const n = ps.live;
  ps.sprite.count = n;
  ps.sprite.visible = n > 0;
  uploadFirst(ps.attrs[0], n * 4);
  uploadFirst(ps.attrs[1], n);
}

/** Motion with defaults filled in. */
export const motion = (m: Motion): Required<Motion> => ({
  grav: 0,
  drag: 0,
  grow: 0,
  floor: -1e9,
  fadeIn: 0.1,
  peak: 1,
  swirl: 0,
  wind: 0,
  ...m,
});
