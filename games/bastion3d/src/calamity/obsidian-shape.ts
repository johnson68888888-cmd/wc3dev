// The shapes of the black glass: a pane already broken into cells, and a blade.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';

type P = readonly [number, number];
/** A pane breaks from one point: how far each ring of its cells lies from there, and how many are in it. */
const FROM: P = [0.08, -0.12];
const RINGS = [
  [0.05, 3],
  [0.17, 7],
  [0.36, 9],
  [0.62, 13],
] as const;

/** `poly` on the side of the line halfway between `a` and `b` that is nearer to `a`. */
function nearer(poly: readonly P[], a: P, b: P): P[] {
  const [nx, ny] = [b[0] - a[0], b[1] - a[1]];
  const mid = (nx * (a[0] + b[0]) + ny * (a[1] + b[1])) / 2;
  const off = (p: P) => p[0] * nx + p[1] * ny - mid;
  const out: P[] = [];
  for (const [i, p] of poly.entries()) {
    const q = poly[(i + 1) % poly.length];
    const [d, e] = [off(p), off(q)];
    if (d <= 0) out.push(p);
    if (d < 0 !== e < 0) out.push([p[0] + ((q[0] - p[0]) * d) / (d - e), p[1] + ((q[1] - p[1]) * d) / (d - e)]);
  }
  return out;
}
class Mesher {
  readonly p: number[] = [];
  readonly n: number[] = [];
  /** Middle of the cell, its own chance, and 0 at its rim to 1 in its middle. */
  readonly cell: number[] = [];
  face(points: readonly (readonly [number, number, number, number])[], n: readonly number[], cell: readonly number[]) {
    for (const [x, y, z, e] of points) {
      this.p.push(x, y, z);
      this.n.push(n[0], n[1], n[2]);
      this.cell.push(cell[0], cell[1], cell[2], e);
    }
  }
  done(): T.InstancedBufferGeometry {
    const geo = new T.InstancedBufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('aCell', new T.Float32BufferAttribute(this.cell, 4));
    return geo;
  }
}
/** Piece `k` of the pane: what lies nearer to its seed than to any other. */
function addCell(out: Mesher, seeds: readonly P[], k: number): void {
  const a = seeds[k];
  let poly: P[] = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  for (const [j, b] of seeds.entries()) if (j !== k) poly = nearer(poly, a, b);
  if (poly.length < 3) return;
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const cell = [cx, cy, dice(k, 3)];
  for (const [i, p] of poly.entries()) {
    const q = poly[(i + 1) % poly.length];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const long = Math.hypot(dx, dy);
    if (long < 1e-4) continue;
    const rim = (r: P, z: number) => [r[0], r[1], z, 0] as const;
    out.face([[cx, cy, 0.5, 1], rim(p, 0.5), rim(q, 0.5)], [0, 0, 1], cell);
    out.face([[cx, cy, -0.5, 1], rim(q, -0.5), rim(p, -0.5)], [0, 0, -1], cell);
    const side = [dy / long, -dx / long, 0];
    out.face([rim(p, 0.5), rim(p, -0.5), rim(q, -0.5)], side, cell);
    out.face([rim(p, 0.5), rim(q, -0.5), rim(q, 0.5)], side, cell);
  }
}
/** One by one, one thick, all in pieces that fit each other. */
export function paneGeometry(): T.InstancedBufferGeometry {
  const seeds: P[] = RINGS.flatMap(([r, n], ring) =>
    Array.from({ length: n }, (_, k): P => {
      const j = ring * 31 + k;
      const turn = ((k + 0.75 * (dice(j, 1) - 0.5)) / n) * Math.PI * 2 + ring * 0.7;
      const far = r * (0.82 + 0.36 * dice(j, 2));
      return [FROM[0] + Math.cos(turn) * far, FROM[1] + Math.sin(turn) * far];
    }).filter(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) < 0.56),
  );
  const out = new Mesher();
  for (let k = 0; k < seeds.length; k++) addCell(out, seeds, k);
  return out.done();
}
type Q = readonly [number, number, number, number];
/** A blade one long along +y, one wide and one thick, its point up. */
export function bladeGeometry(): T.InstancedBufferGeometry {
  const out = new Mesher();
  const quarters = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const;
  for (const [sx, sz] of quarters)
    for (const end of [0.5, -0.5]) {
      const edge: Q = [sx * 0.5, -0.22, 0, 0];
      const ridge: Q = [0, -0.16, sz * 0.5, 1];
      const tip: Q = [0, end, 0, 0.1];
      facet(out, sx * sz * end > 0 ? [tip, ridge, edge] : [tip, edge, ridge], sx);
    }
  return out.done();
}
function facet(out: Mesher, tri: readonly Q[], sx: number): void {
  const [p, q, r] = tri.map((v) => new T.Vector3(v[0], v[1], v[2]));
  const n = q.sub(p).cross(r.sub(p)).normalize();
  if (n.x * sx < 0) n.negate();
  out.face(tri, n.toArray(), [0, 0, 0.5]);
}
