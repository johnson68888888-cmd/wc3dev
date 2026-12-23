// The solid things the great skills are made of, Tripo pieces in one instanced draw each: the arbiter's feathers, the
// drake's crystals and core, the titan's hill, the emperor's swords. Nothing here is light; light only plays on them.
import { showInstances, uploadFirst } from '@wc3dev/render';
import { attribute, normalView, positionGeometry, positionViewDirection, smoothstep, texture, vec3 } from 'three/tsl';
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
  /** Another colour for its painting. */
  readonly paint?: (ink: Vec) => Vec;
}
const MAKES = {
  judgeFeather: { max: 70, mask: (i) => smoothstep(0.08, 0.4, i.r.sub(i.b)), light: [2.6, 1.5, 0.35], rim: 0.5 },
  starCrystal: { max: 110, mask: (i) => smoothstep(0.02, 0.3, i.b.sub(i.g)), light: [1.5, 0.35, 2.6], rim: 0.5 },
  starCore: { max: 24, mask: (i) => smoothstep(0.05, 0.3, i.b.sub(i.g)), light: [2, 0.4, 2.9], rim: 0.35 },
  tornBoulder: { max: 90, mask: (i) => smoothstep(0.14, 0.42, i.r.sub(i.b)), light: [3, 0.95, 0.12], rim: 0 },
  dragonSword: { max: 8, mask: (i) => smoothstep(0.1, 0.4, i.b.sub(i.r)), light: [0.7, 1.5, 3], rim: 0.25 },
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

/** Fetches the pieces: one metre long, the long way up. */
export async function loadRelics(loader: Parameters<typeof unpack>[1]): Promise<void> {
  if (pieces.size) return;
  pieces.set('fang', prop('iceSpire', 1));
  const all = Object.entries(files).map(async ([file, url]) => {
    const piece = await unpack(url, loader);
    const { geo } = piece;
    geo.computeBoundingBox();
    const span = geo.boundingBox?.getSize(new T.Vector3()) ?? new T.Vector3(1, 1, 1);
    const long = Math.max(span.x, span.y, span.z);
    if (long > span.y * 1.3) upright(geo);
    geo.computeBoundingBox();
    const tall = geo.boundingBox?.getSize(span).y ?? 1;
    geo.scale(1 / tall, 1 / tall, 1 / tall);
    pieces.set(file.slice(file.lastIndexOf('/') + 1, -4), piece);
  });
  await Promise.all(all);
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
    const { max, mask, light, rim, paint }: Make = MAKES[kind];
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
    this.mesh = new T.InstancedMesh(piece.geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** Its middle at (x, y, z), its length along `way`, turned `spin` about it; `heat` 0..2. */
  put(p: readonly number[], way: readonly number[], spin: number, long: number, wide: number, heat: number): void {
    if (this.n >= this.max || long < 0.02 || wide < 0.02) return;
    this.way.set(way[0], way[1], way[2]).normalize();
    this.q.setFromUnitVectors(UP, this.way).multiply(this.own.setFromAxisAngle(UP, spin));
    this.m.compose(this.at.set(p[0], p[1], p[2]), this.q, this.size.set(wide, long, wide));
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
  readonly sword = new Pool('dragonSword');
  readonly fang = new Pool('fang');
  private readonly all = [this.feather, this.crystal, this.core, this.hill, this.sword, this.fang];

  constructor() {
    for (const p of this.all) this.group.add(p.mesh);
  }
  end(): void {
    for (const p of this.all) p.end();
  }
}
