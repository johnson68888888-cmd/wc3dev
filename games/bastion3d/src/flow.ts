// Zombie flow field (multi-source Dijkstra from player buildings) and A* for soldiers.
import { createMinHeap } from '@wc3dev/core';
import { blockedAt, cellIdx, cx2w, gBld, gBlock, inMap, N, NN } from './grid.ts';
import { BLD } from './buildings.ts';

/** A soldier path: world-space waypoints. */
export type Path = [number, number][];
export const fDist = new Float32Array(NN).fill(Infinity);
export const fNext = new Int32Array(NN).fill(-1);
/** dx, dz, step length */
const DIRS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];
export const FLOW = { dirty: true, last: -1, soft: false, softT: 0 }; // soft: wall hp changed, recompute the flow field soon
const flowHeap = createMinHeap(NN * 2);
// Cost to step into cell c (Infinity = impassable). Walls are passable at a cost: zombies break through them.
function stepCost(c: number): number {
  const b = gBlock[c];
  if (b === 0) return 1;
  if (b === 1) return Infinity;
  const bl = BLD[gBld[c]];
  return bl?.def.wall ? 6 + bl.hp / 45 : 1;
}
export function computeFlow(): void {
  fDist.fill(Infinity);
  fNext.fill(-1);
  const H = flowHeap;
  H.clear();
  for (const b of BLD)
    if (b?.alive && !b.def.wall)
      for (const c of b.cells) {
        fDist[c] = 0;
        H.push(0, c);
      }
  while (H.size) {
    const c = H.pop();
    const d = H.topKey;
    if (d > fDist[c]) continue;
    const ix = c % N;
    const iz = (c / N) | 0;
    for (let k = 0; k < 8; k++) {
      const [dx, dz, w] = DIRS[k];
      const nx = ix + dx;
      const nz = iz + dz;
      if (!inMap(nx, nz)) continue;
      const nc = nz * N + nx;
      if (k >= 4 && (gBlock[iz * N + nx] !== 0 || gBlock[nz * N + ix] !== 0)) continue; // no corner cutting
      // a zombie standing on nc pays the cost of entering c (free 1, wall = time to break it, building 1 = attack)
      if (gBlock[nc] === 1) continue;
      if (gBlock[nc] === 2 && !(BLD[gBld[nc]] && BLD[gBld[nc]].def.wall)) continue; // building interiors are sources only
      const nd = d + w * stepCost(c);
      if (nd < fDist[nc]) {
        fDist[nc] = nd;
        fNext[nc] = c;
        H.push(nd, nc);
      }
    }
  }
  FLOW.dirty = false;
}

// A* for soldiers (trees and buildings block). Returns array of [x,z] waypoints or null.
const aG = new Float32Array(NN);
const aFrom = new Int32Array(NN);
const aSeen = new Uint32Array(NN);
let aStamp = 1;
const aHeap = createMinHeap(4096);
export function astar(sx: number, sz: number, tx: number, tz: number, maxIter = 40000): Path | null {
  const s = cellIdx(sx, sz);
  let t = cellIdx(tx, tz);
  if (s < 0 || t < 0) return null;
  if (gBlock[t] !== 0) {
    t = nearestFree(t);
    if (t < 0) return null;
  }
  if (!search(s, t, maxIter)) return null;
  return stringPull(s, t, sx, sz, tx, tz);
}
/** Octile distance to the search target cell. */
const aT = { ix: 0, iz: 0 };
function hf(c: number): number {
  const dx = Math.abs((c % N) - aT.ix);
  const dz = Math.abs(((c / N) | 0) - aT.iz);
  return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
}
/** A* from cell s to cell t over unblocked cells (no corner cutting); fills aFrom. */
function search(s: number, t: number, maxIter: number): boolean {
  aStamp++;
  const H = aHeap;
  H.clear();
  aT.ix = t % N;
  aT.iz = (t / N) | 0;
  aG[s] = 0;
  aFrom[s] = -1;
  aSeen[s] = aStamp;
  H.push(hf(s), s);
  let it = 0;
  while (H.size && it++ < maxIter) {
    const c = H.pop();
    if (c === t) return true;
    const ix = c % N;
    const iz = (c / N) | 0;
    const g = aG[c];
    for (let k = 0; k < 8; k++) {
      const [dx, dz, w] = DIRS[k];
      const nx = ix + dx;
      const nz = iz + dz;
      if (!inMap(nx, nz)) continue;
      const nc = nz * N + nx;
      if (gBlock[nc] !== 0 && nc !== s) continue;
      if (k >= 4 && (gBlock[iz * N + nx] !== 0 || gBlock[nz * N + ix] !== 0)) continue;
      const ng = g + w;
      if (aSeen[nc] !== aStamp || ng < aG[nc]) {
        aSeen[nc] = aStamp;
        aG[nc] = ng;
        aFrom[nc] = c;
        H.push(ng + hf(nc), nc);
      }
    }
  }
  return false;
}
/** Waypoints along the found cells, dropping those visible from the previous kept one; ends at the target. */
function stringPull(s: number, t: number, sx: number, sz: number, tx: number, tz: number): Path {
  const path: number[] = [];
  for (let c = t; c !== -1 && c !== s; c = aFrom[c]) path.push(c);
  path.reverse();
  const out: Path = [];
  let px = sx;
  let pz = sz;
  for (let i = 0; i < path.length; i++) {
    const c = path[i];
    const nxt = path[i + 1];
    if (nxt !== undefined && losFree(px, pz, cx2w(nxt % N), cx2w((nxt / N) | 0))) continue;
    const wx = cx2w(c % N);
    const wz = cx2w((c / N) | 0);
    out.push([wx, wz]);
    px = wx;
    pz = wz;
  }
  if (out.length) {
    out[out.length - 1] = [tx, tz];
    if (gBlock[cellIdx(tx, tz)] !== 0) out[out.length - 1] = [cx2w(t % N), cx2w((t / N) | 0)];
  }
  return out;
}
function losFree(x0: number, z0: number, x1: number, z1: number): boolean {
  const d = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.ceil(d / 0.35);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    if (blockedAt(x + 0.3, z + 0.3) || blockedAt(x - 0.3, z + 0.3)) return false;
    if (blockedAt(x + 0.3, z - 0.3) || blockedAt(x - 0.3, z - 0.3)) return false;
  }
  return true;
}
/** Nearest free cell to c within 11 rings, or -1. */
export function nearestFree(c: number): number {
  const ix = c % N;
  const iz = (c / N) | 0;
  for (let r = 1; r < 12; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = ix + dx;
        const nz = iz + dz;
        if (!inMap(nx, nz)) continue;
        const nc = nz * N + nx;
        if (gBlock[nc] === 0) return nc;
      }
  return -1;
}
