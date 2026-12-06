// Indexed meshes over vertex grids (tubes, shells of revolution, height fields): quad indices, smooth geometry.
import * as THREE from 'three/webgpu';
import { smoothNormals } from './normals.ts';

/**
 * Two triangles per cell of a vertex grid with `rows` × `cols` cells and `stride` vertices per row. Rows run
 * along i, columns along j; `wrap` joins the last column to the first, `flip` reverses the winding.
 */
export function gridIndex(rows: number, cols: number, stride: number, wrap = false, flip = false): number[] {
  const idx: number[] = [];
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const j1 = wrap ? (j + 1) % stride : j + 1;
      const a = i * stride + j;
      const b = i * stride + j1;
      const c = a + stride;
      const d = b + stride;
      if (flip) idx.push(a, b, c, c, b, d);
      else idx.push(a, c, b, b, c, d);
    }
  return idx;
}

/** Indexed geometry from flat xyz positions with smooth vertex normals. */
export function smoothGeo(pos: Float32Array | number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  smoothNormals(g);
  return g;
}
