// An army with many ranks can have thousands of weaker bearers between two strong ones.
// Partition only queried cells, in descending power layers. One live hit proves the answer.
import { BOOST_KINDS, type UnitBoosts } from '../data/unit-boost.ts';
import { HUMAN } from '../sim/faction.ts';
import { soldierCells } from './soldier-grid.ts';
import { SOL, SOL_IDS } from './soldier-slots.ts';

const WIDTH = BOOST_KINDS.length;
const powers: number[] = [];
let revision = -1;
let first = new Int32Array(0);
let next = new Int32Array(0);
let stamp = new Float64Array(0);

export function auraLayers(boosts: UnitBoosts): void {
  powers.length = 0;
  for (const kind of BOOST_KINDS) {
    const v = boosts[kind]?.auraHaste;
    if (v && !powers.includes(v)) powers.push(v);
  }
  powers.sort((a, b) => b - a);
  revision = -1;
  stamp.fill(-1);
}

function indexCell(cell: number): void {
  const { grid } = soldierCells;
  const offset = cell * WIDTH;
  first.fill(-1, offset, offset + WIDTH);
  stamp[cell] = revision;
  for (let q = grid.start[cell]; q < grid.start[cell + 1]; q++) {
    const k = grid.list[q];
    const rate = SOL[k].def.boost?.auraHaste;
    if (!rate || !SOL[k].alive) continue;
    // Old corpses and visitors can retain a definition from before the latest grant.
    const level = powers.indexOf(rate);
    if (level < 0) continue;
    const index = offset + level;
    next[k] = first[index];
    first[index] = k;
  }
}

function findSource(cell: number, level: number, x: number, z: number): number {
  if (stamp[cell] !== revision) indexCell(cell);
  for (let slot = first[cell * WIDTH + level]; slot !== -1; slot = next[slot]) {
    const s = SOL[slot];
    if (!s.alive || s.f !== HUMAN) continue;
    if ((s.x - x) ** 2 + (s.z - z) ** 2 <= (s.def.boost?.auraRadius ?? 0) ** 2) return slot;
  }
  return -1;
}

/** A replacement between builds must stay on the ordinary live query until the next soldier index. */
export function auraSource(x: number, z: number, radius: number): number {
  const { grid, drift } = soldierCells;
  if (SOL.length < 192 || grid.count !== SOL.length || SOL_IDS.next !== soldierCells.next) return -2;
  const o = grid.o;
  if (revision !== soldierCells.revision) {
    revision = soldierCells.revision;
    const cells = o.rows * o.cols;
    if (stamp.length < cells) {
      first = new Int32Array(cells * WIDTH);
      stamp = new Float64Array(cells);
    }
    if (next.length < grid.count) next = new Int32Array(grid.count * 2);
  }
  return nearestLayer(x, z, radius + drift + 1e-6);
}

function rowSource(left: number, right: number, skip: number, level: number, x: number, z: number): number {
  for (let i = left; i <= right; i++) {
    if (i === skip) continue;
    const hit = findSource(i, level, x, z);
    if (hit >= 0) return hit;
  }
  return -1;
}

function nearestLayer(x: number, z: number, r: number): number {
  const o = soldierCells.grid.o;
  const u = x - o.minX;
  const v = z - o.minZ;
  const c = Math.max(0, Math.min(o.cols - 1, Math.floor(u / o.cell)));
  const row = Math.max(0, Math.min(o.rows - 1, Math.floor(v / o.cell)));
  const centre = row * o.cols + c;
  const left = Math.min(c, Math.max(0, Math.floor((u - r) / o.cell)));
  const right = Math.max(c, Math.min(o.cols - 1, Math.floor((u + r) / o.cell)));
  const low = Math.min(row, Math.max(0, Math.floor((v - r) / o.cell)));
  const high = Math.max(row, Math.min(o.rows - 1, Math.floor((v + r) / o.cell)));
  for (let level = 0; level < powers.length; level++) {
    const close = findSource(centre, level, x, z);
    if (close >= 0) return close;
    for (let k = low; k <= high; k++) {
      const base = k * o.cols;
      const hit = rowSource(base + left, base + right, centre, level, x, z);
      if (hit >= 0) return hit;
    }
  }
  return -1;
}
