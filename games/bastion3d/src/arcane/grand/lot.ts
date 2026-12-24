// Many of one great piece in one draw, each with four numbers of its own (`aLot`): cards, seals, cuts, shafts of light.
import { showInstances, uploadFirst } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { UP } from '../../sky/relic-shape.ts';

export type Sizes = number | readonly [number, number, number];
export type Own = readonly [number, number?, number?, number?];
export class Lot {
  readonly mesh: T.InstancedMesh;
  private readonly own: T.InstancedBufferAttribute;
  private readonly piece = new T.Object3D();
  private readonly way = new T.Vector3();
  private readonly spun = new T.Quaternion();
  private n = 0;

  /** `order`: where it is drawn among the lights; none for a solid thing, which throws a shadow. */
  constructor(geo: T.BufferGeometry, ink: T.Material, max: number, order?: number) {
    this.own = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    geo.setAttribute('aLot', this.own);
    this.mesh = new T.InstancedMesh(geo, ink, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = order === undefined;
    if (order !== undefined) this.mesh.renderOrder = order;
    this.piece.rotation.order = 'YXZ';
    showInstances(this.mesh, 0);
  }
  /** At `p`, its front turned to `yaw`, then pitched and rolled. */
  put(p: readonly number[], yaw: number, pitch: number, roll: number, size: Sizes, own: Own): void {
    this.piece.rotation.set(pitch, yaw, roll);
    this.add(p, size, own);
  }
  /** At `p`, its height along `way`, turned `spin` about it. */
  along(p: readonly number[], way: readonly number[], spin: number, size: Sizes, own: Own): void {
    this.way.set(way[0], way[1], way[2]).normalize();
    this.piece.quaternion.setFromUnitVectors(UP, this.way).multiply(this.spun.setFromAxisAngle(UP, spin));
    this.add(p, size, own);
  }
  private add(p: readonly number[], size: Sizes, [a, b = 0, c = 0, d = 0]: Own): void {
    const { piece } = this;
    if (this.n >= this.own.count) return;
    if (typeof size === 'number') piece.scale.setScalar(size);
    else piece.scale.set(...size);
    if (Math.min(Math.abs(piece.scale.x), Math.abs(piece.scale.y)) < 0.01) return;
    piece.position.set(p[0], p[1], p[2]);
    piece.updateMatrix();
    piece.matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.own.setXYZW(this.n++, a, b, c, d);
  }
  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.own, this.n * 4);
    this.n = 0;
  }
}
