// The ground as five jaws. Each petal is a wedge of the ground hinged at the rim, its tip at the centre: earth and turf
// on its back, gum and ribs of flesh inside, bent along its length like a finger.
import { areaNormals } from '@wc3dev/procgeo';
import { fbm, snoise } from '@wc3dev/render';
import { attribute, float, mix, smoothstep, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';

export const PETALS = 5;
const [NU, NV] = [10, 26];
const HALF = Math.tan(Math.PI / PETALS);
/** The hinge lies a little under the ground. */
const ROOT = -0.14;

/** `lift`: angle at the hinge, 0 flat on the ground, pi/2 upright. `bend`: how much more it has turned at the tip.
 *  `long`: its length in radii. */
export interface Fold {
  lift: number;
  bend: number;
  long: number;
}
export interface PetalSpot {
  p: [number, number, number];
  /** Out of the back, along to the tip, and across. */
  back: [number, number, number];
  tip: [number, number, number];
  side: [number, number, number];
}
/** Triangles of one sheet whose vertices start at `base`. */
function weave(index: number[], base: number, inner: boolean): void {
  const row = NU + 1;
  for (let k = 0; k < NU * NV; k++) {
    const a = base + Math.floor(k / NU) * row + (k % NU);
    if (inner) index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    else index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
  }
}
/** Metres off the spine at (u, v): lumps of earth on the back, a cushion of ribbed flesh inside. */
function bulge(k: number, u: number, v: number, inner: boolean, r: number): number {
  if (!inner) {
    const own = dice(Math.round(u * 5) + Math.round(v * 26) * 13 + k * 401, 1) - 0.5;
    return 0.62 * own * (1 - u ** 4);
  }
  const rib = 1 + 0.13 * Math.sin(v * 46);
  return v > 0.97 ? 0 : -r * 0.15 * (1 - u ** 6) * (1 - 0.72 * Math.max(0, v)) * rib;
}
const SHEET = (NU + 1) * (NV + 1);
const along = (j: number) => ROOT + (1 - ROOT) * (j / NV);
function breadth(k: number, u: number, v: number): number {
  const jag = 1 + 0.09 * Math.sin(v * 23 + k * 2 + (u > 0 ? 1.7 : 0)) + 0.05 * Math.sin(v * 51 + k);
  return HALF * 1.03 * Math.max(0, 1 - Math.max(0, v)) ** 0.86 * (Math.abs(u) > 0.7 ? jag : 1);
}

/** The jagged outline, cup, soil and ribs are fixed on both faces, shared by every live instance. */
function pattern(): Float64Array {
  const out = new Float64Array(PETALS * SHEET * 4);
  let i = 0;
  for (let k = 0; k < PETALS; k++)
    for (let j = 0; j <= NV; j++)
      for (let n = 0; n <= NU; n++) {
        const u = (n / NU) * 2 - 1;
        const v = along(j);
        const w = breadth(k, u, v);
        out[i++] = u * w;
        out[i++] = 0.3 * u * u * w;
        out[i++] = bulge(k, u, v, false, 1);
        out[i++] = bulge(k, u, v, true, 1);
      }
  return out;
}
const PATTERN = pattern();
const arc = { c: 0, s: 0, ahead: 0, up: 0 };
/** One centre line for every row. Contact points, teeth and the surface must follow the same curve. */
function spine({ lift, bend, long }: Fold, r: number, v: number) {
  const L = r * long;
  const a = lift + bend * v;
  const flat = Math.abs(bend) < 1e-3;
  arc.c = Math.cos(a);
  arc.s = Math.sin(a);
  arc.ahead = flat ? Math.cos(lift) * v * L : (L * (arc.s - Math.sin(lift))) / bend;
  arc.up = flat ? Math.sin(lift) * v * L : (L * (Math.cos(lift) - arc.c)) / bend;
  return arc;
}
export class Petals {
  readonly mesh: T.Mesh;
  readonly glow = uniform(0);
  readonly folds: Fold[] = Array.from({ length: PETALS }, () => ({ lift: 0, bend: 0, long: 1 }));
  x = 0;
  y = 0;
  z = 0;
  r = 6;
  yaw = 0;
  private readonly geo = new T.BufferGeometry();
  private readonly at: T.BufferAttribute;
  private readonly normals: T.BufferAttribute;
  private readonly triangles: Uint16Array;

  constructor() {
    const row = NU + 1;
    const sheet = row * (NV + 1);
    const count = sheet * 2 * PETALS;
    this.at = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
    const lay = new Float32Array(count * 4);
    const index: number[] = [];
    let v = 0;
    for (let sheetAt = 0; sheetAt < PETALS * 2; sheetAt++) {
      const inner = sheetAt % 2;
      weave(index, v, inner === 1);
      for (let j = 0; j <= NV; j++)
        for (let i = 0; i <= NU; i++) lay.set([(i / NU) * 2 - 1, j / NV, inner, sheetAt >> 1], v++ * 4);
    }
    this.geo.setAttribute('position', this.at);
    this.normals = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
    this.geo.setAttribute('normal', this.normals);
    this.geo.setAttribute('aLay', new T.BufferAttribute(lay, 4));
    this.triangles = new Uint16Array(index);
    this.geo.setIndex(new T.BufferAttribute(this.triangles, 1));
    this.mesh = new T.Mesh(this.geo, this.skin());
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }
  /** Direction from the centre to the hinge of petal k. */
  turn(k: number): number {
    return this.yaw + ((k + 0.5) * 2 * Math.PI) / PETALS;
  }
  /** A point of petal k: `u` -1..1 across, `v` 0..1 from hinge to tip, on its back or inside. */
  spot(k: number, u: number, v: number, inner: boolean): PetalSpot {
    const { lift } = this.folds[k];
    const { r } = this;
    const turn = this.turn(k);
    const [ox, oz] = [Math.sin(turn), Math.cos(turn)];
    const { c, s, ahead, up } = spine(this.folds[k], r, v);
    const w = r * breadth(k, u, v);
    const cup = 0.3 * u * u * w * Math.min(1, Math.abs(lift));
    const off = bulge(k, u, v, inner, r) - cup;
    const [bx, by, bz] = [ox * s, c, oz * s];
    const t = u * w;
    return {
      p: [
        this.x + ox * (r - ahead) + oz * t + bx * off,
        this.y + up + by * off,
        this.z + oz * (r - ahead) - ox * t + bz * off,
      ],
      back: [bx, by, bz],
      tip: [-ox * c, s, -oz * c],
      side: [oz, 0, -ox],
    };
  }
  /** Bends the mesh to the present folds. */
  shape(): void {
    const p = this.at.array as Float32Array;
    for (let k = 0; k < PETALS; k++) this.fold(k, p);
    areaNormals(p, this.triangles, this.normals.array as Float32Array);
    this.at.needsUpdate = true;
    this.normals.needsUpdate = true;
  }
  private fold(k: number, p: Float32Array): void {
    const turn = this.turn(k);
    const ox = Math.sin(turn);
    const oz = Math.cos(turn);
    const r = this.r;
    const press = r * Math.min(1, Math.abs(this.folds[k].lift));
    let i = k * SHEET * 4;
    let a = k * SHEET * 6;
    let b = a + SHEET * 3;
    for (let j = 0; j <= NV; j++) {
      const { c, s, ahead, up } = spine(this.folds[k], r, along(j));
      const x = this.x + ox * (r - ahead);
      const y = this.y + up;
      const z = this.z + oz * (r - ahead);
      const nx = ox * s;
      const nz = oz * s;
      for (let n = 0; n <= NU; n++) {
        const t = r * PATTERN[i++];
        const cup = press * PATTERN[i++];
        const back = PATTERN[i++] - cup;
        const inside = r * PATTERN[i++] - cup;
        const px = x + oz * t;
        const pz = z - ox * t;
        p[a++] = px + nx * back;
        p[a++] = y + c * back;
        p[a++] = pz + nz * back;
        p[b++] = px + nx * inside;
        p[b++] = y + c * inside;
        p[b++] = pz + nz * inside;
      }
    }
  }
  private skin(): T.MeshStandardNodeMaterial {
    const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide });
    const lay = attribute<'vec4'>('aLay', 'vec4');
    const [u, v, inner, k] = [lay.x, lay.y, lay.z, lay.w];
    const r = 6.6;
    const flat = vec3(u.mul(v.oneMinus()).mul(4.7), v.mul(r), k.mul(7.3));
    const broad = fbm(flat.mul(0.6)).mul(0.5).add(0.5);
    const grit = snoise(flat.mul(3.4)).mul(0.5).add(0.5);
    const soil = mix(vec3(0.035, 0.022, 0.014), vec3(0.13, 0.09, 0.056), grit.mul(0.6).add(broad.mul(0.4)));
    const turf = mix(vec3(0.05, 0.062, 0.022), vec3(0.105, 0.12, 0.05), grit);
    const back = mix(soil, turf, smoothstep(0.55, 0.68, broad).mul(smoothstep(1, 0.86, u.abs())));
    const rib = v
      .mul(46)
      .add(snoise(flat.mul(0.9)).mul(0.9))
      .sin()
      .mul(0.5)
      .add(0.5);
    const veins = smoothstep(0.1, 0, snoise(flat.mul(1.7)).abs());
    const gum = smoothstep(0.62, 0.9, u.abs()).max(smoothstep(0.8, 0.95, v));
    const flesh = mix(vec3(0.022, 0.003, 0.004), vec3(0.1, 0.013, 0.013), rib.mul(0.7).add(grit.mul(0.3)));
    const inside = mix(flesh, vec3(0.085, 0.034, 0.026), gum.mul(0.8)).mul(veins.mul(-0.45).add(1));
    // a rim of torn earth all round the flesh
    const edge = smoothstep(0.93, 0.985, u.abs());
    m.colorNode = mix(back, mix(inside, soil, edge), inner);
    m.roughnessNode = mix(float(0.95), mix(float(0.62), float(0.95), edge).add(grit.mul(0.1)), inner);
    m.metalness = 0;
    m.emissiveNode = vec3(0.16, 0.008, 0.003)
      .mul(rib.oneMinus().pow(2).mul(v.oneMinus().pow(2)))
      .mul(inner.mul(edge.oneMinus()))
      .mul(this.glow);
    return m;
  }
}
