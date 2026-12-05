// Instanced crowd: one mesh per figure geometry; the GPU poses and places each instance from aXf / aAnim / aTint.
import { SHADOW_LAYER } from '@wc3dev/render';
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

/**
 * One crowd mesh (add `group` to the scene); push() per visible member between begin() and end() each frame.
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
    this.geo = new THREE.InstancedBufferGeometry().copy(geo as THREE.InstancedBufferGeometry);
    this.geo.instanceCount = 0;
    this.attrs = ['aXf', 'aAnim', 'aTint'].map((k) => inst(this.geo, k, max));
    [this.xf, this.an, this.tn] = this.attrs.map((a) => a.array as Float32Array);
    this.mesh = crowdMesh(this.group, this.geo, mat, shadow === true);
    this.max = max;
    if (typeof shadow === 'boolean') return;
    const pg = new THREE.InstancedBufferGeometry().copy(shadow as THREE.InstancedBufferGeometry);
    for (const a of ['aXf', 'aAnim', 'aTint']) pg.setAttribute(a, this.geo.getAttribute(a));
    this.proxy = crowdMesh(this.group, pg, mat, true);
    this.proxy.layers.set(SHADOW_LAYER);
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
    const o = this.n++ * 4;
    this.xf[o] = x;
    this.xf[o + 1] = y;
    this.xf[o + 2] = z;
    this.xf[o + 3] = yaw;
    this.an[o] = ph;
    this.an[o + 1] = mode;
    this.an[o + 2] = mt;
    this.an[o + 3] = vr;
    this.tn[o] = r;
    this.tn[o + 1] = g;
    this.tn[o + 2] = b;
    this.tn[o + 3] = s;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.proxy) {
      (this.proxy.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
      this.proxy.visible = this.n > 0;
    }
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
}
