// Takes single instances out of InstanceCells: the meshes keep their row order, so a hidden row is a zeroed matrix.
import type { InstancedMesh } from 'three/webgpu';
import type { InstanceCells } from './cells.ts';

/** Stops drawing instance `id` (its index in the constructor's matrices) in every level of `cells`. */
export function hideInstance(cells: InstanceCells, id: number): void {
  for (const m of cells.group.children as InstancedMesh[]) {
    const k = (m.userData.ids as readonly number[]).indexOf(id);
    if (k < 0) continue;
    (m.instanceMatrix.array as Float32Array).fill(0, k * 16, k * 16 + 16);
    m.instanceMatrix.needsUpdate = true;
  }
}
