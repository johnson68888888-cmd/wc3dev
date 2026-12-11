// Armour plate primitive: a thick shell over a surface of revolution (profile × azimuth) with a bevelled rim, so plates
// read as forged metal with real edges instead of bare cylinders and spheres. Face and bevel come back separately: the
// bevel takes a lighter colour (worn edges).
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

type Fn = (t: number) => number;

/** A shell patch: profile `prof(v) -> [y, radius scale]`, azimuth a0..a1 (0 = +Z front), radii rx / rz. */
export interface ShellOpts {
  prof: (v: number) => readonly [number, number];
  rx: number;
  rz: number;
  a0: number;
  a1: number;
  /** outline: v range per u (a pointed or scalloped edge), default 0..1 */
  v0?: Fn;
  v1?: Fn;
  /** plate thickness (m, default 0.012) and bevel width (m, default 0.007) */
  thick?: number;
  bevel?: number;
  /** centre crease: extra radius at the middle of the azimuth range (share of the radius) */
  ridge?: number;
  /** extra radius (share) over the patch: folds, flutes, dents */
  bump?: (u: number, v: number) => number;
  /** grid resolution across / down (default 12 / 8) */
  nu?: number;
  nv?: number;
  /** outer face only, no back or rim (distant LODs and shadow proxies) */
  lite?: boolean;
}

/** The two looks of a plate: main face and back, and the lighter bevelled edge. */
export interface Shell {
  face: THREE.BufferGeometry;
  edge: THREE.BufferGeometry;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

class Surface {
  private readonly o: ShellOpts;
  private readonly sign: number;
  constructor(o: ShellOpts) {
    this.o = o;
    const c = this.raw(0.5, 0.5);
    const n = this.rawNormal(0.5, 0.5);
    const y0 = (o.prof(0)[0] + o.prof(1)[0]) / 2;
    this.sign = n[0] * c[0] + n[1] * (c[1] - y0) + n[2] * c[2] >= 0 ? 1 : -1;
  }
  raw(u: number, v: number): Vec3 {
    const o = this.o;
    const a = lerp(o.a0, o.a1, u);
    const [y, s] = o.prof(lerp(o.v0?.(u) ?? 0, o.v1?.(u) ?? 1, v));
    const r = s * (1 + (o.ridge ?? 0) * (1 - Math.abs(2 * u - 1)) + (o.bump?.(u, v) ?? 0));
    return [o.rx * r * Math.sin(a), y, o.rz * r * Math.cos(a)];
  }
  private rawNormal(u: number, v: number): Vec3 {
    const e = 1e-3;
    const pu = this.raw(Math.min(1, u + e), v);
    const mu = this.raw(Math.max(0, u - e), v);
    const pv = this.raw(u, Math.min(1, v + e));
    const mv = this.raw(u, Math.max(0, v - e));
    const du = [pu[0] - mu[0], pu[1] - mu[1], pu[2] - mu[2]];
    const dv = [pv[0] - mv[0], pv[1] - mv[1], pv[2] - mv[2]];
    const n: Vec3 = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }
  /** Outward unit normal of the outer surface. */
  out(u: number, v: number): Vec3 {
    const n = this.rawNormal(u, v);
    return [n[0] * this.sign, n[1] * this.sign, n[2] * this.sign];
  }
  /** Point d metres inside the outer surface. */
  at(u: number, v: number, d: number): Vec3 {
    const p = this.raw(u, v);
    const n = this.rawNormal(u, v);
    const k = d * this.sign;
    return [p[0] - n[0] * k, p[1] - n[1] * k, p[2] - n[2] * k];
  }
}

/** Flips the winding when most triangles face against `want(vertex)` (outward / inward / off the rim). */
function orient(pts: number[], idx: number[], want: (vtx: number) => Vec3): void {
  let score = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const e1 = [pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]];
    const e2 = [pts[c] - pts[a], pts[c + 1] - pts[a + 1], pts[c + 2] - pts[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const w = want(idx[t]);
    score += Math.sign(n[0] * w[0] + n[1] * w[1] + n[2] * w[2]);
  }
  if (score >= 0) return;
  for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
}

function build(pts: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Grid over (u, v) in [u0, u1] × [v0, v1] at depth d (flip: back face winding). */
function grid(
  S: Surface,
  r: readonly number[],
  d: number,
  nu: number,
  nv: number,
  flip: boolean,
): THREE.BufferGeometry {
  const pts: number[] = [];
  const idx: number[] = [];
  const uv: [number, number][] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      uv.push([lerp(r[0], r[1], i / nu), lerp(r[2], r[3], j / nv)]);
      pts.push(...S.at(uv[uv.length - 1][0], uv[uv.length - 1][1], d));
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
    }
  }
  const k = flip ? -1 : 1;
  orient(pts, idx, (q) => S.out(uv[q][0], uv[q][1]).map((x) => x * k) as unknown as Vec3);
  return build(pts, idx);
}

/** (u, v) round the border of the rectangle r, nu / nv steps per side. */
function loop(r: readonly number[], nu: number, nv: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < nu; i++) out.push([lerp(r[0], r[1], i / nu), r[2]]);
  for (let j = 0; j < nv; j++) out.push([r[1], lerp(r[2], r[3], j / nv)]);
  for (let i = nu; i > 0; i--) out.push([lerp(r[0], r[1], i / nu), r[3]]);
  for (let j = nv; j > 0; j--) out.push([r[0], lerp(r[2], r[3], j / nv)]);
  return out;
}

/** Strip joining two border loops (same length) at depths da / db, facing off the plate (`off[k]`). */
function band(
  S: Surface,
  A: [number, number][],
  da: number,
  B: [number, number][],
  db: number,
  off: readonly Vec3[],
): THREE.BufferGeometry {
  const pts: number[] = [];
  const idx: number[] = [];
  const n = A.length;
  for (let k = 0; k < n; k++) pts.push(...S.at(A[k][0], A[k][1], da), ...S.at(B[k][0], B[k][1], db));
  for (let k = 0; k < n; k++) {
    const [a, b] = [k * 2, ((k + 1) % n) * 2];
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  orient(pts, idx, (q) => off[q >> 1]);
  return build(pts, idx);
}

/** A bevelled, thick shell patch (see ShellOpts). */
export function shellGeo(o: ShellOpts): Shell {
  const S = new Surface(o);
  const nu = o.nu ?? 12;
  const nv = o.nv ?? 8;
  const thick = o.thick ?? 0.012;
  const bev = o.bevel ?? 0.007;
  const span = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1;
  const eu = Math.min(0.3, bev / span(S.at(0, 0.5, 0), S.at(1, 0.5, 0)));
  const ev = Math.min(0.3, bev / span(S.at(0.5, 0, 0), S.at(0.5, 1, 0)));
  const full = [0, 1, 0, 1];
  if (o.lite) return { face: grid(S, full, 0, nu, nv, false), edge: new THREE.BufferGeometry() };
  const inset = [eu, 1 - eu, ev, 1 - ev];
  const face = [grid(S, inset, 0, nu, nv, false), grid(S, full, thick, nu, nv, true)];
  const outer = loop(full, nu, nv);
  const inner = loop(inset, nu, nv);
  const off = outer.map(([u, v], k): Vec3 => {
    const a = S.at(inner[k][0], inner[k][1], 0);
    const b = S.at(u, v, 0);
    return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  });
  const edge = [band(S, inner, 0, outer, bev * 0.7, off), band(S, outer, bev * 0.7, outer, thick, off)];
  return { face: merge(face), edge: merge(edge) };
}

function merge(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  for (const g of gs) {
    const base = pos.length / 3;
    pos.push(...g.getAttribute('position').array);
    nrm.push(...g.getAttribute('normal').array);
    for (const i of g.index?.array ?? []) idx.push(i + base);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setIndex(idx);
  return out;
}

/** Profile helpers: an elliptic arc from latitude b0 to b1 (rad), and a straight taper from y0 / s0 to y1 / s1. */
export const arc =
  (b0: number, b1: number, ry: number, yc: number) =>
  (v: number): readonly [number, number] => {
    const b = lerp(b0, b1, v);
    return [yc + ry * Math.sin(b), Math.cos(b)];
  };
export const taper =
  (y0: number, s0: number, y1: number, s1: number) =>
  (v: number): readonly [number, number] => [lerp(y0, y1, v), lerp(s0, s1, v)];
