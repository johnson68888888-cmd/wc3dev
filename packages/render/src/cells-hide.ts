// Takes single instances out of InstanceCells and puts them back: O(1) lookup via a lazy per-cells index and partial
// 64-byte GPU matrix upload instead of scanning every cell mesh and re-uploading full instance buffers.
import type { InstancedBufferAttribute, InstancedMesh, Matrix4 } from 'three/webgpu';
import type { InstanceCells } from './cells.ts';
import { uploadItem } from './instance.ts';

interface RowRef {
  buf: InstancedBufferAttribute;
  row: number;
}
const indexCache = new WeakMap<InstanceCells, Map<number, RowRef[]>>();

function refsOf(cells: InstanceCells, id: number): readonly RowRef[] | undefined {
  let map = indexCache.get(cells);
  if (!map) {
    map = new Map();
    for (const m of cells.group.children as InstancedMesh[]) {
      const ids = m.userData.ids as readonly number[];
      const buf = m.instanceMatrix;
      for (let k = 0; k < ids.length; k++) {
        const key = ids[k] as number;
        let list = map.get(key);
        if (!list) {
          list = [];
          map.set(key, list);
        }
        // LOD meshes inside one cell often share the same instanceMatrix attribute: avoid duplicate writes/uploads.
        if (!list.some((r) => r.buf === buf)) list.push({ buf, row: k });
      }
    }
    indexCache.set(cells, map);
  }
  return map.get(id);
}

/** Stops drawing instance `id` (its index in the constructor's matrices) in every level of `cells`. */
export function hideInstance(cells: InstanceCells, id: number): void {
  const refs = refsOf(cells, id);
  if (!refs) return;
  for (let i = 0; i < refs.length; i++) {
    const { buf, row } = refs[i] as RowRef;
    (buf.array as Float32Array).fill(0, row * 16, row * 16 + 16);
    uploadItem(buf, row);
  }
}

/** Draws instance `id` again with matrix `m` in every level (it was hidden, or changes size). */
export function showInstance(cells: InstanceCells, id: number, m: Matrix4): void {
  const refs = refsOf(cells, id);
  if (!refs) return;
  for (let i = 0; i < refs.length; i++) {
    const { buf, row } = refs[i] as RowRef;
    (buf.array as Float32Array).set(m.elements, row * 16);
    uploadItem(buf, row);
  }
}
