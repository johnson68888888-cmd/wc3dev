// Mechanical travel in model metres. The simulation owns production, queues, income and garrison slots.
import { ECO_TICK } from '../data/game.ts';
import { WATER_LOOK } from '../data/terrain.ts';
import { UDEF } from '../data/units.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, inMap, N } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import type { Building } from './buildings.ts';
import { SHORE_REACH } from './tech.ts';

export const millRunning = (b: Building): boolean => b.alive && b.done && b.woodRate > 0;
const ease = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
export function gateTravel(b: Building): number {
  const next = b.queue[0];
  return next && b.done && b.alive ? ease((1.35 - UDEF[next].bt + b.qt) / 0.93) : 0;
}
// A cart returns to the mouth at payout. A lost mine parks in the original pose.
export function cartTravel(held: boolean, remaining: number): number {
  if (!held) return 0;
  const t = 1 - remaining / ECO_TICK;
  return -0.67 * ease(Math.min(t / 0.36, (0.94 - t) / 0.38));
}
export interface Berth {
  x: number;
  z: number;
  yaw: number;
}
function afloat(x: number, z: number): boolean {
  return gBlock[cellIdx(x, z)] === CELL.water && groundY(x, z) < WATER_LOOK.y - 0.19;
}
function fits(x: number, z: number, side: boolean, others: ReadonlySet<Berth>): boolean {
  for (const other of others) if ((other.x - x) ** 2 + (other.z - z) ** 2 < 6.25) return false;
  return keel(x, z, side);
}
function keel(x: number, z: number, side: boolean) {
  for (const d of [-1.08, 0, 1.08])
    for (const w of [-0.42, 0.42]) {
      if (!afloat(x + (side ? w : d), z + (side ? d : w))) return false;
    }
  return true;
}
function candidate(c: number, i: number, j: number, r: number, dist: number) {
  return r < dist && r >= 7 && inMap((c % N) + i, Math.floor(c / N) + j);
}
// Align the keel along the bank at build time. A narrow creek may have no safe berth.
export function findBerth(b: Building, others: ReadonlySet<Berth>): Berth | undefined {
  const c = cellIdx(b.x, b.z);
  const reach = SHORE_REACH + Math.floor(b.def.w / 2) + 2;
  let best: Berth | undefined;
  let dist = reach * reach + 1;
  for (let i = -reach; i <= reach; i++)
    for (let j = -reach; j <= reach; j++) {
      const r = i * i + j * j;
      if (!candidate(c, i, j, r, dist)) continue;
      const at = c + i + j * N;
      if (gBlock[at] !== CELL.water) continue;
      const x = cellX(at);
      const z = cellZ(at);
      const side = Math.abs(i) > Math.abs(j);
      if (!fits(x, z, side, others)) continue;
      best = { x, z, yaw: side ? Math.PI / 2 : 0 };
      dist = r;
    }
  return best;
}
