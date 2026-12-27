// Takes single instances out of InstanceCells and puts them back: O(1) lookup via a lazy per-cells index and partial
// 64-byte GPU matrix upload instead of scanning every cell mesh and re-uploading full instance buffers.
import type { InstancedBufferAttribute, InstancedMesh, Matrix4 } from 'three/webgpu';
import type { InstanceCells } from './cells.ts';
import { uploadItem } from './instance.ts';

interface Rows {
  buffers: InstancedBufferAttribute[];
  head: Uint32Array;
  links: Uint32Array;
}
const indexCache = new WeakMap<InstanceCells, Rows>();

// One list per original id, including compacted variants and far patches. Many LOD parts share a matrix buffer.
// Walk each distinct buffer just once and avoid allocating arrays and records per instance on the first hit.
function build(cells: InstanceCells): Rows {
  const unique = new Map<InstancedBufferAttribute, readonly number[]>();
  let count = 0;
  for (const m of cells.group.children as InstancedMesh[]) {
    if (unique.has(m.instanceMatrix)) continue;
    const ids = m.userData.ids as readonly number[];
    unique.set(m.instanceMatrix, ids);
    count += ids.length;
  }
  const buffers: InstancedBufferAttribute[] = [];
  const head = new Uint32Array(cells.instanceCount);
  const links = new Uint32Array(1 + 3 * count);
  let p = 1; // 0 ends a list
  for (const [buf, ids] of unique) {
    const b = buffers.push(buf) - 1;
    for (let row = 0; row < ids.length; row++) {
      const key = ids[row] as number;
      links[p] = head[key];
      head[key] = p;
      links[p + 1] = b;
      links[p + 2] = row;
      p += 3;
    }
  }
  const rows = { buffers, head, links };
  indexCache.set(cells, rows);
  return rows;
}

function write(cells: InstanceCells, id: number, matrix?: Matrix4): void {
  const { buffers, head, links } = indexCache.get(cells) ?? build(cells);
  for (let p = head[id]; p; p = links[p]) {
    const buf = buffers[links[p + 1]] as InstancedBufferAttribute;
    const row = links[p + 2];
    if (matrix) buf.array.set(matrix.elements, row * 16);
    else buf.array.fill(0, row * 16, row * 16 + 16);
    uploadItem(buf, row);
  }
}

/** Stops drawing instance `id` (its index in the constructor's matrices) in every level of `cells`. */
export function hideInstance(cells: InstanceCells, id: number): void {
  write(cells, id);
}

/** Draws instance `id` again with matrix `m` in every level (it was hidden, or changes size). */
export function showInstance(cells: InstanceCells, id: number, m: Matrix4): void {
  write(cells, id, m);
}
