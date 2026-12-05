// Smooth vertex normals on the typed arrays: three's computeVertexNormals result bit for bit, without a Vector3
// read / write per corner (load builds hundreds of thousands of vertices).
import * as THREE from 'three';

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

/** Adds each triangle's (b → c) × (b → a) to its three corners. */
function accumulate(p: Float32Array, idx: ArrayLike<number>, nrm: Float32Array): void {
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const a = idx[t] * 3;
    const b = idx[t + 1] * 3;
    const c = idx[t + 2] * 3;
    const cbx = p[c] - p[b];
    const cby = p[c + 1] - p[b + 1];
    const cbz = p[c + 2] - p[b + 2];
    const abx = p[a] - p[b];
    const aby = p[a + 1] - p[b + 1];
    const abz = p[a + 2] - p[b + 2];
    const x = cby * abz - cbz * aby;
    const y = cbz * abx - cbx * abz;
    const z = cbx * aby - cby * abx;
    add(nrm, a, x, y, z);
    add(nrm, b, x, y, z);
    add(nrm, c, x, y, z);
  }
}

function add(nrm: Float32Array, v: number, x: number, y: number, z: number): void {
  nrm[v] += x;
  nrm[v + 1] += y;
  nrm[v + 2] += z;
}

/** Gives the three corners of each unindexed triangle its face normal. */
function faceNormals(p: Float32Array, nrm: Float32Array): void {
  for (let a = 0; a + 8 < p.length; a += 9) {
    const b = a + 3;
    const c = a + 6;
    const cbx = p[c] - p[b];
    const cby = p[c + 1] - p[b + 1];
    const cbz = p[c + 2] - p[b + 2];
    const abx = p[a] - p[b];
    const aby = p[a + 1] - p[b + 1];
    const abz = p[a + 2] - p[b + 2];
    const x = cby * abz - cbz * aby;
    const y = cbz * abx - cbx * abz;
    const z = cbx * aby - cby * abx;
    // set, not added: keeps the sign of a zero, as three does
    for (let v = a; v < a + 9; v += 3) {
      nrm[v] = x;
      nrm[v + 1] = y;
      nrm[v + 2] = z;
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
