// Black volcanic glass, the fallen emperor's own stuff: modelled crags, spires and splinters with hard faces. It takes
// the sun and throws shadows like any stone, and each face gives back a piece of the sky. Light stands in its cracks:
// violet while he sleeps, the gold of the corona once he is awake.
import { showInstances, snoise, uploadFirst } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  mix,
  normalWorld,
  positionGeometry,
  positionWorld,
  reflect,
  smoothstep,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { prop } from '../render/prop.ts';
import { GU } from '../render/uniforms.ts';
import { UP } from '../sky/relic-shape.ts';
import { relicPiece } from '../sky/relics.ts';

/** Most pieces of each kind at once. */
const MOST = { shard: 900, spire: 190, thicket: 60, crag: 64 } as const;
export type StoneKind = keyof typeof MOST;

function stoneInk(): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.24, metalness: 0, flatShading: true });
  const fire = attribute<'vec2'>('aFire', 'vec2');
  const p = positionGeometry;
  m.colorNode = vec3(0.016, 0.014, 0.022);
  // broken glass is never quite flat: shallow shells run over each face
  const shell = vec3(snoise(p.mul(7)), snoise(p.mul(7).add(31)), snoise(p.mul(7).add(67)));
  const face = normalWorld.add(shell.mul(0.085)).normalize();
  const eye = positionWorld.sub(cameraPosition).normalize();
  const graze = face.dot(eye).abs().min(1).oneMinus();
  const up = reflect(eye, face).y;
  const low = mix(vec3(0.05, 0.047, 0.036), vec3(0.5, 0.54, 0.62), smoothstep(-0.12, 0.12, up));
  const sky = mix(low, vec3(0.13, 0.17, 0.27), smoothstep(0.12, 0.85, up));
  const mirror = sky.mul(graze.mul(graze).mul(graze).mul(0.8).add(0.11)).mul(GU.uNight.oneMinus().mul(0.82).add(0.18));
  const crack = smoothstep(0.055, 0.004, snoise(p.mul(vec3(3.1, 1.7, 3.1)).add(shell.mul(0.12))).abs());
  const heat = fire.x.min(2.4);
  const seam = smoothstep(0.32, 0, snoise(p.mul(vec3(3.1, 1.7, 3.1))).abs());
  // the night stands in its cracks, and a little of it seeps into the glass beside them
  const cold = mix(vec3(0.34, 0.08, 0.95), vec3(1.2, 0.9, 2.2), crack.mul(crack)).mul(crack);
  const night = cold.add(vec3(0.34, 0.08, 0.95).mul(seam).mul(0.035));
  // the sun heats it through like iron, whole faces of it and the edges first
  const patch = smoothstep(-0.35, 0.8, snoise(p.mul(vec3(1.7, 1.1, 1.7)).add(5)));
  const iron = patch.mul(patch).add(graze.mul(graze).mul(0.45));
  const day = mix(vec3(0.5, 0.07, 0.006), vec3(1.7, 0.72, 0.16), iron.mul(heat).mul(0.42).min(1))
    .mul(iron)
    .mul(0.55);
  const light = mix(night, day, fire.y).mul(heat);
  m.emissiveNode = mirror.add(light);
  return m;
}
class StonePool {
  readonly mesh: T.InstancedMesh;
  private readonly fire: T.InstancedBufferAttribute;
  private readonly max: number;
  private n = 0;
  private readonly at = new T.Vector3();
  private readonly way = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly q = new T.Quaternion();
  private readonly own = new T.Quaternion();
  private readonly m = new T.Matrix4();

  constructor(geo: T.BufferGeometry, max: number, ink: T.Material) {
    this.max = max;
    this.fire = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    geo.setAttribute('aFire', this.fire);
    this.mesh = new T.InstancedMesh(geo, ink, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  put(
    p: readonly number[],
    way: readonly number[],
    spin: number,
    long: number,
    wide: number,
    heat: number,
    sun: number,
  ) {
    if (this.n >= this.max || long < 0.04 || wide < 0.02) return;
    this.way.set(way[0], way[1], way[2]).normalize();
    this.q.setFromUnitVectors(UP, this.way).multiply(this.own.setFromAxisAngle(UP, spin));
    this.m.compose(this.at.set(p[0], p[1], p[2]), this.q, this.size.set(wide, long, wide));
    this.m.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.fire.setXY(this.n++, heat, sun);
  }
  get remaining(): number {
    return this.max - this.n;
  }
  /** Append as many complete matrices as fit, including a partial group at the cap. */
  batch(poses: Float32Array, count: number, heat: number, sun: number): void {
    const n = Math.min(this.remaining, count);
    if (n <= 0) return;
    this.mesh.instanceMatrix.array.set(n * 16 === poses.length ? poses : poses.subarray(0, n * 16), this.n * 16);
    for (let j = 0; j < n; j++) this.fire.setXY(this.n++, heat, sun);
  }
  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.fire, this.n * 2);
    this.n = 0;
  }
}
export class Obsidian {
  readonly group = new T.Group();
  private readonly pools: Record<StoneKind, StonePool>;

  /** Another glass may come in the same pieces; it reads `aFire` as this one does. */
  constructor(ink: T.Material = stoneInk()) {
    const standing = (geo: T.BufferGeometry) => geo.translate(0, 0.5, 0);
    const make = (kind: StoneKind, geo: T.BufferGeometry) => new StonePool(geo, MOST[kind], ink);
    this.pools = {
      shard: make('shard', prop('iceShard', 1).geo.clone()),
      spire: make('spire', standing(prop('iceSpire', 1).geo.clone())),
      thicket: make('thicket', prop('iceThicket', 1, true).geo.clone()),
      crag: make('crag', standing(relicPiece('starCrystal').geo.clone())),
    };
    for (const p of Object.values(this.pools)) this.group.add(p.mesh);
  }
  /** The ice laid on many targets shares a small palette of pre-oriented poses. */
  get chips(): Pick<StonePool, 'remaining' | 'batch'> {
    return this.pools.shard;
  }

  /** One piece `long` metres along the unit vector `way`, turned `spin` about it. A shard has its middle at `p`, all
   *  others their foot. `wide` is the scale across; `sun` 0..1 makes its light golden. */
  put(
    kind: StoneKind,
    p: readonly number[],
    way: readonly number[],
    spin: number,
    long: number,
    wide: number,
    heat: number,
    sun: number,
  ): void {
    this.pools[kind].put(p, way, spin, long, wide, heat, sun);
  }
  end(): void {
    for (const p of Object.values(this.pools)) p.end();
  }
}
