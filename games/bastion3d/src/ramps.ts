// Ramps across straight cliffs (numbers: data/map.ts RELIEF): first enough to join every walkable patch they can,
// then more on large plateaus; ramp cells are walkable and climb between the levels. No three / DOM.
import { hypot, rng } from '@wc3dev/core';
import { DIRS4, labelPatches } from '@wc3dev/rts/sim';
import { RELIEF as R } from './data/map.ts';
import { CELL, cellX, cellZ, gBlock, gHeight, gLevel, MAP, N, NN } from './grid.ts';

/** A ramp down from cliff cell c in direction DIRS4[d]; top / bottom: the walkable cells it joins. */
interface Ramp {
  readonly c: number;
  readonly d: number;
  readonly top: number;
  readonly bottom: number;
}

const LEN = R.rampLen;
const HW = R.rampHalf;
const cellAt = (ix: number, iz: number): number => (ix < 0 || iz < 0 || ix >= N || iz >= N ? -1 : iz * N + ix);
/** The cell k steps down the ramp and p across it (-1 off the map). */
function rampCell(c: number, d: number, k: number, p: number): number {
  const [dx, dz] = DIRS4[d];
  return cellAt((c % N) + k * dx - p * dz, ((c / N) | 0) + k * dz + p * dx);
}

/** Free ground at level L above the cliff cell, the cliff, free ground at L - 1 below; one more cell each end. */
function fits(c: number, d: number): boolean {
  const L = gLevel[c];
  for (let k = -LEN - 1; k <= LEN + 1; k++)
    for (let p = -HW; p <= HW; p++) if (!fitsCell(rampCell(c, d, k, p), k, L)) return false;
  return true;
}
/** Cell o, k steps down a ramp off a level-L cliff, is what that step needs. */
function fitsCell(o: number, k: number, L: number): boolean {
  return o >= 0 && gBlock[o] === (k === 0 ? CELL.cliff : CELL.free) && gLevel[o] === (k > 0 ? L - 1 : L);
}

function candidates(): Ramp[] {
  const out: Ramp[] = [];
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] !== CELL.cliff) continue;
    for (let d = 0; d < 4; d++)
      if (fits(c, d)) out.push({ c, d, top: rampCell(c, d, -LEN - 1, 0), bottom: rampCell(c, d, LEN + 1, 0) });
  }
  return out;
}

/** Cuts the ramp into the cliff and keeps its cells and a ring around them clear of trees. */
function cut(r: Ramp, keep: Uint8Array): void {
  const L = gLevel[r.c];
  for (let k = -LEN - 1; k <= LEN + 1; k++)
    for (let p = -HW - 1; p <= HW + 1; p++) {
      const o = rampCell(r.c, r.d, k, p);
      if (o < 0) continue;
      keep[o] = 1;
      if (Math.abs(k) > LEN || Math.abs(p) > HW) continue;
      gBlock[o] = CELL.free;
      gHeight[o] = (L - (k + LEN) / (2 * LEN)) * R.step;
    }
}

/** Cuts ramps; returns the cells to keep clear of trees. */
export function genRamps(): Uint8Array {
  const keep = new Uint8Array(NN);
  if (MAP.relief === 'flat') return keep;
  const cand = candidates();
  const r = rng(MAP.seed + 0x7a3e);
  for (let i = cand.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cand[i], cand[j]] = [cand[j], cand[i]];
  }
  const { id, size } = labelPatches(N, (c) => (gBlock[c] === CELL.free ? 0 : -1));
  const root = size.map((_, i) => i);
  const find = (a: number): number => {
    let r = a;
    while (root[r] !== r) r = root[r];
    return r;
  };
  const done: Ramp[] = [];
  const room = (x: Ramp): boolean =>
    fits(x.c, x.d) && done.every((o) => hypot(cellX(o.c) - cellX(x.c), cellZ(o.c) - cellZ(x.c)) >= R.rampGap);
  const place = (x: Ramp): void => {
    cut(x, keep);
    done.push(x);
  };
  for (const x of cand) {
    const a = find(id[x.top]);
    const b = find(id[x.bottom]);
    if (a === b || !room(x)) continue;
    root[a] = b;
    place(x);
  }
  const per = new Map<number, number>();
  for (const x of done) per.set(id[x.top], (per.get(id[x.top]) ?? 0) + 1);
  for (const x of cand) {
    const t = id[x.top];
    if ((per.get(t) ?? 0) >= Math.floor(size[t] / R.rampPer) || !room(x)) continue;
    per.set(t, (per.get(t) ?? 0) + 1);
    place(x);
  }
  return keep;
}
