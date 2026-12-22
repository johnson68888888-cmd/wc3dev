// Trace an unguarded crossing from the field into a belt. Search only a small square around the keep.
// Defer dark segments until visible. The audit always checks the full belt.
import { BLD } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { HUMAN } from '../sim/faction.ts';
import { CELL, cellIdx, cellX, cellZ, gBld, gBlock, gGate, N } from '../world/grid.ts';
import { inSight } from '../world/vision.ts';

export const natural = (v: number): boolean => v === CELL.cliff || v === CELL.tree || v === CELL.water;
const pad = CITY.bend;
const width = 2 * (CITY.outer + pad) + 3;
const parent = new Int32Array(width * width);
const queue = new Int32Array(width * width);
const offsets = [-1, 1, width, -width];
const mid = (parent.length - 1) / 2;

function stops(c: number, f: number, friendly: boolean, plan: boolean) {
  if (c < 0) return true;
  if (plan && f === HUMAN && !inSight(cellX(c), cellZ(c))) return true;
  if (natural(gBlock[c]) || gBlock[c] === CELL.site) return true;
  if (gBlock[c] !== CELL.building) return false;
  const b = BLD[gBld[c]];
  if (!b || b.f !== f || !b.alive || (!b.done && !plan)) return false;
  return !friendly || !gGate[c];
}
function populate(center: number, r: number, turn: number) {
  parent.fill(-1);
  let n = 0;
  const limit = r + pad;
  for (let z = -limit; z <= limit; z++) {
    for (let x = -limit; x <= limit; x++) {
      const dist = Math.max(Math.abs(x), Math.abs(z));
      if (dist < r - pad) continue;
      const k = mid + z * width + x;
      const c = center + z * N + x;
      if (Math.abs(cellX(c) - cellX(center)) > limit || c < 0 || c >= N * N) continue;
      parent[k] = 0;
      if (dist === limit) queue[n++] = k;
    }
  }
  // Rotate the starting corner so a permanently occupied gap does not starve other repairs.
  for (let i = 0; i < n; i++) {
    const k = (i + turn) % n;
    const a = queue[k];
    queue[k] = queue[i];
    queue[i] = a;
  }
  return n;
}
const grid = (center: number, k: number) =>
  center + (k % width) - (mid % width) + (Math.floor(k / width) - Math.floor(mid / width)) * N;
/** Returns a crossing from inside to outside in out. Empty means sealed, including by natural obstacles. */
export function crossing(
  x: number,
  z: number,
  r: number,
  f: number,
  out: number[],
  friendly = false,
  plan = false,
  turn = 0,
): boolean {
  out.length = 0;
  const center = cellIdx(x, z);
  let n = populate(center, r, turn);
  for (let i = 0; i < n; i++) parent[queue[i]] = -2;
  for (let head = 0; head < n; head++) {
    const p = queue[head];
    const c = grid(center, p);
    if (stops(c, f, friendly, plan)) continue;
    if (Math.max(Math.abs(cellX(c) - cellX(center)), Math.abs(cellZ(c) - cellZ(center))) === r - pad) {
      for (let k = p; k >= 0; k = parent[k]) out.push(grid(center, k));
      return true;
    }
    for (const d of offsets) {
      const k = p + d;
      if (parent[k] !== 0) continue;
      parent[k] = p;
      queue[n++] = k;
    }
  }
  return false;
}

export function abutment(x: number, z: number): boolean {
  const c = cellIdx(x, z);
  if (c < 0 || !inSight(x, z)) return false;
  if (natural(gBlock[c]) || gBlock[c] === CELL.site) return true;
  const b = BLD[gBld[c]];
  return b?.alive && b.f === HUMAN;
}
