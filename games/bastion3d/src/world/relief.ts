// Highland relief of a new map (numbers: data/map.ts RELIEF): structured RTS mesas with gentle low-frequency warp,
// morphological opening/closing (no skinny ridges or jagged slits), safe Lv2 inset, cliffs and stranded lowering.
// No three / DOM.
import { hypot, rng } from '@wc3dev/core';
import { fbmGrid } from '@wc3dev/kernels';
import { each4, labelPatches, someAround } from '@wc3dev/rts/sim';
import { RELIEF as R } from '../data/map.ts';
import { domainFloor } from './domain-ground.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gHeight, gLevel, HALF, MAP, N, NN } from './grid.ts';
import { type Mesa, mesaDist, planMesas, reliefEdgePad, reliefSeaPad } from './relief-shapes.ts';
import { inlandCell } from './waters.ts';

function relaxFwd(out: Uint16Array, c: number, ix: number, iz: number): void {
  let d = out[c];
  if (d === 0) return;
  if (ix > 0) d = Math.min(d, out[c - 1] + 1);
  if (iz > 0) d = Math.min(d, out[c - N] + 1);
  if (iz > 0 && ix > 0) d = Math.min(d, out[c - N - 1] + 1);
  if (iz > 0 && ix < N - 1) d = Math.min(d, out[c - N + 1] + 1);
  out[c] = d;
}

function relaxBwd(out: Uint16Array, c: number, ix: number, iz: number): void {
  let d = out[c];
  if (d === 0) return;
  if (ix < N - 1) d = Math.min(d, out[c + 1] + 1);
  if (iz < N - 1) d = Math.min(d, out[c + N] + 1);
  if (iz < N - 1 && ix > 0) d = Math.min(d, out[c + N - 1] + 1);
  if (iz < N - 1 && ix < N - 1) d = Math.min(d, out[c + N + 1] + 1);
  out[c] = d;
}

/** Exact Chebyshev distance (cells) from each cell to the nearest cell where mask[c] === target. */
function distTo(mask: Uint8Array, target: number, out: Uint16Array): void {
  const inf = N + N;
  for (let c = 0; c < NN; c++) out[c] = mask[c] === target ? 0 : inf;
  for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) relaxFwd(out, iz * N + ix, ix, iz);
  for (let iz = N - 1; iz >= 0; iz--) for (let ix = N - 1; ix >= 0; ix--) relaxBwd(out, iz * N + ix, ix, iz);
}

/** Morphological opening (erode then dilate by radius `rad`): eliminates ridges narrower than 2*rad + 1 cells. */
function morphOpen(mask: Uint8Array, rad: number, dist: Uint16Array): void {
  if (rad <= 0) return;
  distTo(mask, 0, dist);
  for (let c = 0; c < NN; c++) mask[c] = dist[c] > rad ? 1 : 0;
  distTo(mask, 1, dist);
  for (let c = 0; c < NN; c++) mask[c] = dist[c] <= rad ? 1 : 0;
}

/** Morphological closing (dilate then erode by radius `rad`) restricted to cells with forbid[c] === 0. */
function morphClose(mask: Uint8Array, forbid: Uint8Array, rad: number, dist: Uint16Array): void {
  if (rad <= 0) return;
  distTo(mask, 1, dist);
  for (let c = 0; c < NN; c++) mask[c] = !forbid[c] && dist[c] <= rad ? 1 : 0;
  distTo(mask, 0, dist);
  for (let c = 0; c < NN; c++) mask[c] = dist[c] > rad ? 1 : 0;
}

const nearSea = (c: number, pad: number): boolean => MAP.water === 'sea' && inlandCell(c) < pad;

/** Cells that must remain low ground (map border wave corridor, coastal beach, and non-pick lowland camp area). */
function buildForbidMask(): Uint8Array {
  const forbid = new Uint8Array(NN);
  const pad = reliefEdgePad();
  const sPad = reliefSeaPad();
  const citadelOuter = MAP.relief !== 'citadel' || (MAP.spawn !== 'center' && hypot(CAMP.x, CAMP.z) > HALF * 0.25);
  const clearCamp = MAP.spawn !== 'pick' && citadelOuter;
  const campClearR =
    MAP.relief === 'citadel' ? 16 : Math.min(R.campR - R.campFade, Math.max(18, Math.round(HALF * 0.34)));
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const c = iz * N + ix;
      if (ix < pad || iz < pad || ix >= N - pad || iz >= N - pad || nearSea(c, sPad)) {
        forbid[c] = 1;
        continue;
      }
      if (clearCamp && hypot(cellX(c) - CAMP.x, cellZ(c) - CAMP.z) < campClearR) forbid[c] = 1;
    }
  }
  return forbid;
}

/** Highest mesa level covering world point (x, z) with contour warp `w`. */
function sampleMesas(mesas: readonly Mesa[], x: number, z: number, w: number): number {
  let lv = 0;
  for (let i = 0; i < mesas.length; i++) {
    const m = mesas[i];
    if (m.lv > lv && mesaDist(m, x, z) + w <= 0) lv = m.lv;
  }
  return lv;
}

/** Rasterises structured mesas with gentle low-frequency contour warp into gLevel. */
function rasterizeMesas(mesas: readonly Mesa[], forbid: Uint8Array): void {
  const r = rng(MAP.seed + 0x9b31);
  const warp = fbmGrid(N, r() * 512, r() * 512, 2, R.warpFreq, 2);
  const warpAmp = N <= 144 ? R.warpAmp * 0.75 : R.warpAmp;
  for (let c = 0; c < NN; c++) {
    gLevel[c] = forbid[c] ? 0 : sampleMesas(mesas, cellX(c), cellZ(c), warp[c] * warpAmp);
  }
  levelDomains();
}

/** Insets Level-2 keeps cleanly inside Level-1 aprons and removes thin Level-2 slivers. */
function cleanLevel2(hi: Uint8Array, top: Uint8Array, dist: Uint16Array, openR: number): void {
  distTo(hi, 0, dist);
  const inset = N <= 144 ? 7 : R.l2Inset;
  for (let c = 0; c < NN; c++) top[c] = hi[c] && top[c] && dist[c] >= inset ? 1 : 0;
  morphOpen(top, Math.max(2, openR - 1), dist);
}

/** Writes cleaned binary masks back into gLevel (forbid stays 0). */
function writeCleanLevels(forbid: Uint8Array, hi: Uint8Array, top: Uint8Array): void {
  for (let c = 0; c < NN; c++) {
    if (forbid[c]) gLevel[c] = 0;
    else gLevel[c] = top[c] ? 2 : hi[c];
  }
}

/** Morphologically cleans gLevel: seals narrow slits, deletes thin ridges, insets Lv2 safely inside Lv1. */
function cleanLevels(forbid: Uint8Array): void {
  const dist = new Uint16Array(NN);
  const hi = new Uint8Array(NN);
  const top = new Uint8Array(NN);
  for (let c = 0; c < NN; c++) {
    hi[c] = gLevel[c] >= 1 ? 1 : 0;
    top[c] = gLevel[c] === 2 ? 1 : 0;
  }
  const openR = N <= 144 ? 3 : R.openR;
  morphClose(hi, forbid, N <= 144 ? 2 : R.closeR, dist);
  morphOpen(hi, openR, dist);
  cleanLevel2(hi, top, dist, openR);
  writeCleanLevels(forbid, hi, top);
}

/** Lays out structured cliff levels (all 0 on a flat map); sea shores and outer wave highways stay low. */
export function genLevels(): void {
  if (MAP.relief === 'flat') return;
  const forbid = buildForbidMask();
  rasterizeMesas(planMesas(), forbid);
  cleanLevels(forbid);
  majority();
  for (let k = 0; k < 2 && mergeSmall(); k++);
  for (let c = 0; c < NN; c++) if (forbid[c]) gLevel[c] = 0;
  levelDomains();
}
function levelDomains(): void {
  for (let c = 0; c < NN; c++) {
    const lv = domainFloor(c);
    if (lv >= 0) gLevel[c] = lv;
  }
}

/** Level with the highest count in `sum` (four bits per level), `own` on a tie. */
function mostCommon(sum: number, own: number): number {
  let best = own;
  for (let l = 0; l < 3; l++) if (((sum >> (4 * l)) & 15) > ((sum >> (4 * best)) & 15)) best = l;
  return best;
}

/** Each cell takes the most common level of its 3 × 3 block on the map (its own on a tie). */
function majority(): void {
  // a level counts as 1 in its own four bits, so sums of cells count all levels at once
  const bit = Uint16Array.from(gLevel, (l) => 1 << (4 * l));
  const col = new Uint16Array(N + 2);
  for (let iz = 0; iz < N; iz++) {
    const row = iz * N;
    for (let ix = 0; ix < N; ix++) {
      const c = row + ix;
      col[ix + 1] = bit[c] + (iz > 0 ? bit[c - N] : 0) + (iz < N - 1 ? bit[c + N] : 0);
    }
    for (let ix = 0; ix < N; ix++) gLevel[row + ix] = mostCommon(col[ix] + col[ix + 1] + col[ix + 2], gLevel[row + ix]);
  }
}

/** Per patch under minArea cells: how many of its 4-neighbour edges border each level. */
function borderVotes(id: Int32Array, size: readonly number[]): Map<number, number[]> {
  const votes = new Map<number, number[]>();
  const minA = N <= 144 ? 100 : R.minArea;
  for (let c = 0; c < NN; c++) {
    const p = id[c];
    if (size[p] >= minA) continue;
    const v = votes.get(p) ?? [0, 0, 0];
    votes.set(p, v);
    each4(N, c, (o) => {
      if (id[o] !== p) v[gLevel[o]]++;
    });
  }
  return votes;
}

/** Patches under minArea cells take the level they border most; true if any changed. */
function mergeSmall(): boolean {
  const { id, size } = labelPatches(N, (c) => gLevel[c]);
  const votes = borderVotes(id, size);
  let changed = false;
  for (let c = 0; c < NN; c++) {
    const v = votes.get(id[c]);
    if (!v) continue;
    const to = v.indexOf(Math.max(...v));
    if (v[to] > 0 && to !== gLevel[c]) {
      gLevel[c] = to;
      changed = true;
    }
  }
  return changed;
}

/** Marks cliffs (land above any of its 8 neighbours), the rest of the land free, heights from the levels. */
export function genCliffs(): void {
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] === CELL.water) continue;
    gHeight[c] = gLevel[c] * R.step;
    gBlock[c] = gLevel[c] > 0 && aboveNeighbour(c) ? CELL.cliff : CELL.free;
  }
}

/** Lowers by one level every plateau none of whose ground the camp can walk to; true if any was. */
export function lowerStranded(): boolean {
  const walk = labelPatches(N, (c) => (gBlock[c] === CELL.free ? 0 : -1));
  const home = walk.id[cellIdx(CAMP.x, CAMP.z)];
  const lv = labelPatches(N, (c) => (gBlock[c] === CELL.water ? -1 : gLevel[c]));
  const reached = new Uint8Array(lv.size.length);
  for (let c = 0; c < NN; c++) if (walk.id[c] === home && lv.id[c] >= 0) reached[lv.id[c]] = 1;
  let lowered = false;
  for (let c = 0; c < NN; c++) {
    const p = lv.id[c];
    if (p < 0 || reached[p] || gLevel[c] === 0) continue;
    gLevel[c]--;
    lowered = true;
  }
  return lowered;
}
const aboveNeighbour = (c: number): boolean => someAround(N, c, (o) => gLevel[o] < gLevel[c]);
