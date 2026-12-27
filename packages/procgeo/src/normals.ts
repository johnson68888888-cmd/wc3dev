// Smooth vertex normals on the typed arrays: three's computeVertexNormals result bit for bit, without a Vector3
// read / write per corner (load builds hundreds of thousands of vertices).
import * as THREE from 'three/webgpu';

/** Sets `normal` to area-weighted smooth vertex normals (per-face for unindexed geometry), like three does. */
export function smoothNormals(g: THREE.BufferGeometry): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const p = pos.array as Float32Array;
  // accumulate in float32, as three does through the attribute, so every rounding step matches
  const nrm = new Float32Array(pos.count * 3);
  const idx = g.index?.array;
  if (idx) accumulate(p, idx, nrm);
  else faceNormals(p, nrm);
  normalize(nrm);
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
}

/** Update packed indexed triangles in place. Preserve the buffers already bound to a moving surface. */
export function areaNormals(p: Float32Array, tri: Uint16Array | Uint32Array, n: Float32Array): void {
  n.fill(0);
  accumulate(p, tri, n);
  normalize(n);
}

/** Adds each triangle's face normal to its three corners. */
function accumulate(p: Float32Array, idx: ArrayLike<number>, nrm: Float32Array): void {
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const a = idx[t] * 3;
    const b = idx[t + 1] * 3;
    const c = idx[t + 2] * 3;
    faceNormal(p, a, b, c);
    add(nrm, a);
    add(nrm, b);
    add(nrm, c);
  }
}

/** Triangle (a, b, c)'s (b → c) × (b → a), written by faceNormal (module scratch: no allocation per triangle). */
const fn = { x: 0, y: 0, z: 0 };
function faceNormal(p: Float32Array, a: number, b: number, c: number): void {
  const cbx = p[c] - p[b];
  const cby = p[c + 1] - p[b + 1];
  const cbz = p[c + 2] - p[b + 2];
  const abx = p[a] - p[b];
  const aby = p[a + 1] - p[b + 1];
  const abz = p[a + 2] - p[b + 2];
  fn.x = cby * abz - cbz * aby;
  fn.y = cbz * abx - cbx * abz;
  fn.z = cbx * aby - cby * abx;
}

function add(nrm: Float32Array, v: number): void {
  nrm[v] += fn.x;
  nrm[v + 1] += fn.y;
  nrm[v + 2] += fn.z;
}

/** Gives the three corners of each unindexed triangle its face normal. */
function faceNormals(p: Float32Array, nrm: Float32Array): void {
  for (let a = 0; a + 8 < p.length; a += 9) {
    const b = a + 3;
    const c = a + 6;
    faceNormal(p, a, b, c);
    // set, not added: keeps the sign of a zero, as three does
    for (let v = a; v < a + 9; v += 3) {
      nrm[v] = fn.x;
      nrm[v + 1] = fn.y;
      nrm[v + 2] = fn.z;
    }
  }
}

/** Unit length each normal; zero ones stay zero (Vector3.normalize). */
function normalize(nrm: Float32Array): void {
  for (let v = 0; v < nrm.length; v += 3) {
    const x = nrm[v];
    const y = nrm[v + 1];
    const z = nrm[v + 2];
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    nrm[v] = x * s;
    nrm[v + 1] = y * s;
    nrm[v + 2] = z * s;
  }
}
