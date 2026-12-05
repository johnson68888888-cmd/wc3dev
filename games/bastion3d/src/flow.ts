// Zombie flow field (multi-source Dijkstra from player buildings) and A* for soldiers, on @wc3dev/rts grids.
import { hypot } from '@wc3dev/core';
import { createFlowField, createGridAStar, nearestOpen } from '@wc3dev/rts/sim';
import { BLD } from './buildings.ts';
import { blockedAt, cellIdx, cx2w, FLOW, gBld, gBlock, N } from './grid.ts';

/** A soldier path: world-space waypoints. */
export type Path = [number, number][];

/** Any building, wall or tree cell blocks soldiers and corner cutting. */
const solid = (c: number): boolean => gBlock[c] !== 0;
/** Zombies walk free cells and break through walls (cost = time to break them); building interiors are sources only. */
const field = createFlowField({
  n: N,
  solid,
  enter(c: number): number {
    const b = gBlock[c];
    if (b === 0) return 1;
    if (b === 1) return Number.POSITIVE_INFINITY;
    const bl = BLD[gBld[c]];
    return bl?.def.wall ? 6 + bl.hp / 45 : 1;
  },
  open: (c: number): boolean => gBlock[c] === 0 || (gBlock[c] === 2 && BLD[gBld[c]]?.def.wall === true),
});
export const fDist = field.dist;
export const fNext = field.next;

export function computeFlow(): void {
  field.reset();
  for (const b of BLD) if (b?.alive && !b.def.wall) for (const c of b.cells) field.source(c);
  field.spread();
  FLOW.dirty = false;
}

const grid = { n: N, solid };
const search = createGridAStar(grid);
const cells: number[] = [];
/** Soldier path from (sx, sz) to (tx, tz), or null; a blocked target moves to the nearest free cell. */
export function astar(sx: number, sz: number, tx: number, tz: number, maxIter = 40000): Path | null {
  const s = cellIdx(sx, sz);
  let t = cellIdx(tx, tz);
  if (s < 0 || t < 0) return null;
  if (gBlock[t] !== 0) {
    t = nearestFree(t);
    if (t < 0) return null;
  }
  if (!search.search(s, t, maxIter)) return null;
  return stringPull(search.cells(s, t, cells), t, sx, sz, tx, tz);
}
/** Waypoints along the found cells, dropping those visible from the previous kept one; ends at the target. */
function stringPull(path: readonly number[], t: number, sx: number, sz: number, tx: number, tz: number): Path {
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
  const d = hypot(x1 - x0, z1 - z0);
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
export const nearestFree = (c: number): number => nearestOpen(grid, c, 11);
