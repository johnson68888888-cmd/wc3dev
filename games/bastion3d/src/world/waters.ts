// Water of a new map (numbers: data/map.ts WATER_GEN): a sea along one seeded side or noise lakes on low ground,
// and the bed sinking away from the shore. No three / DOM.
import { fbm3, hypot, rng } from '@wc3dev/core';
import { fbmGrid } from '@wc3dev/kernels';
import { DIRS4, each4, labelPatches, some4, someAround } from '@wc3dev/rts/sim';
import { WATER_GEN as W } from '../data/map.ts';
import { domainFloor } from './domain-ground.ts';
import { CAMP, CELL, cellX, cellZ, gBlock, gHeight, gLevel, HALF, MAP, N, NN } from './grid.ts';

/** The sea of the map on the grid: its side (DIRS4 index, -1 without a sea) and the patch of its shore noise. */
const SEA = { side: -1, o: 0, shore: new Float64Array(0) };

/** DIRS4 index pointing into the sea (-1 on maps without a sea). */
export function seaSide(): number {
  return SEA.side;
}

/** Picks the sea side for the map's seed (call after allocGrid, before inland). */
export function seaPlan(): void {
  SEA.side = -1;
  if (MAP.water !== 'sea') return;
  const r = rng(MAP.seed + 0x5ea);
  SEA.side = MAP.start === undefined ? Math.floor(r() * 4) : 0;
  SEA.o = r() * 512;
  const d = DIRS4[SEA.side];
  SEA.shore = new Float64Array(N);
  for (let i = 0; i < N; i++) SEA.shore[i] = shoreAt(d[0] !== 0 ? -cellX(i) * d[0] : cellX(i) * d[1]);
}

/** Shore position (metres along the sea's axis) at `perp` metres along the shore. */
const shoreAt = (perp: number): number => HALF - W.seaFrom * N + W.seaWobble * fbm3(perp * W.seaFreq + SEA.o, 5, 0, 2);

/** `inland` at the centre of cell `c`, from the per-line shore table. */
export function inlandCell(c: number): number {
  const d = DIRS4[SEA.side];
  if (!d) return Number.POSITIVE_INFINITY;
  const x = cellX(c);
  const z = cellZ(c);
  return SEA.shore[d[0] !== 0 ? (c / N) | 0 : c % N] - (x * d[0] + z * d[1]);
}

/** Metres from (x, z) inland to the sea shore: below 0 in the sea, +Infinity without a sea. */
export function inland(x: number, z: number): number {
  const d = DIRS4[SEA.side];
  if (!d) return Number.POSITIVE_INFINITY;
  const along = x * d[0] + z * d[1];
  const perp = x * d[1] - z * d[0];
  return shoreAt(perp) - along;
}

/** Floods the sea and the lakes (low ground only), then sinks their beds. */
export function genWater(): void {
  if (SEA.side >= 0) for (let c = 0; c < NN; c++) if (inlandCell(c) < 0) gBlock[c] = CELL.water;
  if (MAP.water === 'lakes') lakes();
  beds();
}

function lakes(): void {
  const r = rng(MAP.seed + 0x1a4e);
  const f = fbmGrid(N, r() * 512, r() * 512, 9, W.lakeFreq, W.lakeOctaves);
  const edge = HALF - W.lakeClear / 4;
  for (let c = 0; c < NN; c++) {
    const x = cellX(c);
    const z = cellZ(c);
    if (hypot(x - CAMP.x, z - CAMP.z) < W.lakeClear || Math.max(Math.abs(x), Math.abs(z)) > edge || !lowAround(c))
      continue;
    if (domainFloor(c) >= 0) continue;
    if (f[c] > W.lakeT) gBlock[c] = CELL.water;
  }
  const { id, size } = labelPatches(N, (c) => (gBlock[c] === CELL.water ? 0 : -1));
  for (let c = 0; c < NN; c++) if (id[c] >= 0 && size[id[c]] < W.minLake) gBlock[c] = CELL.free;
}

/** Level 0 on the cell and its 8 neighbours. */
const lowAround = (c: number): boolean => !someAround(N, c, (o) => gLevel[o] > 0);

/** Water cells sink `depthPer` m per cell (4-way steps) from the nearest land, down to `maxDepth`. */
function beds(): void {
  const dist = new Int32Array(NN).fill(-1);
  for (let c = 0; c < NN; c++) if (gBlock[c] !== CELL.water) dist[c] = 0;
  const land = (o: number): boolean => dist[o] === 0;
  let front: number[] = [];
  for (let c = 0; c < NN; c++) if (gBlock[c] === CELL.water && some4(N, c, land)) front.push(c);
  for (let d = 1; front.length; d++) front = sink(front, d, dist);
  for (let c = 0; c < NN; c++) if (dist[c] < 0) gHeight[c] = -W.maxDepth;
}
/** Sets the beds of the unvisited front cells d steps from land; returns the next front. */
function sink(front: readonly number[], d: number, dist: Int32Array): number[] {
  const next: number[] = [];
  const push = (o: number): void => {
    if (dist[o] < 0) next.push(o);
  };
  for (const c of front) {
    if (dist[c] >= 0) continue;
    dist[c] = d;
    gHeight[c] = -Math.min(W.maxDepth, d * W.depthPer);
    each4(N, c, push);
  }
  return next;
}
