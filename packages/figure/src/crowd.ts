// Instanced crowd: one mesh per figure; the GPU poses each instance from one interleaved buffer (6 buffers <= 8).
import { instancedGeo } from '@wc3dev/procgeo';
import { SHADOW_LAYER, uploadFirst } from '@wc3dev/render';
import * as THREE from 'three/webgpu';

const ATTRS = ['aXf', 'aAnim', 'aTint', 'aBlend'] as const;
const STRIDE = 16;

function attachInterleaved(geo: THREE.InstancedBufferGeometry, buf: THREE.InstancedInterleavedBuffer): void {
  for (let i = 0; i < ATTRS.length; i++) {
    geo.setAttribute(ATTRS[i], new THREE.InterleavedBufferAttribute(buf, 4, i * 4));
  }
}

function crowdMesh(
  parent: THREE.Group,
  geo: THREE.InstancedBufferGeometry,
  mat: THREE.Material,
  cast: boolean,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.visible = false;
  parent.add(m);
  return m;
}

/** Crowd options: `shadow` false casts no shadow (shadowFrom() can add a coarse caster later). */
export interface CrowdOpts {
  shadow?: boolean;
}

/** One crowd member: position, yaw, scale, anim phase / mode / mode time / variation, tint, and 4 blend floats. */
export interface CrowdMember {
  x: number;
  y: number;
  z: number;
  yaw: number;
  s: number;
  ph: number;
  mode: number;
  mt: number;
  vr: number;
  r: number;
  g: number;
  b: number;
  b0: number;
  b1: number;
  b2: number;
  b3: number;
}

/**
 * One crowd mesh (add `group` to the scene); each frame, fill `next` and add() per visible member between begin() and
 * end().
 * Its material places the instances from the `aXf`, `aAnim`, `aTint` and `aBlend` instance attributes.
 */
export class Crowd {
  readonly group = new THREE.Group();
  readonly geo: THREE.InstancedBufferGeometry;
  readonly mesh: THREE.Mesh;
  readonly max: number;
  n = 0;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly data: Float32Array;
  private proxy: THREE.Mesh | null = null;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, max: number, { shadow = true }: CrowdOpts = {}) {
    this.geo = instancedGeo(geo);
    // one interleaved buffer for all 4 vec4 instance attributes: 6 total vertex buffers (WebGPU limit = 8), 1 upload
    this.data = new Float32Array(max * STRIDE);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    attachInterleaved(this.geo, this.buf);
    this.mesh = crowdMesh(this.group, this.geo, mat, shadow);
    this.max = max;
  }
  /** Casts shadows from a shadow-only mesh on SHADOW_LAYER that draws `index` with the current material and
   *  shares the instance data. */
  shadowFrom(index: THREE.BufferAttribute): void {
    if (this.proxy) {
      this.proxy.geometry.setIndex(index);
      return;
    }
    const g = new THREE.InstancedBufferGeometry();
    g.instanceCount = this.geo.instanceCount; // the default, Infinity, makes a WebGPU draw throw during warm-up
    for (const [name, a] of Object.entries(this.geo.attributes)) g.setAttribute(name, a);
    g.setIndex(index);
    this.proxy = crowdMesh(this.group, g, this.mesh.material as THREE.Material, true);
    this.proxy.layers.set(SHADOW_LAYER);
    this.mesh.castShadow = false;
  }
  /** Shared instances use a second index for a cheaper shadow pass. */
  get caster(): THREE.Mesh | null {
    return this.proxy;
  }
  begin(): void {
    this.n = 0;
  }
  /**
   * The next member: set its fields, then add(). Field stores of doubles do not allocate; doubles passed as
   * arguments to a call that is not inlined would (one heap number each, a dozen per member per frame).
   */
  readonly next: CrowdMember = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    s: 1,
    ph: 0,
    mode: 0,
    mt: 0,
    vr: 0,
    r: 1,
    g: 1,
    b: 1,
    b0: 0,
    b1: 0,
    b2: 0,
    b3: 0,
  };
  /** Appends `next` or a paired crowd's member (dropped past max). */
  add(m: CrowdMember = this.next): void {
    if (this.n >= this.max) return;
    const o = this.n++ * STRIDE;
    const d = this.data;
    d[o] = m.x;
    d[o + 1] = m.y;
    d[o + 2] = m.z;
    d[o + 3] = m.yaw;
    d[o + 4] = m.ph;
    d[o + 5] = m.mode;
    d[o + 6] = m.mt;
    d[o + 7] = m.vr;
    d[o + 8] = m.r;
    d[o + 9] = m.g;
    d[o + 10] = m.b;
    d[o + 11] = m.s;
    d[o + 12] = m.b0;
    d[o + 13] = m.b1;
    d[o + 14] = m.b2;
    d[o + 15] = m.b3;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.proxy) {
      (this.proxy.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
      this.proxy.visible = this.n > 0;
    }
    uploadFirst(this.buf, this.n * STRIDE);
  }
}
