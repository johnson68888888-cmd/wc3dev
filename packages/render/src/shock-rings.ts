// ShockRings: a pool of expanding ground rings with a noisy band (slams, blasts), one mesh per ring.
import { length, positionGeometry, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { sstep } from './math.ts';
import { snoise } from './noise.ts';

interface ShockMat {
  mat: THREE.MeshBasicNodeMaterial;
  /** 0 at the start of the ring, 1 when it has faded */
  uT: THREE.UniformNode<'float', number>;
}
/** Noisy band for a unit disc in XZ; `inner` (0..1) sets where the band starts. */
function shockMat(color: THREE.Color, blending: THREE.Blending, inner: number): ShockMat {
  const uT = uniform(1);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending, fog: false });
  const p = positionGeometry.xz;
  const r = length(p);
  const n = snoise(vec3(p.mul(5), uT.mul(3)))
    .mul(0.5)
    .add(0.5);
  const band = smoothstep(uniform(inner), 0.93, r).mul(sstep(1, 0.94, r));
  // colour and inner edge as uniforms: rings of every look share one shader program
  mat.colorNode = vec4(uniform(color), band.mul(uT.oneMinus()).mul(n.mul(0.45).add(0.55)));
  return { mat, uT };
}

interface Ring extends ShockMat {
  m: THREE.Mesh;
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

/** Rings of one look; `fire` reuses the oldest. Add `.group` to the scene and call `step(dt)` each frame. */
export class ShockRings {
  readonly group = new THREE.Group();
  private readonly rings: Ring[];
  private next = 0;

  constructor(n: number, look: RingLook, segments = 96) {
    const color = new THREE.Color(...look.color);
    const geo = new THREE.CircleGeometry(1, segments).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: n }, () => {
      const r = { ...shockMat(color, look.blending, look.inner), t: 1, life: 1, size: 1 };
      const m = new THREE.Mesh(geo, r.mat);
      m.visible = false;
      m.renderOrder = 2;
      this.group.add(m);
      return { ...r, m };
    });
  }

  /** A ring centred at (x, y, z) growing to radius `size` over `life` seconds. */
  fire(x: number, y: number, z: number, size: number, life: number): void {
    const r = this.rings[this.next];
    this.next = (this.next + 1) % this.rings.length;
    r.t = 0;
    r.size = size;
    r.life = life;
    r.m.position.set(x, y, z);
    r.m.visible = true;
  }

  step(dt: number): void {
    for (const r of this.rings) {
      if (!r.m.visible) continue;
      r.t += dt / r.life;
      const e = 1 - (1 - Math.min(1, r.t)) ** 3;
      r.m.scale.setScalar(r.size * e + 0.3);
      r.uT.value = Math.min(1, r.t);
      if (r.t >= 1) r.m.visible = false;
    }
  }
}
