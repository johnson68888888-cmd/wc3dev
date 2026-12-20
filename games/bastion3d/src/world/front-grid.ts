// Reserve wide, continuous corridors before forests grow. The same mask protects them from solid landmarks.
import { smooth } from '@wc3dev/core';
import {
  battleFront,
  type Front,
  frontAlly,
  frontBase,
  frontPoint,
  frontRoutes,
  type MapPoint,
  FRONT_RULE as R,
} from '../data/fronts.ts';
import { RELIEF } from '../data/map.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gHeight, gLevel, HALF, MAP, NN } from './grid.ts';

// Signed percentage of the road half-width, with a sentinel off the route.
export let laneOffset = new Int8Array(0);
export const OFF_LANE = -128;
export function nestGround(c: number): boolean {
  const pass = battleFront(MAP)?.pass;
  if (!pass) return true;
  return !frontReserved(c) && (pass === 'east' ? cellX(c) : -cellZ(c)) >= R.nestBuffer;
}

let mouths = new Uint8Array(0);
export function waveMouth(c: number): boolean {
  return !!mouths[c];
}
let protectedCells = new Uint8Array(0);
export function frontReserved(c: number): boolean {
  return !!protectedCells[c];
}
export function planFront(): boolean {
  const f = battleFront(MAP);
  protectedCells = new Uint8Array(f ? NN : 0);
  laneOffset = new Int8Array(f ? NN : 0).fill(OFF_LANE);
  mouths = new Uint8Array(f ? NN : 0);
  if (!f) return false;
  [CAMP.x, CAMP.z] = frontBase(MAP, f);
  return true;
}
function clear([x, z]: MapPoint, r: number): void {
  for (let a = -r; a <= r; a++)
    for (let b = -r; b <= r; b++) {
      const c = cellIdx(x + a, z + b);
      if (c < 0) continue;
      protectedCells[c] = 1;
      gBlock[c] = CELL.free;
      gLevel[c] = 0;
      gHeight[c] = 0;
    }
}
function routeStep(f: Front, x: number, z: number, dx: number, dz: number): void {
  const across = f.pass === 'east' ? x : z;
  const open = f.pass ? smooth(R.throat, R.flare, Math.abs(across)) : 1;
  const roll = 0.65 + 0.22 * Math.sin(x * 0.054 + z * 0.08) + 0.13 * Math.cos(z * 0.14 - x * 0.12);
  const r = R.road + Math.round(R.shoulder * open * roll);
  clear([x, z], r);
  const k = 100 / (Math.hypot(dx, dz) * r);
  for (let a = -r; a <= r; a++)
    for (let b = -r; b <= r; b++) {
      const c = cellIdx(x + a, z + b);
      if (c < 0 || a * a + b * b > r * r) continue;
      const offset = Math.round((dx * b - dz * a) * k);
      if (Math.abs(offset) < Math.abs(laneOffset[c])) laneOffset[c] = offset;
    }
}
function path([x, z]: MapPoint, [u, v]: MapPoint, f?: Front): void {
  const length = Math.max(1, Math.abs(u - x), Math.abs(v - z));
  for (let i = 0; i <= length; i++) {
    const a = Math.round(x + ((u - x) * i) / length);
    const b = Math.round(z + ((v - z) * i) / length);
    if (f && (x !== u || z !== v)) routeStep(f, a, b, u - x, v - z);
    else clear([a, b], R.road);
  }
}
export function clearFront(): void {
  const f = battleFront(MAP);
  if (!f) return;
  const home = frontBase(MAP, f);
  const ally = frontAlly(MAP, f);
  const hive = frontPoint(MAP, f.hive);
  clear(home, R.base);
  clear(ally, R.ally);
  path(home, ally);
  clear(hive, R.hive);
  let nearest = Number.POSITIVE_INFINITY;
  let door = home;
  for (const lane of frontRoutes(MAP, f)) {
    const [a, b] = lane[0];
    clear(lane[0], R.gate);
    for (let i = -R.spawn; i <= R.spawn; i++)
      for (let j = -R.spawn; j <= R.spawn; j++) mouths[cellIdx(a + i, b + j)] = 1;
    const d = Math.hypot(a - hive[0], b - hive[1]);
    if (d < nearest) {
      nearest = d;
      door = lane[0];
    }
    for (let i = 1; i < lane.length; i++) path(lane[i - 1], lane[i], f);
  }
  path(hive, door);
}
// Span the entire map, including the border. Ramps must never open a second crossing.
function barrier(f: Front): void {
  if (!f.pass) return;
  for (let along = -HALF; along < HALF; along++) {
    const width = 5 + Math.round(1.5 * Math.sin(along * 0.16));
    for (let across = -width; across <= width; across++) {
      const c = f.pass === 'east' ? cellIdx(across, along) : cellIdx(along, across);
      const rock = Math.abs(along + 0.5) > R.pass;
      gLevel[c] = rock ? 2 : 0;
      gHeight[c] = gLevel[c] * RELIEF.step;
      gBlock[c] = rock ? CELL.cliff : CELL.free;
      protectedCells[c] = 1;
    }
  }
}
export function keepFront(keep: Uint8Array): void {
  const f = battleFront(MAP);
  if (!f) return;
  barrier(f);
  for (let c = 0; c < NN; c++) if (protectedCells[c]) keep[c] = 1;
}
