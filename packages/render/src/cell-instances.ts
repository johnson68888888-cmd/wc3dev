// InstanceCells helpers: grouping into cells, instance buffers, part variants, per-cell geometry and bounds.
import {
  Box3,
  BufferGeometry,
  type Color,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  type Matrix4,
  Vector3,
} from 'three/webgpu';

/** An instanced mesh without a buffer yet: three's constructor writes an identity matrix per instance, which every
 *  caller here replaces at once (a third of a second of bastion3d's start). */
export function bareInstances(geo: BufferGeometry, mat: Material, count: number): InstancedMesh {
  const im = new InstancedMesh(geo, mat, 0);
  im.count = count;
  return im;
}

/** Gives im its instance buffers: the matrices (and colours) of `own`. */
export function fill(
  im: InstancedMesh,
  own: readonly number[],
  matrices: readonly Matrix4[],
  colors: readonly Color[] | null,
): void {
  const at = new Float32Array(own.length * 16);
  for (let i = 0; i < own.length; i++) {
    const e = matrices[own[i]].elements;
    for (let k = 0; k < 16; k++) at[i * 16 + k] = e[k];
  }
  im.instanceMatrix = new InstancedBufferAttribute(at, 16);
  if (colors) for (let i = 0; i < own.length; i++) im.setColorAt(i, colors[own[i]]);
}

/** The ids of `ids` whose variant is `variant`. */
export function variantIds(ids: readonly number[], variants: readonly number[] | undefined, variant: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ids.length; i++) if (variants?.[ids[i]] === variant) out.push(ids[i]);
  return out;
}

/** The `attrs` values of `ids`, one attribute each. */
export function instanceAttributes(
  ids: readonly number[],
  attrs: Readonly<Record<string, { size: number; data: ArrayLike<number> }>>,
): Record<string, InstancedBufferAttribute> {
  const out: Record<string, InstancedBufferAttribute> = {};
  for (const [name, { size, data }] of Object.entries(attrs)) {
    const a = new InstancedBufferAttribute(new Float32Array(ids.length * size), size);
    const dst = a.array;
    for (let i = 0; i < ids.length; i++) {
      const src = ids[i] * size;
      for (let k = 0; k < size; k++) dst[i * size + k] = data[src + k];
    }
    out[name] = a;
  }
  return out;
}

/** `geo`'s attributes and index plus the per-instance `extra` attributes, as a geometry of its own. */
export function cellGeometry(geo: BufferGeometry, extra: Record<string, InstancedBufferAttribute>): BufferGeometry {
  const g = new BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) g.setAttribute(name, a);
  for (const [name, a] of Object.entries(extra)) g.setAttribute(name, a);
  g.setIndex(geo.index);
  return g;
}

/** Numeric cell key = cx * stride + cz (|cell index| < 2^25); the Map keeps first-occurrence order. */
const CELL_STRIDE = 2 ** 26;

/** `ids` grouped by the ground cell of edge `size` their matrix stands in. */
export function groupCells(ids: readonly number[], matrices: readonly Matrix4[], size: number): number[][] {
  const groups = new Map<number, number[]>();
  for (const i of ids) {
    const e = matrices[i].elements;
    const key = Math.floor(e[12] / size) * CELL_STRIDE + Math.floor(e[14] / size);
    const own = groups.get(key);
    if (own) own.push(i);
    else groups.set(key, [i]);
  }
  return [...groups.values()];
}

/** The ids of several groups as one list whose every prefix holds the same share of each group. */
export function spread(groups: readonly (readonly number[])[]): number[] {
  const rows = groups.flatMap((g) => g.map((id, i) => ({ id, at: (i + 0.5) / g.length })));
  return rows.sort((a, b) => a.at - b.at).map((r) => r.id);
}

/** Ground rectangle of the instance positions (centre + half extents) and the centre height of their `box`. */
export interface CellRect {
  x: number;
  y: number;
  z: number;
  hx: number;
  hz: number;
}
export function cellRect(ids: readonly number[], matrices: readonly Matrix4[], box: Box3): CellRect {
  let x0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let z0 = Number.POSITIVE_INFINITY;
  let z1 = Number.NEGATIVE_INFINITY;
  for (const id of ids) {
    const e = matrices[id].elements;
    x0 = Math.min(x0, e[12]);
    x1 = Math.max(x1, e[12]);
    z0 = Math.min(z0, e[14]);
    z1 = Math.max(z1, e[14]);
  }
  const y = (box.min.y + box.max.y) / 2;
  return { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
}

/** Bounds of every part of every level. */
export function partsBox(levels: readonly { parts: readonly { geo: BufferGeometry }[] }[]): Box3 {
  const box = new Box3();
  for (const lv of levels)
    for (const { geo } of lv.parts) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      box.union(geo.boundingBox as Box3);
    }
  return box;
}

/** World box of `part` placed by each of `matrices[ids]`: Box3.applyMatrix4 per instance without its 8 corners. */
export function instancesBox(part: Box3, ids: readonly number[], matrices: readonly Matrix4[]): Box3 {
  const c = part.getCenter(new Vector3());
  const h = part.getSize(new Vector3()).multiplyScalar(0.5);
  const lo = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const hi = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const id of ids) {
    const e = matrices[id].elements;
    // centre moves with the matrix; the half extents through its absolute 3 x 3 part (exact for an affine matrix)
    for (let r = 0; r < 3; r++) {
      const m = e[r] * c.x + e[4 + r] * c.y + e[8 + r] * c.z + e[12 + r];
      const x = Math.abs(e[r]) * h.x + Math.abs(e[4 + r]) * h.y + Math.abs(e[8 + r]) * h.z;
      lo[r] = Math.min(lo[r], m - x);
      hi[r] = Math.max(hi[r], m + x);
    }
  }
  return new Box3(new Vector3().fromArray(lo), new Vector3().fromArray(hi));
}

/** Meshes of the hidden state (shown = -1); shared so update() allocates nothing. */
const NONE: readonly InstancedMesh[] = [];

export interface Cell {
  /** World bounds of every part of every instance (tighter than three's per-mesh bounding sphere). */
  box: Box3;
  /** The eye's distance to it picks the level. */
  rect: CellRect;
  /** Meshes per level. */
  meshes: InstancedMesh[][];
  /** Shown level, -1 = hidden (outside the frustum). */
  shown: number;
  /** Level to show, unless `Square.far` stands in. */
  want: number;
}

/** Cells next to each other that one mesh per part can stand in for. */
export interface Square {
  box: Box3;
  cells: Cell[];
  /** All instances of the cells at the last level. */
  far: InstancedMesh[] | null;
  farShown: boolean;
}

/** Shows the meshes of `level` (-1: none) instead of those shown now. */
function show(c: Cell, level: number): void {
  if (level === c.shown) return;
  for (const m of c.meshes[c.shown] ?? NONE) m.visible = false;
  for (const m of c.meshes[level] ?? NONE) m.visible = true;
  c.shown = level;
}

/** Shows each cell at its `want`, or `far` alone if every cell in view (two or more) wants the last level. */
export function showSquare(q: Square, last: number): void {
  let seen = 0;
  let distant = 0;
  for (const c of q.cells) {
    if (c.want >= 0) seen++;
    if (c.want === last) distant++;
  }
  const merged = q.far !== null && seen > 1 && distant === seen;
  for (const c of q.cells) show(c, merged ? -1 : c.want);
  if (merged === q.farShown) return;
  q.farShown = merged;
  for (const m of q.far ?? NONE) m.visible = merged;
}
