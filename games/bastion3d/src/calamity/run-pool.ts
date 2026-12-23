// Instances asked for anew each frame, each with four numbers of its own for the material to read as `aRun`; and the
// crescent that swords and claws throw.
import { showInstances, uploadFirst } from '@wc3dev/render';
import * as T from 'three/webgpu';

export class RunPool {
  readonly mesh: T.InstancedMesh;
  private readonly run?: T.InstancedBufferAttribute;
  private n = 0;
  private readonly max: number;
  constructor(geo: T.BufferGeometry, ink: T.Material, max: number, runs: boolean) {
    this.max = max;
    if (runs) {
      this.run = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      geo.setAttribute('aRun', this.run);
    }
    this.mesh = new T.InstancedMesh(geo, ink, max);
    this.mesh.frustumCulled = false;
    showInstances(this.mesh, 0);
  }
  put(m: T.Matrix4, a = 0, b = 0, c = 0, d = 0): void {
    if (this.n >= this.max) return;
    m.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.run?.setXYZW(this.n, a, b, c, d);
    this.n++;
  }
  end(): void {
    showInstances(this.mesh, this.n);
    if (this.run) uploadFirst(this.run, this.n * 4);
    this.n = 0;
  }
}
/** Its edge an arc of 1 m radius whose foremost point is the origin, looking along +z; domed, so it is seen from the
 *  side too. */
export function crescent(): T.BufferGeometry {
  const [along, across] = [48, 8];
  const geo = new T.PlaneGeometry(1, 1, along, across);
  const [at, uv] = [geo.getAttribute('position'), geo.getAttribute('uv')];
  for (let i = 0; i < at.count; i++) {
    const [u, v] = [uv.getX(i) * 2 - 1, uv.getY(i)];
    const turn = u * 1.25;
    const r = 1 - 0.46 * (1 - v) * (1 - u * u);
    at.setXYZ(i, Math.sin(turn) * r, 0.16 * (1 - v) * v * 4 * (1 - u * u), Math.cos(turn) * r - 1);
  }
  return geo;
}
