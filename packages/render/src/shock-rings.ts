// ShockRings: a pool of expanding ground rings with a noisy band (slams, blasts), one instanced draw per look.
import { instancedDynamicBufferAttribute, length, positionGeometry, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { setInstance, showInstances, uploadFirst } from './instance.ts';
import { sstep } from './math.ts';
import { snoise } from './noise.ts';
import { oneBlend } from './one-blend.ts';

/** Noisy band for a unit disc in XZ; `inner` (0..1) sets where the band starts; `ts`: per-instance progress, 0 at
 *  the start of the ring, 1 when it has faded. */
function shockMat(look: RingLook, ts: THREE.InstancedBufferAttribute): THREE.MeshBasicNodeMaterial {
  const t = instancedDynamicBufferAttribute<'float'>(ts, 'float');
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  oneBlend(mat, look.blending);
  const p = positionGeometry.xz;
  const r = length(p);
  const n = snoise(vec3(p.mul(5), t.mul(3)))
    .mul(0.5)
    .add(0.5);
  const band = smoothstep(uniform(look.inner), 0.93, r).mul(sstep(1, 0.94, r));
  // colour and inner edge as uniforms: rings of every look share one shader program
  mat.colorNode = vec4(uniform(new THREE.Color(...look.color)), band.mul(t.oneMinus()).mul(n.mul(0.45).add(0.55)));
  return mat;
}

interface Ring {
  x: number;
  y: number;
  z: number;
  /** 0 when fired, 1 when faded */
  t: number;
  life: number;
  size: number;
}
/** A ring look: colour (may exceed 1 for bloom), blending, and where the band starts (0..1, so 1 - inner is its
 * width). Shared looks: HOT_RING, DUST_RING. */
export interface RingLook {
  readonly color: readonly [number, number, number];
  readonly blending: THREE.Blending;
  readonly inner: number;
}

/** Rings of one look; `fire` reuses the oldest. Add `.mesh` to the scene and call `step(dt)` each frame. */
export class ShockRings {
  readonly mesh: THREE.InstancedMesh;
  private readonly rings: Ring[];
  private readonly ts: THREE.InstancedBufferAttribute;
  private next = 0;
  private fired = false;

  constructor(n: number, look: RingLook, segments = 96) {
    const geo = new THREE.CircleGeometry(1, segments).rotateX(-Math.PI / 2);
    this.ts = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.mesh = new THREE.InstancedMesh(geo, shockMat(look, this.ts), n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    showInstances(this.mesh, 0);
    this.rings = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, t: 1, life: 1, size: 1 }));
  }

  /** A ring centred at (x, y, z) growing to radius `size` over `life` seconds. */
  fire(x: number, y: number, z: number, size: number, life: number): void {
    const r = this.rings[this.next];
    this.next = (this.next + 1) % this.rings.length;
    r.x = x;
    r.y = y;
    r.z = z;
    r.t = 0;
    r.size = size;
    r.life = life;
    this.fired = true;
  }

  clear(): void {
    for (const ring of this.rings) ring.t = 1;
    this.next = 0;
    this.fired = false;
    showInstances(this.mesh, 0);
  }

  /** Advances the rings and draws the live ones. */
  step(dt: number): void {
    if (!this.fired && !this.mesh.visible) return;
    this.fired = false;
    const ts = this.ts.array as Float32Array;
    let k = 0;
    for (const r of this.rings) {
      if (r.t >= 1) continue;
      r.t += dt / r.life;
      if (r.t >= 1) continue;
      const e = 1 - (1 - r.t) ** 3;
      setInstance(this.mesh, k, r.x, r.y, r.z, 0, r.size * e + 0.3);
      ts[k++] = r.t;
    }
    showInstances(this.mesh, k);
    uploadFirst(this.ts, k);
  }
}
