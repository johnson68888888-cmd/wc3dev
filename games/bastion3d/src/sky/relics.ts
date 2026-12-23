// The solid things the great skills are made of, Tripo pieces in one instanced draw each: the arbiter's feathers, the
// drake's crystals and core, the titan's hill, the emperor's one sword and the crust he breaks. Nothing here is light;
// light only plays on them.
import { showInstances, uploadFirst } from '@wc3dev/render';
import {
  attribute,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  texture,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { type Piece, prop, unpack } from '../render/prop.ts';

const files = import.meta.glob<string>('../assets/sky/props/*.glb', { eager: true, query: '?url', import: 'default' });
type Vec = T.Node<'vec3'>;
interface Make {
  readonly max: number;
  /** Which of its colours burn, and in what light. */
  readonly mask: (ink: Vec) => T.Node<'float'>;
  readonly light: readonly [number, number, number];
  /** Light that gathers at its outline. */
  readonly rim: number;
  /**
   * Which way it looks and where its top is, as modelled; it is turned to +z and +y and measured by its longest side.
   */
  readonly faces?: readonly [look: readonly number[], top: readonly number[]];
  /** Nothing solid: a shape of light with the night in it. */
  readonly ghost?: boolean;
  /** Modelled aslant: its long way becomes the way up. */
  readonly slant?: boolean;
  /** How much of its depth is left. */
  readonly thin?: number;
  /** What of it stays: by the middle of a triangle. */
  readonly keep?: (x: number, y: number, z: number) => boolean;
  /** Another colour for its painting. */
  readonly paint?: (ink: Vec) => Vec;
}
const AZURE = (i: Vec) => smoothstep(0.1, 0.4, i.b.sub(i.r));
const MAKES = {
  judgeFeather: { max: 70, mask: (i) => smoothstep(0.08, 0.4, i.r.sub(i.b)), light: [2.6, 1.5, 0.35], rim: 0.5 },
  starCrystal: { max: 110, mask: (i) => smoothstep(0.02, 0.3, i.b.sub(i.g)), light: [1.5, 0.35, 2.6], rim: 0.5 },
  starCore: { max: 24, mask: (i) => smoothstep(0.05, 0.3, i.b.sub(i.g)), light: [2, 0.4, 2.9], rim: 0.35 },
  tornBoulder: { max: 90, mask: (i) => smoothstep(0.14, 0.42, i.r.sub(i.b)), light: [3, 0.95, 0.12], rim: 0 },
  verdictBlade: { max: 2, mask: AZURE, light: [0.8, 1.4, 2.6], rim: 0.05, slant: true },
  // the claw that goes with his own, seen through
  starClaw: {
    max: 12,
    mask: AZURE,
    light: [0.5, 1.2, 3],
    rim: 1,
    faces: [
      [0, -0.4, -0.92],
      [0, 0.92, -0.4],
    ],
    ghost: true,
  },
  // a block of the crust, its paving in front, planed down to a plate
  crustSlab: {
    max: 110,
    mask: AZURE,
    light: [0.6, 1.2, 2.6],
    rim: 0,
    faces: [
      [0, 1, 0],
      [0, 0, -1],
    ],
    thin: 0.32,
    paint: (i) => i.mul(vec3(2.5, 2.15, 1.8)).add(vec3(0.02, 0.016, 0.012)),
  },
  voltSpire: { max: 130, mask: AZURE, light: [0.5, 1.5, 3.2], rim: 0.2 },
  wingBlade: { max: 18, mask: AZURE, light: [0.6, 1.4, 3], rim: 0.08, keep: (_x, y) => y > -0.24 },
  cannonRing: {
    max: 6,
    mask: AZURE,
    light: [0.6, 1.5, 3.2],
    rim: 0.03,
    faces: [
      [1, 0, 0],
      [0, 1, 0],
    ],
  },
  // the shape of the ice spire in the titan's stone, molten at the root
  fang: {
    max: 80,
    mask: () => smoothstep(0.02, -0.42, positionGeometry.y),
    light: [2.6, 0.7, 0.08],
    rim: 0,
    paint: (i) => vec3(0.5, 0.43, 0.36).mul(i.g.mul(i.g).mul(0.75).add(0.06)),
  },
} as const satisfies Record<string, Make>;
type Kind = keyof typeof MAKES;
const pieces = new Map<string, Piece>();

const NAME = /([^/]+)\.glb$/;
/** Fetches the pieces: one metre long, the long way up, or turned the way they look. */
export async function loadRelics(loader: Parameters<typeof unpack>[1]): Promise<void> {
  if (pieces.size) return;
  const raw = new Map<string, Piece>();
  const all = Object.entries(files).map(async ([file, url]) =>
    raw.set(NAME.exec(file)?.[1] ?? '', await unpack(url, loader)),
  );
  await Promise.all(all);
  for (const [name, { faces, keep, thin, slant }] of Object.entries(MAKES) as [string, Make][]) {
    const piece = name === 'fang' ? prop('iceSpire', 1) : raw.get(name);
    if (!piece) throw Error(`Relic ${name} has no file`);
    pieces.set(name, piece);
    if (name === 'fang') continue;
    const geo = piece.geo.clone();
    pieces.set(name, { ...piece, geo });
    if (slant) upright(geo);
    shape(geo, faces, keep);
    if (thin) geo.scale(1, 1, thin);
  }
}
/** A turned piece is cut by its own axes, a standing one as it was modelled. */
function shape(geo: T.BufferGeometry, faces: Make['faces'], keep: Make['keep']): void {
  if (faces) turned(geo, faces);
  if (keep) cut(geo, keep);
  if (!faces) tall(geo);
}
const spanOf = (geo: T.BufferGeometry): T.Vector3 => {
  geo.computeBoundingBox();
  return geo.boundingBox?.getSize(new T.Vector3()) ?? new T.Vector3(1, 1, 1);
};
function turned(geo: T.BufferGeometry, [look, top]: NonNullable<Make['faces']>): void {
  const f = new T.Vector3(...look).normalize();
  const side = new T.Vector3(...top).cross(f).normalize();
  const m = new T.Matrix4().makeBasis(side, f.clone().cross(side), f);
  geo.applyQuaternion(new T.Quaternion().setFromRotationMatrix(m).invert());
  geo.center();
  const { x, y, z } = spanOf(geo);
  geo.scale(1 / Math.max(x, y, z), 1 / Math.max(x, y, z), 1 / Math.max(x, y, z));
}
function tall(geo: T.BufferGeometry): void {
  const { x, y, z } = spanOf(geo);
  if (Math.max(x, z) > y * 1.3) upright(geo);
  const long = spanOf(geo).y;
  geo.scale(1 / long, 1 / long, 1 / long);
}
/** Drops the triangles whose middle is not to be kept. */
function cut(geo: T.BufferGeometry, keep: NonNullable<Make['keep']>): void {
  const [ix, at] = [geo.index, geo.attributes.position];
  if (!ix) return;
  const left: number[] = [];
  const v = new T.Vector3();
  const mid = new T.Vector3();
  for (let i = 0; i < ix.count; i += 3) {
    const tri = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    mid.set(0, 0, 0);
    for (const k of tri) mid.add(v.fromBufferAttribute(at, k));
    if (keep(mid.x / 3, mid.y / 3, mid.z / 3)) left.push(...tri);
  }
  geo.setIndex(left);
}
/** Turns a blade modelled aslant: the line between its two ends becomes the way up, the higher end on top. */
function upright(geo: T.BufferGeometry): void {
  const at = geo.attributes.position;
  const far = (from: T.Vector3): T.Vector3 => {
    const [best, v] = [from.clone(), new T.Vector3()];
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i);
      if (v.distanceToSquared(from) > best.distanceToSquared(from)) best.copy(v);
    }
    return best;
  };
  const a = far(new T.Vector3());
  const b = far(a);
  const line = a.y > b.y ? a.sub(b) : b.sub(a);
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, line.normalize()).invert());
  geo.center();
}
const UP = new T.Vector3(0, 1, 0);

/** Bright where it turns away from the eye and along its plates, dark blue and thin between; `on` 0..1.5. */
function ghostly(ink: Vec, on: T.Node<'float'>): T.Material {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  m.forceSinglePass = true;
  const turned = normalView.dot(positionViewDirection).abs().oneMinus();
  const rim = turned.pow(2.2);
  const plates = ink.dot(vec3(0.3, 0.5, 0.2));
  const light = vec3(0.05, 0.16, 0.62)
    .mul(plates.mul(1.6).add(0.25))
    .add(vec3(0.75, 1.15, 2.1).mul(rim))
    .add(vec3(0.6, 1.5, 3).mul(AZURE(ink)));
  m.colorNode = vec4(light.mul(on), on.min(1).mul(rim.mul(0.25).add(0.34)));
  return m;
}
class Pool {
  readonly mesh: T.InstancedMesh;
  private readonly heat: T.InstancedBufferAttribute;
  private readonly max: number;
  private n = 0;
  private readonly at = new T.Vector3();
  private readonly way = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly q = new T.Quaternion();
  private readonly own = new T.Quaternion();
  private readonly m = new T.Matrix4();

  constructor(kind: Kind) {
    const piece = pieces.get(kind);
    if (!piece) throw Error(`Relic ${kind} is not loaded`);
    const { max, mask, light, rim, paint, ghost }: Make = MAKES[kind];
    this.max = max;
    this.heat = new T.InstancedBufferAttribute(new Float32Array(max), 1);
    piece.geo.setAttribute('aHeat', this.heat);
    const src = piece.mat;
    const mat = new T.MeshStandardNodeMaterial();
    Object.assign(mat, { map: src.map, normalMap: src.normalMap, metalness: 0.25, roughness: 0.55 });
    const k = attribute<'float'>('aHeat', 'float');
    const ink = src.map ? texture(src.map).rgb : vec3(0.5);
    if (paint) mat.colorNode = paint(ink);
    const edge = normalView.dot(positionViewDirection).abs().oneMinus().pow(2.5).mul(rim);
    mat.emissiveNode = vec3(...light)
      .mul(mask(ink).mul(0.7).add(edge))
      .mul(k);
    this.mesh = new T.InstancedMesh(piece.geo, ghost ? ghostly(ink, k) : mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = !ghost;
    if (ghost) this.mesh.renderOrder = 6;
  }
  /** Its middle at (x, y, z), its length along `way`, turned `spin` about it; `heat` 0..2. */
  put(p: readonly number[], way: readonly number[], spin: number, long: number, wide: number, heat: number): void {
    if (this.n >= this.max || long < 0.02 || wide < 0.02) return;
    this.way.set(way[0], way[1], way[2]).normalize();
    this.q.setFromUnitVectors(UP, this.way).multiply(this.own.setFromAxisAngle(UP, spin));
    this.m.compose(this.at.set(p[0], p[1], p[2]), this.q, this.size.set(wide, long, wide));
    this.add(heat);
  }
  /** Its middle at `p`, looking along `fwd` with its top towards `up`; both unit vectors, square to each other.
   *  `hand` -1 mirrors it. */
  pose(
    p: readonly number[],
    fwd: readonly number[],
    up: readonly number[],
    size: number,
    heat: number,
    hand = 1,
  ): void {
    if (this.n >= this.max || size < 0.02) return;
    const { at, way, size: side } = this;
    way.set(fwd[0], fwd[1], fwd[2]);
    at.set(up[0], up[1], up[2]);
    this.m
      .makeBasis(side.crossVectors(at, way).multiplyScalar(hand), at, way)
      .scale(side.setScalar(size))
      .setPosition(p[0], p[1], p[2]);
    this.add(heat);
  }
  private add(heat: number): void {
    this.m.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.heat.setX(this.n++, heat);
  }
  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.heat, this.n);
    this.n = 0;
  }
}
export class Relics {
  readonly group = new T.Group();
  readonly feather = new Pool('judgeFeather');
  readonly crystal = new Pool('starCrystal');
  readonly core = new Pool('starCore');
  readonly hill = new Pool('tornBoulder');
  readonly verdict = new Pool('verdictBlade');
  readonly slab = new Pool('crustSlab');
  readonly fang = new Pool('fang');
  readonly claw = new Pool('starClaw');
  readonly spire = new Pool('voltSpire');
  readonly blade = new Pool('wingBlade');
  readonly ring = new Pool('cannonRing');
  private readonly all = [
    this.feather,
    this.crystal,
    this.core,
    this.hill,
    this.verdict,
    this.slab,
    this.fang,
    this.claw,
    this.spire,
    this.blade,
    this.ring,
  ];

  constructor() {
    for (const p of this.all) this.group.add(p.mesh);
  }
  end(): void {
    for (const p of this.all) p.end();
  }
}
