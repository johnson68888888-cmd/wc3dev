// The bone emperor's own middle finger, taken off his model joint by joint: giant ones that break out of the ground,
// and splinters of it that lie about.
import { showInstances } from '@wc3dev/render';
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { calamityModel } from './files.ts';
import { graveBone } from './grave-fire.ts';

const JOINTS = ['FR20', 'FR21', 'FR22', 'FR23'] as const;
const MAX = 96;
interface Bone {
  geo: T.BufferGeometry;
  /** Its length as modelled, in metres. */
  long: number;
}
/** The skinned body of the emperor's model as it stands at rest. */
function bodyOf(): T.SkinnedMesh {
  let body: T.SkinnedMesh | undefined;
  calamityModel('K24').scene.traverse((o) => {
    if (o instanceof T.SkinnedMesh && o.layers.isEnabled(0)) body ??= o;
  });
  if (!body) throw Error('The emperor has no body');
  return body;
}
/** The strongest bone of each vertex. */
function owners(geo: T.BufferGeometry): Int32Array {
  const { skinIndex: J, skinWeight: W } = geo.attributes;
  return Int32Array.from({ length: J.count }, (_, v) => {
    let best = 0;
    for (let k = 1; k < 4; k++) if (W.getComponent(v, k) > W.getComponent(v, best)) best = k;
    return J.getComponent(v, best);
  });
}
/** Joint `k` cut out: its root at the origin, its length along +y and one metre long, the back of the hand +z. */
function carve(body: T.SkinnedMesh, own: Int32Array, k: number): Bone {
  const { bones } = body.skeleton;
  const at = (name: string) => {
    const b = bones.find((o) => o.name === name);
    if (!b) throw Error(`The emperor has no bone ${name}`);
    return new T.Vector3().setFromMatrixPosition(b.matrixWorld);
  };
  const id = bones.findIndex((b) => b.name === JOINTS[k]);
  const from = at(JOINTS[k]);
  const ix = body.geometry.index as T.BufferAttribute;
  const { normal: N, uv: U } = body.geometry.attributes;
  const [P, n, u]: number[][] = [[], [], []];
  const index: number[] = [];
  const slot = new Map<number, number>();
  const v = new T.Vector3();
  let far = from.clone();
  for (let i = 0; i < ix.count; i += 3) {
    const tri = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    if (tri.some((q) => own[q] !== id)) continue;
    for (const q of tri) {
      if (!slot.has(q)) {
        slot.set(q, slot.size);
        body.getVertexPosition(q, v).applyMatrix4(body.matrixWorld);
        if (v.distanceTo(from) > far.distanceTo(from)) far = v.clone();
        P.push(v.x, v.y, v.z);
        n.push(N.getX(q), N.getY(q), N.getZ(q));
        u.push(U.getX(q), U.getY(q));
      }
      index.push(slot.get(q) ?? 0);
    }
  }
  const to = k < 3 ? at(JOINTS[k + 1]) : far;
  const y = to.clone().sub(from);
  const long = y.length();
  y.normalize();
  const z = new T.Vector3(1, 0.35, 0.35).addScaledVector(y, -new T.Vector3(1, 0.35, 0.35).dot(y)).normalize();
  const turn = new T.Matrix4().makeBasis(y.clone().cross(z), y, z).invert();
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  geo.setIndex(index);
  geo
    .translate(-from.x, -from.y, -from.z)
    .applyMatrix4(turn)
    .scale(1 / long, 1 / long, 1 / long);
  return { geo, long };
}
let cut: Bone[] | undefined;
/** The joints, carved once: every set of effect layers shows the same. */
function jointsOf(body: T.SkinnedMesh): Bone[] {
  if (cut) return cut;
  calamityModel('K24').scene.updateMatrixWorld(true);
  const own = owners(body.geometry);
  cut = JOINTS.map((_, k) => carve(body, own, k));
  return cut;
}
/** Radians each joint is bent; joint 0 stands on its base. */
export type Curl = readonly [number, number, number, number];
type Vec = readonly [number, number, number];

export class FingerBones {
  readonly group = new T.Group();
  /** Metres from knuckle to claw as he has them. */
  readonly long: number;
  private readonly bones: Bone[];
  private readonly pools: T.InstancedMesh[];
  private readonly n = [0, 0, 0, 0];
  private readonly m = new T.Matrix4();
  private readonly at = new T.Vector3();
  private readonly way = new T.Vector3();
  private readonly back = new T.Vector3();
  private readonly side = new T.Vector3();

  constructor() {
    const body = bodyOf();
    this.bones = jointsOf(body);
    this.long = this.bones.reduce((n, b) => n + b.long, 0);
    const src = body.material as T.MeshStandardMaterial;
    const mat = graveBone(src, uniform(0.9));
    this.pools = this.bones.map(({ geo }) => {
      const mesh = new T.InstancedMesh(geo, mat, MAX);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
    this.group.add(...this.pools);
  }
  /** Joint `k` with its root at `this.at`, along `this.way`, its back to `this.back`. */
  private put(k: number, size: number): void {
    if (this.n[k] >= MAX || size < 0.01) return;
    const { way, back, side, at } = this;
    side.crossVectors(way, back).normalize();
    back.crossVectors(side, way);
    this.m
      .makeBasis(side, way, back)
      .scale(this.scaled.setScalar(size * this.bones[k].long))
      .setPosition(at);
    this.m.toArray(this.pools[k].instanceMatrix.array, this.n[k]++ * 16);
  }
  private readonly scaled = new T.Vector3();
  /**
   * A finger standing at `root`, out of the ground along `up`, bending towards `inward`; `size` times his own. Returns
   * where its claw is. `loose` seconds after it broke, its joints fall one after the other, the claw first.
   */
  finger(root: Vec, up: Vec, inward: Vec, size: number, curl: Curl, loose = -1): [number, number, number] {
    const { at, way, back } = this;
    at.set(...root);
    let a = 0;
    for (let k = 0; k < 4; k++) {
      a += curl[k];
      const [c, s] = [Math.cos(a), Math.sin(a)];
      way.set(up[0] * c + inward[0] * s, up[1] * c + inward[1] * s, up[2] * c + inward[2] * s).normalize();
      back.set(up[0] * s - inward[0] * c, up[1] * s - inward[1] * c, up[2] * s - inward[2] * c).normalize();
      const long = size * this.bones[k].long;
      const [x, y, z] = [at.x + way.x * long, at.y + way.y * long, at.z + way.z * long];
      const b = loose - (3 - k) * 0.13;
      if (b > 0) this.drop(k, b, root[1]);
      this.put(k, size);
      at.set(x, y, z);
    }
    return [at.x, at.y, at.z];
  }
  /** Joint `k` after `b` seconds of falling: down, over, and under the ground. */
  private drop(k: number, b: number, floor: number): void {
    const { at, way } = this;
    const y = at.y - 8.5 * b * b;
    const rest = floor + 0.25;
    const landed = y < rest;
    at.y = landed ? rest - Math.max(0, b - 0.9) * 1.6 : y;
    way.y *= Math.max(0, 1 - b * 2.2);
    way.x += 0.25 * Math.min(1, b * 2) * (k - 1.5);
    way.normalize();
  }
  /** One loose claw of `long` metres, its root at `p`, pointing along `to`. */
  shard(p: Vec, to: Vec, long: number, k = 3): void {
    this.at.set(...p);
    this.way.set(...to).normalize();
    this.back.set(this.way.y, -this.way.x, 0.3).normalize();
    this.put(k, long / this.bones[k].long);
  }
  end(): void {
    for (const [k, mesh] of this.pools.entries()) {
      showInstances(mesh, this.n[k]);
      this.n[k] = 0;
    }
  }
}
