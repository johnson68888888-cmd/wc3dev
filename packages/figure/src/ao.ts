// Baked ambient occlusion: darkens vertex colours where the figure shades itself (under pauldrons, inside the cape,
// between the legs, in armour seams) by marching rays through a voxel grid of its own triangles. No shader cost.
import type * as THREE from 'three/webgpu';
import { PART } from './rig.ts';

export interface AoOpts {
  /** how much a fully occluded vertex darkens, 0..1 (default 0.6) */
  strength?: number;
  /** longest ray (m, default 0.3) */
  reach?: number;
  /** rays per vertex (default 12) */
  rays?: number;
  /** voxel size (m, default 0.025) */
  cell?: number;
}

interface Grid {
  occ: Uint8Array;
  min: [number, number, number];
  dim: [number, number, number];
  cell: number;
}

function gridOf(pos: THREE.BufferAttribute, pad: number, cell: number): Grid {
  const min: [number, number, number] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const max = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (let i = 0; i < pos.count; i++) {
    for (let c = 0; c < 3; c++) {
      const v = pos.array[i * 3 + c];
      min[c] = Math.min(min[c], v - pad);
      max[c] = Math.max(max[c], v + pad);
    }
  }
  const dim: [number, number, number] = [0, 1, 2].map((c) => Math.ceil((max[c] - min[c]) / cell) + 1) as never;
  return { occ: new Uint8Array(dim[0] * dim[1] * dim[2]), min, dim, cell };
}

function cellAt(g: Grid, x: number, y: number, z: number): number {
  const i = Math.floor((x - g.min[0]) / g.cell);
  const j = Math.floor((y - g.min[1]) / g.cell);
  const k = Math.floor((z - g.min[2]) / g.cell);
  if (i < 0 || j < 0 || k < 0 || i >= g.dim[0] || j >= g.dim[1] || k >= g.dim[2]) return -1;
  return (k * g.dim[1] + j) * g.dim[0] + i;
}

/** Marks the voxels a triangle passes through (barycentric samples about a cell apart). */
function rasterise(g: Grid, pos: THREE.BufferAttribute, tri: ArrayLike<number>, skip: (v: number) => boolean): void {
  const p = pos.array;
  for (let t = 0; t < tri.length; t += 3) {
    const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3];
    if (skip(tri[t])) continue;
    const e = Math.max(
      Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]),
      Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]),
      Math.hypot(p[b] - p[c], p[b + 1] - p[c + 1], p[b + 2] - p[c + 2]),
    );
    const n = Math.min(48, Math.ceil(e / g.cell) + 1);
    for (let i = 0; i <= n; i++) {
      for (let j = 0; i + j <= n; j++) {
        const u = i / n;
        const v = j / n;
        const w = 1 - u - v;
        const q = cellAt(
          g,
          p[a] * w + p[b] * u + p[c] * v,
          p[a + 1] * w + p[b + 1] * u + p[c + 1] * v,
          p[a + 2] * w + p[b + 2] * u + p[c + 2] * v,
        );
        if (q >= 0) g.occ[q] = 1;
      }
    }
  }
}

/** Cosine-weighted hemisphere directions about +Z (golden-angle spiral). */
function hemisphere(n: number): Float32Array {
  const d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + 0.5) / n);
    const a = i * 2.399963;
    d.set([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)], i * 3);
  }
  return d;
}

/** Share of rays (weighted by nearness) that hit the figure within `reach` from point p along unit normal n. */
function occlusion(g: Grid, p: readonly number[], n: readonly number[], dirs: Float32Array, reach: number): number {
  const [nx, ny, nz] = n;
  // orthonormal basis about n (Duff et al. 2017)
  const s = nz >= 0 ? 1 : -1;
  const a = -1 / (s + nz);
  const b = nx * ny * a;
  const [ux, uy, uz] = [1 + s * nx * nx * a, s * b, -s * nx];
  const [vx, vy, vz] = [b, s + ny * ny * a, -ny];
  const off = g.cell * 2;
  const [ox, oy, oz] = [p[0] + nx * off, p[1] + ny * off, p[2] + nz * off];
  let occ = 0;
  for (let r = 0; r < dirs.length; r += 3) {
    const [x, y, z] = [dirs[r], dirs[r + 1], dirs[r + 2]];
    const dx = ux * x + vx * y + nx * z;
    const dy = uy * x + vy * y + ny * z;
    const dz = uz * x + vz * y + nz * z;
    // steps grow with distance: far occluders only need to be found, not placed exactly
    for (let t = g.cell; t <= reach; t += g.cell * (1 + (2 * t) / reach)) {
      if (g.occ[cellAt(g, ox + dx * t, oy + dy * t, oz + dz * t)] === 1) {
        occ += 1 - t / reach;
        break;
      }
    }
  }
  return occ / (dirs.length / 3);
}

/** Multiplies the figure's vertex colours by baked occlusion (the weapon casts none: it moves). In place. */
export function bakeAO(geo: THREE.BufferGeometry, o: AoOpts = {}): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nrm = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  const part = geo.getAttribute('aPart');
  const reach = o.reach ?? 0.3;
  const g = gridOf(pos, reach, o.cell ?? 0.025);
  const tri = geo.index?.array ?? Uint32Array.from({ length: pos.count }, (_, i) => i);
  rasterise(g, pos, tri, (v) => part?.getX(v) === PART.weapon);
  const dirs = hemisphere(o.rays ?? 12);
  const k = o.strength ?? 0.6;
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const occ = occlusion(g, p, [nrm.getX(i), nrm.getY(i), nrm.getZ(i)], dirs, reach);
    const f = 1 - k * Math.min(1, occ * 1.6);
    col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f);
  }
  col.needsUpdate = true;
}
