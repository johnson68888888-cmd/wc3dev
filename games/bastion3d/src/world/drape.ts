// A mesh that clings to the terrain: each vertex rides at its own height over the ground under it.
import type * as THREE from 'three/webgpu';
import { LAYOUT } from './grid.ts';
import { groundY } from './heights.ts';

/** Geometry in units of its horizontal scale (xz) and metres (y), re-laid where it stands. */
export class Drape {
  readonly geo: THREE.BufferGeometry;
  private readonly xyz: THREE.BufferAttribute;
  private readonly y0: Float32Array;
  private x = Number.NaN;
  private z = 0;
  private r = 0;
  private version = -1;

  constructor(geo: THREE.BufferGeometry) {
    this.geo = geo;
    this.xyz = geo.getAttribute('position') as THREE.BufferAttribute;
    this.y0 = Float32Array.from({ length: this.xyz.count }, (_, i) => this.xyz.getY(i));
  }

  /** Lays it round (x, z), drawn at that point's ground height with xz scale `r`. */
  lay(x: number, z: number, r: number): void {
    if (x === this.x && z === this.z && r === this.r && this.version === LAYOUT.mapVer) return;
    this.version = LAYOUT.mapVer;
    this.x = x;
    this.z = z;
    this.r = r;
    const a = this.xyz.array;
    const y = groundY(x, z);
    for (let i = 0; i < this.y0.length; i++) {
      const k = i * 3;
      a[k + 1] = this.y0[i] + groundY(x + a[k] * r, z + a[k + 2] * r) - y;
    }
    this.xyz.needsUpdate = true;
  }
}
