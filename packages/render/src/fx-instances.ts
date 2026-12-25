// FxInstances: pool of short-lived instanced effect meshes (streaks, discs, beams) moving in lines, one draw.
import { attribute } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { fxRandom } from './fx-random.ts';
import { aimMatrix, showInstances, uploadFirst } from './instance.ts';

/** Per-instance shader inputs: `t` 0 when fired, 1 at the end of its life; `seed` a random number in [0, 1). */
export interface FxIn {
  t: THREE.Node<'float'>;
  seed: THREE.Node<'float'>;
}

/** The inputs of every pool: each reads them from its own geometry, so pools with one material look share a shader. */
const LIVE = 'aFx';
const live = attribute<'vec2'>(LIVE, 'vec2');
const INPUTS: FxIn = { t: live.x, seed: live.y };

// slot layout: position, velocity, aim direction, scale, age, life, seed
const P = 0;
const V = 3;
const D = 6;
const S = 9;
const AGE = 12;
const LIFE = 13;
const SEED = 14;
const STRIDE = 15;

/** One shot of an FxInstances pool: where, which way its +z points, scale per axis, motion and life. */
export interface FxShot {
  x: number;
  y: number;
  z: number;
  /** +z of the geometry turns toward (dx, dy, dz) (+y up, as Object3D.lookAt) */
  dx: number;
  dy: number;
  dz: number;
  sx: number;
  sy: number;
  sz: number;
  life: number;
  vx?: number;
  vy?: number;
  vz?: number;
}

/** Scale multipliers per axis over life: writes k[0..2] (preset to 1) for progress t. */
export type FxShape = (t: number, k: Float32Array) => void;
const K = new Float32Array(3);

/** Instances of one geometry and material; `fire` reuses the oldest slot. Add `.mesh` and call `step(dt)`. */
export class FxInstances {
  readonly mesh: THREE.InstancedMesh;
  private readonly s: Float32Array;
  readonly ts: THREE.InstancedBufferAttribute;
  private next = 0;
  private live = 0;
  private readonly shape: FxShape | undefined;

  /** `mat` builds the material from the per-instance inputs (one call, one shader program). */
  /** `shape`: optional growth of every instance over its life (CPU side, so it applies before the instance matrix). */
  constructor(geo: THREE.BufferGeometry, mat: (i: FxIn) => THREE.Material, n: number, shape?: FxShape) {
    this.shape = shape;
    this.s = new Float32Array(n * STRIDE);
    // every slot starts spent: age = life = 1
    for (let i = 0; i < n; i++) this.s.fill(1, i * STRIDE + AGE, i * STRIDE + LIFE + 1);
    this.ts = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    // another pool draws the same geometry
    const own = geo.hasAttribute(LIVE) ? geo.clone() : geo;
    this.mesh = new THREE.InstancedMesh(own.setAttribute(LIVE, this.ts), mat(INPUTS), n);
    this.mesh.frustumCulled = false;
    showInstances(this.mesh, 0);
  }

  /** Starts one instance; returns its seed. */
  fire(o: FxShot, seed = fxRandom()): number {
    const b = this.next * STRIDE;
    this.next = (this.next + 1) % (this.s.length / STRIDE);
    const s = this.s;
    put3(s, b + P, o.x, o.y, o.z);
    put3(s, b + V, o.vx ?? 0, o.vy ?? 0, o.vz ?? 0);
    put3(s, b + D, o.dx, o.dy, o.dz);
    put3(s, b + S, o.sx, o.sy, o.sz);
    s[b + AGE] = 0;
    s[b + LIFE] = o.life;
    s[b + SEED] = seed;
    this.live++;
    return seed;
  }

  /** Ends every instance at once (new game). */
  clear(): void {
    for (let i = AGE; i < this.s.length; i += STRIDE) this.s[i] = this.s[i - AGE + LIFE];
    this.step(0);
  }

  /** Ages and moves the instances, draws the live ones. */
  step(dt: number): void {
    if (this.live === 0 && !this.mesh.visible) return;
    const s = this.s;
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const ts = this.ts.array as Float32Array;
    let k = 0;
    for (let b = 0; b < s.length; b += STRIDE) {
      if (s[b + AGE] >= s[b + LIFE]) continue;
      s[b + AGE] += dt;
      const t = s[b + AGE] / s[b + LIFE];
      if (t >= 1) continue;
      for (let j = 0; j < 3; j++) s[b + P + j] += s[b + V + j] * dt;
      K.fill(1);
      this.shape?.(t, K);
      writeMatrix(m, k * 16, s, b);
      ts[k * 2] = t;
      ts[k * 2 + 1] = s[b + SEED];
      k++;
    }
    this.live = k;
    showInstances(this.mesh, k);
    uploadFirst(this.ts, k * this.ts.itemSize);
  }
}

function put3(s: Float32Array, i: number, a: number, b: number, c: number): void {
  s[i] = a;
  s[i + 1] = b;
  s[i + 2] = c;
}

/** Aimed matrix of slot b, then each basis column scaled by the slot's (sx, sy, sz) × K. */
function writeMatrix(m: Float32Array, o: number, s: Float32Array, b: number): void {
  aimMatrix(m, o, s[b + P], s[b + P + 1], s[b + P + 2], s[b + D], s[b + D + 1], s[b + D + 2]);
  for (let c = 0; c < 3; c++) {
    const k = s[b + S + c] * K[c];
    m[o + c * 4] *= k;
    m[o + c * 4 + 1] *= k;
    m[o + c * 4 + 2] *= k;
  }
}
