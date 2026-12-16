// Debris: a pool of tumbling chunks thrown out radially, bouncing on the ground (y = 0 unless given), in one
// InstancedMesh (one draw call).
import * as THREE from 'three/webgpu';
import { showInstances } from './instance.ts';
import type { Ground } from './particles.ts';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const BOUNCE = -0.3;
const SKID = 0.55;
const SPIN_LOSS = 0.6;
/** Seconds of shrinking before a chunk vanishes. */
const FADE = 1.5;

interface Chunk {
  p: THREE.Vector3;
  v: THREE.Vector3;
  r: THREE.Vector3;
  w: THREE.Vector3;
  s: number;
  life: number;
}

/** Throw bursts with `burst`, call `step(dt)` each frame. The oldest chunks are reused when the pool is full. */
export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private readonly chunks: Chunk[];
  private readonly rng: () => number;
  private readonly grav: number;
  private readonly ground: Ground;
  private next = 0;
  /** Seconds until every chunk is gone; then `step` does nothing (the mesh is hidden, nothing uploads). */
  private busy = 0;

  /** `rng` in [0, 1); `grav`: m/s²; chunks bounce on `ground`. */
  constructor(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    n: number,
    rng: () => number,
    grav = 16,
    ground: Ground = () => 0,
  ) {
    this.rng = rng;
    this.grav = grav;
    this.ground = ground;
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    // chunks fly anywhere; the instanced bounds would go stale
    this.mesh.frustumCulled = false;
    showInstances(this.mesh, 0);
    const V = THREE.Vector3;
    this.chunks = Array.from({ length: n }, () => ({ p: new V(), v: new V(), r: new V(), w: new V(), s: 0, life: 0 }));
  }

  /** `n` chunks from a 0.6 m ring around (x, y, z): out at 2..2+`spd` m/s, up at 4..11, sizes `s0`..`s1`. */
  burst(x: number, y: number, z: number, n: number, spd: number, s0: number, s1: number, life: number): void {
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const d = this.chunks[this.next];
      this.next = (this.next + 1) % this.chunks.length;
      const a = r() * Math.PI * 2;
      const sp = 2 + r() * spd;
      d.p.set(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6);
      d.v.set(Math.cos(a) * sp, 4 + r() * 7, Math.sin(a) * sp);
      d.r.set(r() * 6, r() * 6, r() * 6);
      d.w.set(r() * 10 - 5, r() * 10 - 5, r() * 10 - 5);
      d.s = s0 + r() * r() * (s1 - s0);
      d.life = life + r() * 2;
      this.busy = Math.max(this.busy, d.life);
    }
  }

  /** Moves, bounces and shrinks the live chunks; draws only those (packed into the first instances). */
  step(dt: number): void {
    if (this.busy <= 0) return;
    this.busy -= dt;
    const out = this.mesh.instanceMatrix.array as Float32Array;
    let k = 0;
    for (const d of this.chunks) {
      if (d.life <= 0) continue;
      this.move(d, dt);
      if (d.life <= 0) continue;
      _q.setFromEuler(_e.set(d.r.x, d.r.y, d.r.z));
      _m.compose(d.p, _q, _s.setScalar(d.s * THREE.MathUtils.smoothstep(d.life, 0, FADE)));
      _m.toArray(out, k++ * 16);
    }
    showInstances(this.mesh, k);
  }

  clear(): void {
    for (const d of this.chunks) d.life = 0;
    this.next = this.busy = 0;
    showInstances(this.mesh, 0);
  }

  private move(d: Chunk, dt: number): void {
    d.life -= dt;
    d.v.y -= this.grav * dt;
    d.p.addScaledVector(d.v, dt);
    d.r.addScaledVector(d.w, dt);
    const floor = this.ground(d.p.x, d.p.z) + d.s * 0.5;
    if (d.p.y < floor) {
      d.p.y = floor;
      d.v.y *= BOUNCE;
      d.v.x *= SKID;
      d.v.z *= SKID;
      d.w.multiplyScalar(SPIN_LOSS);
    }
  }
}
