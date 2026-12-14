// Minimap danger layer: standing trees downwind of burning trees in sight (embers start from and land on trees only).
// Derived from the fire words and the wind bucket, nothing saved; the list is rebuilt only when either changes.

import { TAU } from '@wc3dev/core';
import { FIRE_EMBER } from '../data/fire.ts';
import { MINIMAP_FIRE } from '../data/minimap-fire.ts';
import { G } from '../sim/game-state.ts';
import { windAt } from '../weather/wind-sim.ts';
import { CELL, cellX, cellZ, gBlock, gFire, gFireWords, N } from '../world/grid.ts';
import { inSight, visionVer } from '../world/vision.ts';

const R = MINIMAP_FIRE.risk;

/** Packed result: the first `n` entries of `cells` are cell indices. */
export interface RiskList {
  cells: Int32Array;
  n: number;
}

const offsetCache = new Map<number, Int16Array>();

/** (dx, dz) pairs of the cells `min`..reach away within the ember cone around bucket b's direction (cached). */
export function coneOffsets(bucket: number): Int16Array {
  const hit = offsetCache.get(bucket);
  if (hit) return hit;
  const dir = (bucket * TAU) / R.buckets;
  const half = FIRE_EMBER.cone + Math.PI / R.buckets;
  const out: number[] = [];
  const r = FIRE_EMBER.reach;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dz);
      if (d < R.min || d > r + 0.5) continue;
      const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - dir), Math.cos(Math.atan2(dz, dx) - dir)));
      if (diff <= half) out.push(dx, dz);
    }
  const arr = Int16Array.from(out);
  offsetCache.set(bucket, arr);
  return arr;
}

/** Wind direction (rad) to its bucket 0..buckets-1. */
export const windBucket = (dir: number): number =>
  ((Math.round((dir / TAU) * R.buckets) % R.buckets) + R.buckets) % R.buckets;

/** Fills `out` with each cell that `flammable` accepts and that lies in the cone downwind of a cell with fire[c] > 0
 *  and `seen(c)`; one entry per cell. `words` is `fire` read four cells at a time (skips empty words); `mark` is
 *  scratch of n*n entries. */
export function downwindCells(
  fire: Uint8Array,
  words: Uint32Array,
  n: number,
  bucket: number,
  seen: (c: number) => boolean,
  flammable: (c: number) => boolean,
  mark: Uint8Array,
  out: RiskList,
): void {
  const off = coneOffsets(bucket);
  mark.fill(0, 0, n * n);
  out.n = 0;
  for (let w = 0; w < words.length; w++) {
    if (words[w] === 0) continue;
    for (let c = w << 2; c < (w << 2) + 4; c++)
      if (fire[c] !== 0 && seen(c)) spread(c, off, fire, n, flammable, mark, out);
  }
}

function spread(
  c: number,
  off: Int16Array,
  fire: Uint8Array,
  n: number,
  flammable: (c: number) => boolean,
  mark: Uint8Array,
  out: RiskList,
): void {
  for (let k = 0; k < off.length; k += 2) {
    const tx = (c % n) + off[k];
    const tz = ((c / n) | 0) + off[k + 1];
    const t = tz * n + tx;
    if (tx < 0 || tz < 0 || tx >= n || tz >= n || mark[t] !== 0 || fire[t] !== 0 || !flammable(t)) continue;
    mark[t] = 1;
    push(out, t);
  }
}

function push(out: RiskList, c: number): void {
  if (out.n === out.cells.length) out.cells = grow(out.cells);
  out.cells[out.n++] = c;
}

const grow = (a: Int32Array): Int32Array => {
  const b = new Int32Array(Math.max(64, a.length * 2));
  b.set(a);
  return b;
};

const list: RiskList = { cells: new Int32Array(0), n: 0 };
let mark = new Uint8Array(0);
let snap = new Uint32Array(0);
let snapBucket = -2;
let snapVision = -1;

/** Embers land on standing trees only (fire-embers.ts emberTarget). */
export const flammableCell = (c: number): boolean => gBlock[c] === CELL.tree;
/** Embers start from burning trees only (fire-spread.ts), and only those in sight count. */
export const emberSource = (c: number): boolean => gBlock[c] === CELL.tree && inSight(cellX(c), cellZ(c));

/** Risk cells for the current fire and wind (shared list: read before the next call); empty without fire or wind. */
export function riskCells(): RiskList {
  const w = windAt(G.time);
  const bucket = w.amp < R.minAmp ? -1 : windBucket(w.dir);
  if (snap.length === gFireWords.length && bucket === snapBucket && visionVer === snapVision && sameFire()) return list;
  if (snap.length !== gFireWords.length) {
    snap = new Uint32Array(gFireWords.length);
    mark = new Uint8Array(N * N);
  }
  snap.set(gFireWords);
  snapBucket = bucket;
  snapVision = visionVer;
  if (bucket < 0) list.n = 0;
  else downwindCells(gFire, gFireWords, N, bucket, emberSource, flammableCell, mark, list);
  return list;
}

function sameFire(): boolean {
  for (let i = 0; i < snap.length; i++) if (snap[i] !== gFireWords[i]) return false;
  return true;
}
