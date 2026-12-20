// Canyon rock thrown up by the spells: Tripo schist in one instanced draw. Each piece carries its own heat, so slabs
// glow in their seams when they break through and go dark as they cool; a falling bolide burns on its leading face.
import { fbm, showInstances, sstep, uploadFirst, voronoiEdge } from '@wc3dev/render';
import { attribute, max, mix, normalWorld, positionGeometry, smoothstep, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { prop } from '../render/prop.ts';
import { blaze } from './caldera-ink.ts';

const MAX = 260;

export class CalderaRock {
  readonly mesh: T.InstancedMesh;
  /** Where the bolides are falling, unit world vector. */
  readonly fall = uniform(new T.Vector3(0, -1, 0));
  private readonly heat = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  private readonly piece = new T.Object3D();
  private n = 0;

  constructor() {
    const { geo, mat } = prop('schist', 1);
    geo.setAttribute('aHeat', this.heat);
    this.mesh = new T.InstancedMesh(geo, this.skin(mat), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.piece.rotation.order = 'YXZ';
  }

  private skin(src: T.MeshStandardMaterial): T.MeshStandardNodeMaterial {
    const mat = new T.MeshStandardNodeMaterial();
    mat.map = src.map;
    mat.normalMap = src.normalMap;
    mat.roughness = 0.94;
    mat.flatShading = true; // fresh breaks have hard edges
    mat.color.copy(src.color).multiplyScalar(0.62);
    const heat = attribute<'float'>('aHeat', 'float');
    const p = positionGeometry.mul(2.1);
    const rough = fbm(p.mul(2.1));
    const seam = voronoiEdge(p.xy.add(p.z.mul(0.63)).add(rough.mul(0.5)));
    const crack = sstep(0.07, 0, seam)
      .mul(smoothstep(-0.1, 0.3, rough.add(heat.mul(0.3)).sub(0.2)))
      .mul(smoothstep(0.05, 0.6, heat));
    const face = smoothstep(-0.25, 0.95, normalWorld.dot(this.fall)).mul(smoothstep(1, 2, heat));
    // the melt under a slab lights whatever faces down to it
    const under = smoothstep(0.35, -0.7, normalWorld.y).mul(heat.min(1)).mul(0.3);
    const k = mix(max(crack.mul(heat.min(1)).mul(0.85), under), rough.mul(0.35).add(0.78), face);
    mat.emissiveNode = blaze(k)
      .mul(smoothstep(0.02, 0.25, k))
      .mul(1.5);
    return mat;
  }

  /** A piece at world (x, y, z): size along its own axes, turned, pitched and rolled; `heat` 0..1, up to 2 burning. */
  push(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    yaw: number,
    pitch: number,
    roll: number,
    heat: number,
  ): void {
    if (this.n >= MAX || sx <= 0.01) return;
    const { piece } = this;
    piece.position.set(x, y, z);
    piece.scale.set(sx, sy, sz);
    piece.rotation.set(pitch, yaw, roll);
    piece.updateMatrix();
    piece.matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.heat.setX(this.n++, heat);
  }

  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.heat, this.n);
    this.n = 0;
  }
}
