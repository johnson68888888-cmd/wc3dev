// The widow's solid pieces, modelled: bats that beat their wings, petals of a rose of blood, her lance and the spires
// that shoot up after it. Asked for anew each frame.
import { type modelLoader, snoise } from '@wc3dev/render';
import {
  attribute,
  mix,
  normalWorld,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  texture,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { type Piece, unpack } from '../render/prop.ts';
import { GU } from '../render/uniforms.ts';
import { type Cut, shape, UP } from '../sky/relic-shape.ts';
import { crystalGlow } from './blood-ink.ts';
import { RunPool } from './run-pool.ts';

const files = import.meta.glob<string>('../assets/calamity/props/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
/** How each is turned: a bat flies along +z with its back up; a petal stands on its foot, hollow side to +z; a plate
 *  of the god-body's looks along +z with its painted side. */
const FACES: Readonly<Record<string, Cut['faces']>> = {
  bloodBat: [
    [0, 1, 0],
    [-1, 0, 0],
  ],
  rosePetal: [
    [1, 0, 0],
    [0, 1, 0],
  ],
  shedPlate: [
    [1, 0, 0],
    [0, 1, 0],
  ],
};
const pieces = new Map<string, Piece>();
export async function loadBloodSolids(loader: ReturnType<typeof modelLoader>): Promise<void> {
  const all = Object.entries(files).map(async ([file, url]) => {
    const name = file.slice(file.lastIndexOf('/') + 1, -4);
    const piece = await unpack(url, loader);
    shape(piece.geo, FACES[name], undefined);
    pieces.set(name, piece);
  });
  await Promise.all(all);
}
export function pieceOf(name: string): Piece {
  const p = pieces.get(name);
  if (!p) throw Error(`Piece ${name} is not loaded`);
  return { geo: p.geo.clone(), mat: p.mat };
}
type V = T.Node<'vec3'>;
/** The art's own paint with its red made blood: deep, wet, and lit from inside. `aRun`.x: how hot, 0..2. */
function gemInk(src: T.MeshStandardMaterial, clear: number): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.05, side: T.DoubleSide });
  m.normalMap = src.normalMap;
  if (!src.map) return m;
  const own = texture(src.map).rgb;
  const heat = attribute<'vec4'>('aRun', 'vec4').x;
  const red = smoothstep(0.06, 0.28, own.r.sub(own.g));
  const lum = own.dot(vec3(0.3, 0.5, 0.2));
  m.colorNode = mix(own.mul(0.5), vec3(0.36, 0.006, 0.013).mul(lum.mul(1.7).add(0.12)), red);
  m.emissiveNode = crystalGlow(normalWorld, positionGeometry.mul(4), heat)
    .mul(red.mul(clear).add(0.06))
    .mul(lum.mul(1.3).add(0.35));
  return m;
}
/** A petal: thin, so the light comes through between its veins, and darker down to its foot. `aRun`.yzw: how far its
 *  middle is bent out of the straight. */
function petalInk(src: T.MeshStandardMaterial): T.Material {
  const m = gemInk(src, 0.5);
  m.roughness = 0.85;
  if (!src.map) return m;
  const own = texture(src.map).rgb;
  const heat = attribute<'vec4'>('aRun', 'vec4').x;
  const lum = own.dot(vec3(0.3, 0.5, 0.2));
  const h = positionGeometry.y;
  m.positionNode = positionLocal.add(attribute<'vec4'>('aRun', 'vec4').yzw.mul(h.mul(h.oneMinus()).mul(4)));
  const wave = snoise(vec3(positionGeometry.xy.mul(3), GU.uTime.mul(0.7)))
    .mul(0.5)
    .add(0.5);
  m.colorNode = vec3(0.62, 0.007, 0.02)
    .mul(lum.mul(2).add(0.16))
    .mul(smoothstep(-0.1, 0.45, h).mul(0.7).add(0.3));
  const through: V = vec3(1, 0.006, 0.02)
    .mul(lum.mul(1.6).add(0.05))
    .mul(wave.mul(0.6).add(0.4))
    .mul(heat.mul(0.6).add(0.14));
  const lip = smoothstep(0.75, 1, h).mul(0.09).mul(lum);
  m.emissiveNode = through.add(vec3(1, 0.05, 0.07).mul(lip));
  return m;
}
/** `aRun`: which way its back is times its size, and its seed. The wings beat from the shoulder, tips last. */
function wingInk(src: T.MeshStandardMaterial): T.Material {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0, side: T.DoubleSide });
  const run = attribute<'vec4'>('aRun', 'vec4');
  const out = positionGeometry.x.abs().sub(0.07).max(0);
  const beat = sin(
    GU.uTime
      .mul(sin(run.w.mul(7)).mul(5).add(25))
      .add(run.w.mul(3.1))
      .sub(out.mul(2.6)),
  );
  m.positionNode = positionLocal.add(run.xyz.mul(out.mul(beat.mul(0.95).add(0.1))));
  const own = src.map ? texture(src.map).rgb : vec3(0.1);
  // dark along the bones, and the skin between them lets a little red through
  const skin = smoothstep(0.08, 0.24, positionGeometry.x.abs()).mul(own.r.add(own.b).mul(1.6).add(0.35).min(1));
  m.colorNode = mix(own.mul(0.45), vec3(0.2, 0.004, 0.008), skin.mul(0.75));
  m.emissiveNode = vec3(0.055, 0.001, 0.002).mul(skin);
  return m;
}
export type Point = readonly [number, number, number];
export class BloodSolids {
  readonly group = new T.Group();
  private readonly bats: RunPool;
  private readonly petals: RunPool;
  private readonly lances: RunPool;
  private readonly spires: RunPool;
  private readonly m = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly spin = new T.Quaternion();
  private readonly at = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly way = new T.Vector3();
  private readonly side = new T.Vector3();
  private readonly back = new T.Vector3();

  constructor() {
    const make = (name: string, ink: (src: T.MeshStandardMaterial) => T.Material, max: number, foot: boolean) => {
      const { geo, mat } = pieceOf(name);
      if (foot) geo.translate(0, 0.5, 0);
      const pool = new RunPool(geo, ink(mat), max, true);
      pool.mesh.receiveShadow = true;
      this.group.add(pool.mesh);
      return pool;
    };
    this.bats = make('bloodBat', wingInk, 300, false);
    this.petals = make('rosePetal', petalInk, 320, true);
    this.lances = make('bloodLance', (src) => gemInk(src, 0.8), 3, false);
    this.spires = make('thornSpire', (src) => gemInk(src, 0.7), 80, true);
    for (const p of [this.petals, this.lances, this.spires]) p.mesh.castShadow = true;
  }
  /** One flying along `way`, `wide` metres from tip to tip. */
  bat(p: Point, way: Point, wide: number, seed: number): void {
    if (wide < 0.12) return;
    const { side, back, m } = this;
    this.way.set(...way);
    if (this.way.lengthSq() < 1e-6) this.way.set(0, 0, 1);
    this.way.normalize();
    // it banks into its turns
    const bank = 0.6 * Math.sin(seed * 5.3 + GU.uTime.value * 1.9);
    side.crossVectors(UP, this.way);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    back.crossVectors(this.way, side).multiplyScalar(Math.cos(bank)).addScaledVector(side, Math.sin(bank)).normalize();
    side.crossVectors(back, this.way);
    m.makeBasis(side, back, this.way)
      .scale(this.size.setScalar(wide))
      .setPosition(...p);
    this.bats.put(m, back.x * wide, back.y * wide, back.z * wide, seed % 97);
  }
  /** One standing at `p` with its hollow side towards `yaw`, leaning `open` radians the other way and bent `belly`
   *  metres that way in the middle. */
  petal(p: Point, yaw: number, open: number, long: number, wide: number, heat: number, twist = 0, belly = 0): void {
    if (long < 0.05) return;
    this.q
      .setFromAxisAngle(UP, yaw)
      .multiply(this.spin.setFromAxisAngle(this.way.set(1, 0, 0), -open))
      .multiply(this.spin.setFromAxisAngle(this.way.set(0, 0, 1), twist));
    this.m.compose(this.at.set(...p), this.q, this.size.set(wide, long, wide));
    this.petals.put(this.m, heat, -Math.sin(yaw) * belly, 0, -Math.cos(yaw) * belly);
  }
  /** Its middle at `p`, its point along `way`. */
  lance(p: Point, way: Point, long: number, thick: number, spin: number, heat: number): void {
    this.along(this.lances, p, way, long, thick, spin, heat);
  }
  /** Its foot at `p`. */
  spire(p: Point, way: Point, long: number, wide: number, spin: number, heat: number): void {
    this.along(this.spires, p, way, long, wide, spin, heat);
  }
  private along(pool: RunPool, p: Point, way: Point, long: number, wide: number, spin: number, heat: number): void {
    if (long < 0.05) return;
    this.q.setFromUnitVectors(UP, this.way.set(...way).normalize()).multiply(this.spin.setFromAxisAngle(UP, spin));
    this.m.compose(this.at.set(...p), this.q, this.size.set(wide, long, wide));
    pool.put(this.m, heat);
  }
  end(): void {
    for (const p of [this.bats, this.petals, this.lances, this.spires]) p.end();
  }
}
