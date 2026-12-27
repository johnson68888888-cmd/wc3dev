// Indexed meshes over vertex grids (tubes, shells of revolution, height fields): quad indices, smooth geometry.
import * as THREE from 'three/webgpu';
import { smoothNormals } from './normals.ts';

/**
 * Two triangles per cell of a vertex grid with `rows` × `cols` cells and `stride` vertices per row. Rows run
 * along i, columns along j; `wrap` joins the last column to the first, `flip` reverses the winding.
 */
export function gridIndex(
  rows: number,
  cols: number,
  stride: number,
  wrap = false,
  flip = false,
): Uint16Array | Uint32Array {
  // A 512 m field plus hills has over two million indices. Write into the final buffer directly.
  const Index = (rows + 1) * stride > 65535 ? Uint32Array : Uint16Array;
  const idx = new Index(rows * cols * 6);
  let o = 0;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const j1 = wrap ? (j + 1) % stride : j + 1;
      const a = i * stride + j;
      const b = i * stride + j1;
      const c = a + stride;
      const d = b + stride;
      const u = flip ? b : c;
      const v = flip ? c : b;
      idx[o++] = a;
      idx[o++] = u;
      idx[o++] = v;
      idx[o++] = v;
      idx[o++] = u;
      idx[o++] = d;
    }
  return idx;
}

/** Indexed geometry from flat xyz positions with smooth vertex normals. */
export function smoothGeo(pos: Float32Array, idx: Uint16Array | Uint32Array): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  smoothNormals(g);
  return g;
}
