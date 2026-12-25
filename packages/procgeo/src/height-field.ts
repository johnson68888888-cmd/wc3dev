// Height-field terrain: one indexed XZ grid, fine over the play area and coarsening towards the horizon.
import { fbm3, smooth } from '@wc3dev/core';
import type * as THREE from 'three/webgpu';
import { gridIndex, smoothGeo } from './grid-mesh.ts';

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
  for (let j = 0, k = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      pos[k++] = s[i];
      pos[k++] = h(s[i], s[j]);
      pos[k++] = s[j];
    }
  return smoothGeo(pos, gridIndex(n - 1, n - 1, n));
}

/** Ground relief, m: `bump` × fbm(xz × `bumpK`, `bumpOct` octaves) everywhere, plus hills of `base` ± `amp` ×
 *  fbm(xz × `hillK`) that rise as the edge distance goes from `from` to `full`. */
export interface Hills {
  readonly bump: number;
  readonly bumpK: number;
  readonly bumpOct: number;
  readonly from: number;
  readonly full: number;
  readonly hillK: number;
  readonly amp: number;
  readonly base: number;
}
/** Height at (x, z) for edge distance `e` (the caller picks the metric: square or round arena). */
export function hillsH(x: number, z: number, e: number, h: Hills): number {
  const bump = h.bump * fbm3(x * h.bumpK, 0, z * h.bumpK, h.bumpOct);
  const rise = smooth(h.from, h.full, e);
  return rise ? bump + rise * (fbm3(x * h.hillK, 5, z * h.hillK, 3) * h.amp + h.base) : bump;
}
