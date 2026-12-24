// Many of one solid piece in one draw: the leaves of the codex, and the court's floating gear and hats.
import { showInstances, uploadFirst } from '@wc3dev/render';
import * as T from 'three/webgpu';

export class Flock {
  readonly mesh: T.InstancedMesh;
  private readonly fire: T.InstancedBufferAttribute;
  private readonly max: number;
  private readonly piece = new T.Object3D();
  private n = 0;

  /** `ink` reads `aFire`: x heat. */
  constructor(geo: T.BufferGeometry, ink: T.Material, max: number, shadow = true) {
    this.max = max;
    this.fire = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    geo.setAttribute('aFire', this.fire);
    this.mesh = new T.InstancedMesh(geo, ink, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.piece.rotation.order = 'YXZ';
    showInstances(this.mesh, 0);
  }
  /** One at (x, y, z), its front turned to `yaw`, then pitched and rolled; `size` a scale, or one for each axis. */
  put(
    [x, y, z]: readonly number[],
    yaw: number,
    pitch: number,
    roll: number,
    size: number | readonly [number, number, number],
    heat: number,
  ): void {
    const { piece } = this;
    if (this.n >= this.max) return;
    if (typeof size === 'number') piece.scale.setScalar(size);
    else piece.scale.set(...size);
    if (piece.scale.y < 0.01) return;
    piece.position.set(x, y, z);
    piece.rotation.set(pitch, yaw, roll);
    piece.updateMatrix();
    piece.matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.fire.setXY(this.n++, heat, 0);
  }
  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.fire, this.n * 2);
    this.n = 0;
  }
}
