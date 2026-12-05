// Debris: a pool of tumbling chunks thrown out radially, bouncing on y = 0, in one InstancedMesh (one draw call).
import * as THREE from 'three/webgpu';

const _o = new THREE.Object3D();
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
  private next = 0;
  /** Seconds until every chunk is gone; then the mesh hides (no draw calls, no matrix uploads). */
  private busy = 0;

  /** `rng` in [0, 1); `grav`: m/s². */
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, rng: () => number, grav = 16) {
    this.rng = rng;
    this.grav = grav;
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.castShadow = true;
    // chunks fly anywhere; the instanced bounds would go stale
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    const V = THREE.Vector3;
    this.chunks = Array.from({ length: n }, () => ({ p: new V(), v: new V(), r: new V(), w: new V(), s: 0, life: 0 }));
  }

  /** `n` chunks from a 0.6 m ring around (x, y, z): out at 2..2+`spd` m/s, up at 4..11, sizes `s0`..`s1`. */
  burst(x: number, y: number, z: number, n: number, spd: number, s0: number, s1: number, life: number): void {
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const d = this.chunks[this.next] as Chunk;
      this.next = (this.next + 1) % this.chunks.length;
      const a = r() * Math.PI * 2;
      const sp = 2 + r() * spd;
      d.p.set(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6);
      d.v.set(Math.cos(a) * sp, 4 + r() * 7, Math.sin(a) * sp);
      d.r.set(r() * 6, r() * 6, r() * 6);
      d.w.set(r() * 10 - 5, r() * 10 - 5, r() * 10 - 5);
      d.s = s0 + r() * r() * (s1 - s0);
      d.life = life + r() * 2;
      this.busy = Math.max(this.busy, d.life + 1);
    }
    this.mesh.visible = true;
  }

  /** Moves, bounces and shrinks the live chunks. */
  step(dt: number): void {
    if (!this.mesh.visible) return;
    this.busy -= dt;
    if (this.busy < 0) {
      this.mesh.visible = false;
      return;
    }
    for (let i = 0; i < this.chunks.length; i++) {
      const d = this.chunks[i] as Chunk;
      if (d.life > 0) this.move(d, dt);
      else _o.scale.setScalar(0);
      _o.updateMatrix();
      this.mesh.setMatrixAt(i, _o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private move(d: Chunk, dt: number): void {
    d.life -= dt;
    d.v.y -= this.grav * dt;
    d.p.addScaledVector(d.v, dt);
    d.r.addScaledVector(d.w, dt);
    if (d.p.y < d.s * 0.5) {
      d.p.y = d.s * 0.5;
      d.v.y *= BOUNCE;
      d.v.x *= SKID;
      d.v.z *= SKID;
      d.w.multiplyScalar(SPIN_LOSS);
    }
    _o.position.copy(d.p);
    _o.rotation.set(d.r.x, d.r.y, d.r.z);
    _o.scale.setScalar(d.s * THREE.MathUtils.smoothstep(d.life, 0, FADE));
  }
}
