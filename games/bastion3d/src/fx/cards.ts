// Camera-facing cards for capped effect pools: one instanced draw per layer, refilled every frame from cast ages.
// `aSeed` holds the piece's seed and its age or heat, `aTint` a colour when the layer wants one.
import { showInstances, uploadFirst } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';

const right = new T.Vector3();
const up = new T.Vector3();
const axis = new T.Vector3();
const view = new T.Vector3();

/** Once a frame before the pools are filled. */
export function faceCamera(): void {
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  up.setFromMatrixColumn(camera.matrixWorld, 1);
}

/** Column-major card: x axis `a` × w, y axis `b` × h, at (x, y, z). */
function write(
  m: T.TypedArray,
  o: number,
  x: number,
  y: number,
  z: number,
  a: T.Vector3,
  w: number,
  b: T.Vector3,
  h: number,
): void {
  m[o] = a.x * w;
  m[o + 1] = a.y * w;
  m[o + 2] = a.z * w;
  m[o + 4] = b.x * h;
  m[o + 5] = b.y * h;
  m[o + 6] = b.z * h;
  m[o + 10] = 1;
  m[o + 12] = x;
  m[o + 13] = y;
  m[o + 14] = z;
  m[o + 15] = 1;
}

export class CardPool {
  readonly mesh: T.InstancedMesh;
  private readonly seeds: T.InstancedBufferAttribute;
  private readonly tints: T.InstancedBufferAttribute;
  private n = 0;

  /** `standing` cards start at their foot and grow upwards; the others are centred. `cuts`: spans along each side, for
   *  cards that bend. */
  constructor(mat: T.Material, max: number, order: number, standing: boolean, cuts = 1) {
    const geo = new T.PlaneGeometry(1, 1, cuts, cuts);
    if (standing) geo.translate(0, 0.5, 0);
    this.seeds = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.tints = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    geo.setAttribute('aSeed', this.seeds).setAttribute('aTint', this.tints);
    this.mesh = new T.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    showInstances(this.mesh, 0);
  }

  /** Colour of the pieces pushed next, for layers that read `aTint`. */
  private r = 0;
  private g = 0;
  private b = 0;
  tint(r: number, g: number, b: number): this {
    this.r = r;
    this.g = g;
    this.b = b;
    return this;
  }

  /** Next matrix offset, or -1 when the pool is full. */
  private next(seed: number, age: number): number {
    if (this.n >= this.seeds.count) return -1;
    this.seeds.setXY(this.n, seed, age);
    this.tints.setXYZ(this.n, this.r, this.g, this.b);
    return this.n++ * 16;
  }

  /** On (x, y, z) along the unit vector `dir`, turned about it to face the camera. */
  along(x: number, y: number, z: number, w: number, h: number, dir: T.Vector3, seed: number, age: number): void {
    const o = this.next(seed, age);
    if (o < 0) return;
    view.set(camera.position.x - x, camera.position.y - y, camera.position.z - z);
    view.crossVectors(dir, view).normalize();
    write(this.mesh.instanceMatrix.array, o, x, y, z, view, w, dir, h);
  }

  /** Upright on (x, y, z), leaning `lean` of the way into view. */
  stand(x: number, y: number, z: number, w: number, h: number, lean: number, seed: number, age: number): void {
    axis.set(up.x * lean, 1 + up.y * lean, up.z * lean).normalize();
    this.along(x, y, z, w, h, axis, seed, age);
  }

  /** Flat to the screen. */
  face(x: number, y: number, z: number, w: number, h: number, seed: number, age: number): void {
    const o = this.next(seed, age);
    if (o >= 0) write(this.mesh.instanceMatrix.array, o, x, y, z, right, w, up, h);
  }

  /** Flat on the ground, turned by `turn`. */
  lay(x: number, y: number, z: number, size: number, turn: number, seed: number, age: number): void {
    const o = this.next(seed, age);
    if (o < 0) return;
    axis.set(Math.cos(turn), 0, Math.sin(turn));
    view.set(axis.z, 0, -axis.x);
    write(this.mesh.instanceMatrix.array, o, x, y, z, axis, size, view, size);
  }

  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.seeds, this.n * 2);
    uploadFirst(this.tints, this.n * 3);
    this.n = 0;
  }
}
