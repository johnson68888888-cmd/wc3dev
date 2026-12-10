// Highland relief of a new map (numbers: data/map.ts RELIEF): cliff levels from seeded noise, smoothed, small patches
// merged into their surroundings; cliff cells where ground stands above a neighbour; heights; plateaus no ramp
// reaches sink a level. No three / DOM.
import { fbm3, hypot, rng, smooth } from '@wc3dev/core';
import { each4, labelPatches, someAround } from '@wc3dev/rts/sim';
import { RELIEF as R } from './data/map.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gHeight, gLevel, MAP, N, NN } from './grid.ts';
import { inlandCell } from './waters.ts';

/** Lays out cliff levels (all 0 on a flat map); the sea's shore stays low. */
export function genLevels(): void {
  if (MAP.relief === 'flat') return;
  const r = rng(MAP.seed + 0x4e11);
  const ox = r() * 512;
  const oz = r() * 512;
  const freePick = MAP.spawn === 'pick';
  for (let c = 0; c < NN; c++) {
    const x = cellX(c);
    const z = cellZ(c);
    const camp = freePick ? 0 : 1 - smooth(R.campR - R.campFade, R.campR, hypot(x - CAMP.x, z - CAMP.z));
    const sea = 1 - smooth(0, R.campFade, inlandCell(c));
    const n = fbm3((x + ox) * R.freq, 2, (z + oz) * R.freq, R.octaves) - R.campDrop * Math.max(camp, sea);
    gLevel[c] = n > R.t2 ? 2 : n > R.t1 ? 1 : 0;
  }
  for (let k = 0; k < R.smooth; k++) majority();
  for (let k = 0; k < 3 && mergeSmall(); k++);
}

/** Each cell takes the most common level of its 3 × 3 block on the map (its own on a tie). */
function majority(): void {
  const src = gLevel.slice();
  const count = [0, 0, 0];
  const tally = (o: number): boolean => {
    count[src[o]]++;
    return false;
  };
  for (let c = 0; c < NN; c++) {
    count.fill(0);
    someAround(N, c, tally);
    let best = src[c];
    for (let l = 0; l < 3; l++) if (count[l] > count[best]) best = l;
    gLevel[c] = best;
  }
}

/** Per patch under minArea cells: how many of its 4-neighbour edges border each level. */
function borderVotes(id: Int32Array, size: readonly number[]): Map<number, number[]> {
  const votes = new Map<number, number[]>();
  for (let c = 0; c < NN; c++) {
    const p = id[c];
    if (size[p] >= R.minArea) continue;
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
