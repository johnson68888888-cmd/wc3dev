// InstanceCells helpers: instance buffers, part variants, per-cell attribute geometry and instance bounds.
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
