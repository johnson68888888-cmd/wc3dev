// Height-field terrain: one indexed XZ grid, fine over the play area and coarsening towards the horizon.
import * as THREE from 'three';

/** Grid extent and spacing, m: `step` within ±inner, growing linearly to `outerStep` at ±half. */
export interface FieldGrid {
  half: number;
  inner: number;
  step: number;
  outerStep: number;
}

/** Spacing-growing stops from `from` to `to`, stretched so the last one lands on `to` exactly. */
function coarsening(from: number, to: number, s0: number, s1: number): number[] {
  const out: number[] = [];
  for (let x = from; x < to - 1e-6; ) {
    x += s0 + ((s1 - s0) * (x - from)) / (to - from);
    out.push(x);
  }
  const k = (to - from) / (out[out.length - 1] - from);
  return out.map((x) => from + (x - from) * k);
}

/** Grid line positions from -half to half, symmetric around 0. */
export function fieldStops(g: FieldGrid): number[] {
  const inner = Math.min(g.inner, g.half);
  const n = Math.max(1, Math.ceil(inner / g.step));
  const side = Array.from({ length: n }, (_, i) => ((i + 1) * inner) / n);
  if (inner < g.half) side.push(...coarsening(inner, g.half, inner / n, g.outerStep));
  return [...side.map((x) => -x).reverse(), 0, ...side];
}

/** Terrain on the XZ plane at heights `h(x, z)`: indexed, smooth normals, no uv, faces up. */
export function heightField(g: FieldGrid, h: (x: number, z: number) => number): THREE.BufferGeometry {
  const s = fieldStops(g);
  const n = s.length;
  const pos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.set([s[i], h(s[i], s[j]), s[j]], (j * n + i) * 3);
  const idx: number[] = [];
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
