// InstanceCells helpers: grouping into cells, instance buffers, part variants, per-cell geometry and bounds.
import {
  Box3,
  BufferGeometry,
  type Color,
  type InstancedBufferAttribute,
  type InstancedMesh,
  type Matrix4,
  Vector3,
} from 'three/webgpu';

/** Writes the matrices (and colours) of `own` into im's instance buffers. */
export function fill(
  im: InstancedMesh,
  own: readonly number[],
  matrices: readonly Matrix4[],
  colors: readonly Color[] | null,
): void {
  for (let i = 0; i < own.length; i++) {
    im.setMatrixAt(i, matrices[own[i]]);
    if (colors) im.setColorAt(i, colors[own[i]]);
  }
}

/** The ids of `ids` whose variant is `variant`. */
export function variantIds(ids: readonly number[], variants: readonly number[] | undefined, variant: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ids.length; i++) if (variants?.[ids[i]] === variant) out.push(ids[i]);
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
