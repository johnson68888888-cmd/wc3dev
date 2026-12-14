// Strategic ramps across straight cliffs (numbers: data/map.ts RELIEF): scores straight cliff centres facing open
// valleys, prefers 5 m grand ramps (3 m fallback), connects every plateau, and budgets 1 ramp on tactical hills,
// 2 distinct-face ramps on main fortress mesas, and 4 cardinal ramps on the central citadel. No three / DOM.
import { hypot, rng } from '@wc3dev/core';
import { DIRS4, labelPatches } from '@wc3dev/rts/sim';
import { RELIEF as R } from '../data/map.ts';
import { CAMP, CELL, cellX, cellZ, gBlock, gHeight, gLevel, HALF, MAP, N, NN } from './grid.ts';

/** A ramp down from cliff cell c in direction DIRS4[d]; hw: half-width (2 = 5 m, 1 = 3 m). */
interface Ramp {
  readonly c: number;
  readonly d: number;
  readonly hw: number;
  readonly top: number;
  readonly bottom: number;
  readonly topP: number;
  readonly lv: number;
  readonly score: number;
}

interface RampState {
  readonly keep: Uint8Array;
  readonly done: Ramp[];
  readonly perCount: Map<number, number>;
  readonly usedDirs: Map<number, number>;
  readonly sizes: readonly number[];
  readonly baseGap: number;
}

const LEN = R.rampLen;
const MAX_HW = R.rampHalf;
const cellAt = (ix: number, iz: number): number => (ix < 0 || iz < 0 || ix >= N || iz >= N ? -1 : iz * N + ix);

/** The cell k steps down the ramp and p across it (-1 off the map). */
function rampCell(c: number, d: number, k: number, p: number): number {
  const [dx, dz] = DIRS4[d];
  return cellAt((c % N) + k * dx - p * dz, ((c / N) | 0) + k * dz + p * dx);
}

/** Cell o, k steps down a ramp off a level-L cliff, is what that step needs. */
function fitsCell(o: number, k: number, L: number): boolean {
  return o >= 0 && gBlock[o] === (k === 0 ? CELL.cliff : CELL.free) && gLevel[o] === (k > 0 ? L - 1 : L);
}

/** Free ground at level L above the cliff cell, the cliff, free ground at L - 1 below; one more cell each end. */
function fits(c: number, d: number, hw: number): boolean {
  const L = gLevel[c];
  for (let k = -LEN - 1; k <= LEN + 1; k++)
    for (let p = -hw; p <= hw; p++) if (!fitsCell(rampCell(c, d, k, p), k, L)) return false;
  return true;
}

/** How many contiguous straight cliff cells extend in step `sign` (±1) along the cliff face from (c, d). */
function cliffRun(c: number, d: number, L: number, sign: number): number {
  let run = 0;
  for (let s = 1; s <= 12; s++) {
    const p = s * sign;
    const mid = rampCell(c, d, 0, p);
    const up = rampCell(c, d, -1, p);
    const dn = rampCell(c, d, 1, p);
    if (!fitsCell(mid, 0, L) || !fitsCell(up, -1, L) || !fitsCell(dn, 1, L)) break;
    run++;
  }
  return run;
}

/** Centroid (wx, wz) per plateau patch id. */
function patchCenters(id: Int32Array, count: number): { cx: Float64Array; cz: Float64Array } {
  const cx = new Float64Array(count);
  const cz = new Float64Array(count);
  const n = new Int32Array(count);
  for (let c = 0; c < NN; c++) {
    const p = id[c];
    if (p < 0) continue;
    cx[p] += cellX(c);
    cz[p] += cellZ(c);
    n[p]++;
  }
  for (let p = 0; p < count; p++)
    if (n[p] > 0) {
      cx[p] /= n[p];
      cz[p] /= n[p];
    }
  return { cx, cz };
}

/** Target ramp count for plateau patch of level `lv` and walkable area `area` (scales across all map sizes). */
function wantRamps(lv: number, area: number): number {
  if (lv === 1 && MAP.relief === 'citadel' && area >= NN * 0.045) return 4;
  if (lv >= 2) return area >= NN * 0.02 ? 2 : 1;
  return area < NN * 0.018 ? 1 : 2;
}

/** Open flat apron score at both ends of candidate ramp (c, d) off level L. */
function apronScore(c: number, d: number, L: number): number {
  let open = 0;
  for (const s of [-2, 2]) {
    const tSide = rampCell(c, d, -LEN - 2, s);
    const bSide = rampCell(c, d, LEN + 2, s);
    if (tSide >= 0 && gBlock[tSide] === CELL.free && gLevel[tSide] === L) open += 4;
    if (bSide >= 0 && gBlock[bSide] === CELL.free && gLevel[bSide] === L - 1) open += 4;
  }
  return open;
}

/** Builds and scores a candidate ramp at (c, d) if it fits (prefers 5 m wide, falls back to 3 m). */
function tryCandidate(
  c: number,
  d: number,
  lvId: Int32Array,
  cx: Float64Array,
  cz: Float64Array,
  r: () => number,
): Ramp | null {
  const hw = fits(c, d, MAX_HW) ? MAX_HW : MAX_HW > 1 && fits(c, d, 1) ? 1 : 0;
  if (hw === 0) return null;
  const L = gLevel[c];
  const top = rampCell(c, d, -LEN - 1, 0);
  const bottom = rampCell(c, d, LEN + 1, 0);
  const topP = lvId[top];
  if (topP < 0) return null;

  const left = cliffRun(c, d, L, -1);
  const right = cliffRun(c, d, L, 1);
  const centered = Math.min(left, right) * 6 + Math.min(left + right, 20) * 1.4;

  const [dx, dz] = DIRS4[d];
  const vx = (MAP.spawn === 'pick' ? 0 : CAMP.x) - cx[topP];
  const vz = (MAP.spawn === 'pick' ? 0 : CAMP.z) - cz[topP];
  const vd = hypot(vx, vz);
  const inward = vd > 12 ? ((dx * vx + dz * vz) / vd) * 32 : 16;

  const bx = cellX(bottom);
  const bz = cellZ(bottom);
  const nearEdge = HALF - Math.max(Math.abs(bx), Math.abs(bz)) < 16 && dx * bx + dz * bz > 0;
  const edgePen = nearEdge && !(MAP.relief === 'citadel' && vd <= 14) ? -22 : 0;

  const score = centered + inward + edgePen + apronScore(c, d, L) + (hw === MAX_HW ? 34 : 0) + r() * 0.5;
  return { c, d, hw, top, bottom, topP, lv: L, score };
}

/** Collects and scores all legal ramp candidates across straight cliffs. */
function buildCandidates(lvId: Int32Array, cx: Float64Array, cz: Float64Array, r: () => number): Ramp[] {
  const out: Ramp[] = [];
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] !== CELL.cliff) continue;
    for (let d = 0; d < 4; d++) {
      const hit = tryCandidate(c, d, lvId, cx, cz, r);
      if (hit) out.push(hit);
    }
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

/** Marks one cell of a ramp and its clear-of-trees defensive apron. */
function cutCell(o: number, k: number, p: number, hw: number, L: number, keep: Uint8Array): void {
  if (o < 0) return;
  const innerKeep = Math.abs(k) <= LEN + 1 && Math.abs(p) <= hw + 1;
  if (innerKeep || (gBlock[o] === CELL.free && gLevel[o] === (k > 0 ? L - 1 : L))) keep[o] = 1;
  if (Math.abs(k) > LEN || Math.abs(p) > hw) return;
  gBlock[o] = CELL.free;
  gHeight[o] = (L - (k + LEN) / (2 * LEN)) * R.step;
}

/** Cuts the ramp into the cliff and keeps a generous defensive apron at top and bottom clear of trees. */
function cut(x: Ramp, keep: Uint8Array): void {
  const L = gLevel[x.c];
  for (let k = -LEN - 3; k <= LEN + 3; k++)
    for (let p = -x.hw - 2; p <= x.hw + 2; p++) cutCell(rampCell(x.c, x.d, k, p), k, p, x.hw, L, keep);
}

function hasRoom(done: readonly Ramp[], x: Ramp, minGap: number): boolean {
  return fits(x.c, x.d, x.hw) && done.every((o) => hypot(cellX(o.c) - cellX(x.c), cellZ(o.c) - cellZ(x.c)) >= minGap);
}

function placeRamp(st: RampState, x: Ramp): void {
  cut(x, st.keep);
  st.done.push(x);
  st.perCount.set(x.topP, (st.perCount.get(x.topP) ?? 0) + 1);
  st.usedDirs.set(x.topP, (st.usedDirs.get(x.topP) ?? 0) | (1 << x.d));
}

/** Pass 1: MST connectivity — guarantee every reachable plateau links via its best ramp. */
function connectPass(cand: readonly Ramp[], st: RampState): void {
  const walk = labelPatches(N, (c) => (gBlock[c] === CELL.free ? 0 : -1));
  const root = walk.size.map((_, i) => i);
  const find = (a: number): number => {
    let cur = a;
    while (root[cur] !== cur) cur = root[cur];
    return cur;
  };
  for (const x of cand) {
    const a = find(walk.id[x.top]);
    const b = find(walk.id[x.bottom]);
    if (a === b || !hasRoom(st.done, x, st.baseGap * 0.7)) continue;
    root[a] = b;
    placeRamp(st, x);
  }
}

/** Passes 2 & 3: add strategic chokes (distinct faces first, then same-face fallback on elongated ridges). */
function extraRampsPass(cand: readonly Ramp[], st: RampState, distinctFace: boolean): void {
  const gapPad = distinctFace ? 0 : 4;
  const maxGap = distinctFace ? 34 : 38;
  const areaK = distinctFace ? 0.52 : 0.6;
  for (const x of cand) {
    const area = st.sizes[x.topP];
    if ((st.perCount.get(x.topP) ?? 0) >= wantRamps(x.lv, area)) continue;
    if (distinctFace && ((st.usedDirs.get(x.topP) ?? 0) & (1 << x.d)) !== 0) continue;
    const gap = Math.max(st.baseGap + gapPad, Math.min(maxGap, Math.sqrt(area) * areaK));
    if (!hasRoom(st.done, x, gap)) continue;
    placeRamp(st, x);
  }
}

/** Cuts strategic ramps; returns the cells to keep clear of trees. */
export function genRamps(): Uint8Array {
  const keep = new Uint8Array(NN);
  if (MAP.relief === 'flat') return keep;
  const lvPatch = labelPatches(N, (c) => (gBlock[c] === CELL.free ? gLevel[c] : -1));
  const { cx, cz } = patchCenters(lvPatch.id, lvPatch.size.length);
  const cand = buildCandidates(lvPatch.id, cx, cz, rng(MAP.seed + 0x7a3e));
  const st: RampState = {
    keep,
    done: [],
    perCount: new Map(),
    usedDirs: new Map(),
    sizes: lvPatch.size,
    baseGap: N <= 144 ? 14 : R.rampGap,
  };
  connectPass(cand, st);
  extraRampsPass(cand, st, true);
  extraRampsPass(cand, st, false);
  return keep;
}
