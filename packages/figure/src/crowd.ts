// Instanced crowd: one mesh per figure geometry; the GPU poses and places each instance from aXf / aAnim / aTint.
import { instancedGeo } from '@wc3dev/procgeo';
import { SHADOW_LAYER, uploadFirst } from '@wc3dev/render';
import * as THREE from 'three/webgpu';

/** Per-instance attribute with a write view; only the used range is uploaded. */
function inst(geo: THREE.InstancedBufferGeometry, name: string, max: number): THREE.InstancedBufferAttribute {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute(name, a);
  return a;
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

/** Crowd options: `shadow` false: casts no shadow; a geometry: casts with that (coarser) geometry from a
 *  shadow-only mesh on SHADOW_LAYER that shares the instance data. */
export interface CrowdOpts {
  shadow?: THREE.BufferGeometry | boolean;
}

/** One crowd member: position, yaw, scale, anim phase / mode / mode time / variation, tint. */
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
}

/**
 * One crowd mesh (add `group` to the scene); each frame, fill `next` and add() per visible member between begin() and
 * end().
 * Its material places the instances: `crowdPosition` for `positionNode`.
 */
export class Crowd {
  readonly group = new THREE.Group();
  readonly geo: THREE.InstancedBufferGeometry;
  readonly mesh: THREE.Mesh;
  readonly max: number;
  n = 0;
  private readonly attrs: THREE.InstancedBufferAttribute[];
  private readonly xf: Float32Array;
  private readonly an: Float32Array;
  private readonly tn: Float32Array;
  private readonly proxy: THREE.Mesh | null = null;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, max: number, { shadow = true }: CrowdOpts = {}) {
    this.geo = instancedGeo(geo);
    this.attrs = ['aXf', 'aAnim', 'aTint'].map((k) => inst(this.geo, k, max));
    [this.xf, this.an, this.tn] = this.attrs.map((a) => a.array as Float32Array);
    this.mesh = crowdMesh(this.group, this.geo, mat, shadow === true);
    this.max = max;
    if (typeof shadow === 'boolean') return;
    const pg = instancedGeo(shadow);
    for (const a of ['aXf', 'aAnim', 'aTint']) pg.setAttribute(a, this.geo.getAttribute(a));
    this.proxy = crowdMesh(this.group, pg, mat, true);
    this.proxy.layers.set(SHADOW_LAYER);
  }
  begin(): void {
    this.n = 0;
  }
  /**
   * The next member: set its fields, then add(). Field stores of doubles do not allocate; doubles passed as
   * arguments to a call that is not inlined would (one heap number each, a dozen per member per frame).
   */
  readonly next: CrowdMember = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ph: 0, mode: 0, mt: 0, vr: 0, r: 1, g: 1, b: 1 };
  /** Appends `next` (dropped past max). */
  add(): void {
    if (this.n >= this.max) return;
    const m = this.next;
    const o = this.n++ * 4;
    const { xf, an, tn } = this;
    xf[o] = m.x;
    xf[o + 1] = m.y;
    xf[o + 2] = m.z;
    xf[o + 3] = m.yaw;
    an[o] = m.ph;
    an[o + 1] = m.mode;
    an[o + 2] = m.mt;
    an[o + 3] = m.vr;
    tn[o] = m.r;
    tn[o + 1] = m.g;
    tn[o + 2] = m.b;
    tn[o + 3] = m.s;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.proxy) {
      (this.proxy.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
      this.proxy.visible = this.n > 0;
    }
    for (const a of this.attrs) uploadFirst(a, this.n * 4);
  }
}
