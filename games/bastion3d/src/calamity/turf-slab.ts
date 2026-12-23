// A piece of the battlefield as one body: turf on top, torn sides in layers, roots and rock hanging below. And the
// trench it came out of.
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  cos,
  Discard,
  Fn,
  float,
  mix,
  positionWorld,
  sin,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { UPROOT } from '../data/calamity-emperor.ts';
import { dice } from '../fx/dice.ts';
import { groundSheet } from '../fx/ground-sheet.ts';
import { GU } from '../render/uniforms.ts';
import { vec4Dial } from '../sky/cosmos-ink.ts';
import { floorHeight } from './lens-ink.ts';

/** The unlit ground goes dark with the day. */
const dusk = GU.uNight.mul(-0.75).add(1);
const [NU, NV] = [26, 46];
export const THICK = 2.7;
const { long: LONG, wide: WIDE } = UPROOT;

/** Smooth noise -1..1 of a cell grid. */
function lump(x: number, z: number, salt: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((t) => t * t * (3 - 2 * t));
  const n = (a: number, b: number) => dice(a * 31 + b * 57 + 900, salt) * 2 - 1;
  return (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v;
}
/** How far the rim is torn in or out at (u, v), both -1..1. */
const torn = (u: number, v: number): number => 1 + 0.07 * lump(u * 4 + 9, v * 7, 3) + 0.03 * lump(u * 11, v * 17, 5);

function skinOf(under: boolean): { p: number[]; lay: number[] } {
  const [p, lay]: number[][] = [[], []];
  for (let j = 0; j <= NV; j++)
    for (let i = 0; i <= NU; i++) {
      const [u, v] = [(i / NU) * 2 - 1, (j / NV) * 2 - 1];
      const edge = Math.max(Math.abs(u) ** 5, Math.abs(v) ** 9);
      const k = torn(u, v) * (under ? 1 - 0.13 * edge : 1);
      const [x, z] = [u * WIDE * k, v * LONG * k];
      const deep = THICK * (0.72 + 0.4 * lump(x * 0.7, z * 0.7, 7) + 0.2 * lump(x * 1.9, z * 1.9, 8));
      p.push(x, under ? -Math.max(0.5, deep * (1 - 0.45 * edge)) : 0.1 * lump(x * 1.3, z * 1.3, 9) * (1 - edge), z);
      lay.push(under ? 1 : 0, edge);
    }
  return { p, lay };
}
/** Top, underside, and a wall round both. x across (metres), y up, z along; the top at 0. */
function slabGeometry(): T.BufferGeometry {
  const [top, low] = [skinOf(false), skinOf(true)];
  const row = NU + 1;
  const sheet = row * (NV + 1);
  const index: number[] = [];
  for (let k = 0; k < NU * NV; k++) {
    const a = Math.floor(k / NU) * row + (k % NU);
    index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    const b = a + sheet;
    index.push(b, b + 1, b + row, b + 1, b + row + 1, b + row);
  }
  const P = [...top.p, ...low.p];
  const lay = [...top.lay, ...low.lay];
  const rim: number[] = [];
  for (let i = 0; i < NU; i++) rim.push(i);
  for (let j = 0; j < NV; j++) rim.push(j * row + NU);
  for (let i = NU; i > 0; i--) rim.push(NV * row + i);
  for (let j = NV; j > 0; j--) rim.push(j * row);
  const base = P.length / 3;
  for (const v of [...rim, rim[0]])
    for (const s of [0, sheet]) {
      P.push(...P.slice((v + s) * 3, (v + s) * 3 + 3));
      lay.push(1, 1);
    }
  for (let k = 0; k < rim.length; k++) {
    const a = base + k * 2;
    index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  geo.setAttribute('aLay', new T.Float32BufferAttribute(lay, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
function slabInk(): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide, roughness: 0.95, metalness: 0 });
  const lay = attribute<'vec2'>('aLay', 'vec2');
  const p = attribute<'vec3'>('position', 'vec3');
  const grit = snoise(p.mul(2.6)).mul(0.5).add(0.5);
  const broad = fbm(p.mul(0.55)).mul(0.5).add(0.5);
  const soil = mix(vec3(0.045, 0.029, 0.018), vec3(0.17, 0.118, 0.074), grit.mul(0.6).add(broad.mul(0.4)));
  const turf = mix(vec3(0.05, 0.062, 0.022), vec3(0.105, 0.12, 0.05), grit);
  const top = mix(soil, turf, smoothstep(0.38, 0.55, broad).mul(smoothstep(1, 0.6, lay.y)));
  // earth, clay, pale stone: the deeper the paler
  const deep = p.y.negate().div(THICK);
  const band = sin(p.y.mul(9).add(snoise(p.mul(0.9)).mul(2.4)))
    .mul(0.5)
    .add(0.5);
  const stone = mix(vec3(0.12, 0.1, 0.085), vec3(0.3, 0.27, 0.23), grit);
  const side = mix(soil, stone, smoothstep(0.35, 0.8, deep.add(band.mul(0.22))));
  const roots = smoothstep(0.075, 0.02, snoise(p.mul(vec3(1.5, 0.5, 1.5))).abs());
  m.colorNode = mix(top, mix(side, vec3(0.04, 0.026, 0.016), roots.mul(0.75)), lay.x);
  return m;
}
export class TurfSlab {
  readonly mesh = new T.Mesh(slabGeometry(), slabInk());
  readonly trench: T.Mesh;
  private readonly at = vec4Dial();
  private readonly life = vec4Dial();
  private readonly corner = uniform(new T.Vector2());

  constructor() {
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.trench = trenchFloor(this.at, this.life, this.corner);
    this.hide();
  }
  hide(): void {
    this.mesh.visible = this.trench.visible = false;
  }
  /** Its top's middle at (x, y, z), its length along `yaw`, rolled `roll` about it and tipped `tip` over its end. */
  pose(x: number, y: number, z: number, yaw: number, roll: number, tip: number): void {
    const { mesh } = this;
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.rotation.set(tip, yaw, roll, 'YXZ');
    mesh.updateMatrixWorld();
  }
  /** The pit under it, `deep` metres; `crack` 0..1 how far the line round it has run, `left` 0..1 of all of it. */
  open(x: number, z: number, yaw: number, deep: number, crack: number, left: number): void {
    this.trench.visible = left > 0.01;
    this.at.value.set(x, z, yaw, deep);
    this.life.value.set(crack, left, 0, 0);
    this.corner.value.set(Math.round(x), Math.round(z));
  }
}
type Dial = ReturnType<typeof vec4Dial>;
/** `at`: x, z, yaw, depth in metres. `life`: x how far the crack round it has run, y what is left to see. */
const trenchFloor = (at: Dial, life: Dial, corner: Parameters<typeof groundSheet>[1]): T.Mesh =>
  groundSheet(34, corner, (p) => trenchInk(at, life, p), floorHeight);
function trenchInk(at: Dial, life: Dial, p: T.Node<'vec2'>): T.Node<'vec4'> {
  return Fn(() => {
    const q = p.sub(at.xy);
    const [c, s] = [cos(at.z), sin(at.z)];
    const [ahead, aside] = [q.x.mul(s).add(q.y.mul(c)), q.x.mul(c).sub(q.y.mul(s))];
    const jag = snoise(vec3(p.mul(0.8), 3))
      .mul(0.32)
      .add(snoise(vec3(p.mul(2.6), 5)).mul(0.13));
    // metres inside the rim
    const [du, dv] = [float(WIDE).sub(aside.abs()), float(LONG).sub(ahead.abs())];
    const d = du.min(dv).add(jag);
    const ran = smoothstep(0, 0.12, life.x.mul(1.15).sub(ahead.div(LONG * 2).add(0.5)));
    const line = smoothstep(float(0.08).mul(life.x), float(0.34).mul(life.x).add(0.001), d.abs()).oneMinus().mul(ran);
    const pit = smoothstep(0, 0.1, d).mul(smoothstep(0.02, 0.3, at.w));
    const spoil = sstep(1.5, 0, d.negate())
      .mul(smoothstep(0.05, 0.6, at.w))
      .mul(pit.oneMinus());
    Discard(line.add(pit).add(spoil).mul(life.y).lessThan(0.004));
    // the line of sight goes on down to a side or to the floor
    const eye = positionWorld.sub(cameraPosition).normalize();
    const slip = eye.xz.div(eye.y.abs().max(0.3));
    const [ga, gs] = [slip.x.mul(s).add(slip.y.mul(c)), slip.x.mul(c).sub(slip.y.mul(s))];
    const toU = float(WIDE).sub(aside.mul(gs.sign())).max(0).div(gs.abs().max(0.02));
    const toV = float(LONG).sub(ahead.mul(ga.sign())).max(0).div(ga.abs().max(0.02));
    const down = toU.min(toV).min(at.w);
    const hit = p.add(slip.mul(down));
    const grit = fbm(vec3(hit.mul(1.2), down.mul(1.8)))
      .mul(0.5)
      .add(0.5);
    const band = sin(down.mul(7).add(snoise(vec3(hit.mul(0.6), down)).mul(2)))
      .mul(0.5)
      .add(0.5);
    const wall = mix(
      vec3(0.15, 0.1, 0.064),
      vec3(0.24, 0.21, 0.175),
      smoothstep(0.3, 0.8, down.div(THICK).add(band.mul(0.2))),
    );
    const floor = mix(vec3(0.03, 0.02, 0.014), vec3(0.09, 0.066, 0.046), grit);
    const shade = down.div(at.w.max(0.1)).mul(0.72).oneMinus();
    const inner = mix(wall.mul(grit.mul(0.7).add(0.5)), floor, smoothstep(at.w.mul(0.97), at.w, toU.min(toV))).mul(
      shade,
    );
    const earth = mix(vec3(0.06, 0.04, 0.025), vec3(0.17, 0.12, 0.076), grit);
    const cover = pit.max(line).max(spoil.mul(0.85)).mul(life.y);
    const ink = mix(mix(earth, vec3(0.01, 0.007, 0.005), line), inner, pit);
    return vec4(ink.mul(dusk).mul(cover), cover);
  })();
}
/** Five grooves scraped by claws, each as deep as it likes; drawn from the far end (+y) to the near one. Age 0..1. */
export function grooveInk(): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  m.forceSinglePass = true;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -4;
  m.colorNode = Fn(() => {
    const { x: seed, y: age } = attribute<'vec2'>('aSeed', 'vec2');
    const p = attribute<'vec2'>('uv', 'vec2').mul(2).sub(1);
    const wob = snoise(vec3(p.y.mul(1.6), p.x.mul(0.8), seed))
      .mul(0.05)
      .add(snoise(vec3(p.mul(7), seed)).mul(0.02));
    const lane = p.x.add(wob).div(0.24);
    const own = lane.round().clamp(-2, 2);
    const depth = sin(own.mul(12.98).add(seed)).mul(43758.5).fract().mul(0.55).add(0.45);
    const side = lane.sub(own).abs();
    // the young mark runs home with the claws: the first hundredth of its life
    const drawn = smoothstep(-0.06, 0.02, p.y.sub(float(1).sub(smoothstep(0, 0.055, age).mul(1.86))));
    const ends = sstep(0.97, 0.86, p.y.add(own.mul(0.03))).mul(smoothstep(-0.98, -0.6, p.y));
    const left = sstep(1, 0.6, age);
    const cut = smoothstep(depth.mul(0.12), depth.mul(0.3), side).oneMinus().mul(drawn).mul(ends);
    const lip = sstep(0.5, 0.26, side).mul(drawn).mul(ends).mul(0.75);
    const grit = snoise(vec3(p.mul(16), seed))
      .mul(0.5)
      .add(0.5);
    const earth = mix(vec3(0.07, 0.046, 0.029), vec3(0.23, 0.165, 0.105), grit);
    const cover = lip.max(cut).mul(left);
    return vec4(
      mix(earth, vec3(0.012, 0.008, 0.006), cut.mul(0.95))
        .mul(dusk)
        .mul(cover),
      cover,
    );
  })();
  return m;
}
