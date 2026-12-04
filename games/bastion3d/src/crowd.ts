// Instanced crowd: one InstancedMesh per figure geometry with per-instance matrix, animation and tint attributes.
import * as THREE from 'three';
import { scene } from './render.js';

/** One instanced mesh of a crowd figure; push() per visible member between begin() and end() each frame. */
export class Crowd {
  readonly geo: THREE.BufferGeometry;
  readonly anim: THREE.InstancedBufferAttribute;
  readonly mesh: THREE.InstancedMesh;
  readonly max: number;
  n = 0;
  private readonly m: Float32Array;
  private readonly a: Float32Array;
  private readonly c: Float32Array;
  private readonly color: THREE.InstancedBufferAttribute;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, max: number) {
    this.geo = geo.clone();
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aAnim', this.anim);
    const im = new THREE.InstancedMesh(this.geo, mat, max);
    this.mesh = im;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.color = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    this.color.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = this.color;
    im.customDepthMaterial = mat.userData.depth;
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.count = 0;
    scene.add(im);
    this.max = max;
    this.m = im.instanceMatrix.array as Float32Array;
    this.a = this.anim.array as Float32Array;
    this.c = this.color.array as Float32Array;
  }
  begin(): void {
    this.n = 0;
  }
  /** Position, yaw, scale, anim phase / mode / mode time / variation, tint. */
  push(
    x: number,
    y: number,
    z: number,
    yaw: number,
    s: number,
    ph: number,
    mode: number,
    mt: number,
    vr: number,
    r: number,
    g: number,
    b: number,
  ): void {
    if (this.n >= this.max) return;
    const i = this.n++,
      o = i * 16,
      m = this.m,
      c = Math.cos(yaw) * s,
      sn = Math.sin(yaw) * s;
    m[o] = c;
    m[o + 1] = 0;
    m[o + 2] = -sn;
    m[o + 3] = 0;
    m[o + 4] = 0;
    m[o + 5] = s;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = sn;
    m[o + 9] = 0;
    m[o + 10] = c;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
    const a = i * 4;
    this.a[a] = ph;
    this.a[a + 1] = mode;
    this.a[a + 2] = mt;
    this.a[a + 3] = vr;
    const k = i * 3;
    this.c[k] = r;
    this.c[k + 1] = g;
    this.c[k + 2] = b;
  }
  end(): void {
    const im = this.mesh;
    im.count = this.n;
    im.instanceMatrix.clearUpdateRanges();
    im.instanceMatrix.addUpdateRange(0, this.n * 16);
    im.instanceMatrix.needsUpdate = true;
    this.anim.clearUpdateRanges();
    this.anim.addUpdateRange(0, this.n * 4);
    this.anim.needsUpdate = true;
    this.color.clearUpdateRanges();
    this.color.addUpdateRange(0, this.n * 3);
    this.color.needsUpdate = true;
  }
}
