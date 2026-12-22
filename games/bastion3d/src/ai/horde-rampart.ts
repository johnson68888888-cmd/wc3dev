// Pay for a connected curtain in one think. Both flanks and the gate apron must remain passable around the ends.
import { BLD, type Building, footprint } from '../buildings/buildings.ts';
import { buildCheck } from '../buildings/tech.ts';
import { BDEF } from '../data/buildings.ts';
import { oriented } from '../data/footprint.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { CAMP, cellIdx, gBld } from '../world/grid.ts';
import { flatCells } from '../world/heights.ts';
import type { Horde } from './faction-state.ts';
import { safeStrip } from './horde-space.ts';
import { HORDE_F as H, hordeTier } from './horde-state.ts';
import { issue } from './issue.ts';

interface Line {
  x: number;
  z: number;
  vertical: boolean;
  wing: number;
}
function segments(line: Line) {
  const { x, z, vertical, wing } = line;
  const orders = [{ key: 'D02' as 'D01' | 'D02', x, z, vertical }];
  for (let j = 2; j <= wing + 1; j++)
    for (const d of [-j, j])
      orders.push({ key: 'D01', x: vertical ? x : x + d, z: vertical ? z + d : z, vertical: false });
  return orders;
}
function clear(line: Line) {
  const { x, z, vertical, wing } = line;
  const w = vertical ? 1 : 3 + 2 * wing;
  const depth = vertical ? 3 + 2 * wing : 1;
  const p = footprint({ ...BDEF.D02, w, depth }, x, z);
  if (!safeStrip(p, w, depth) || !flatCells(p.cells)) return false;
  return !SOL.some((u) => u.alive && Math.abs(u.x - x) < w / 2 + 1 && Math.abs(u.z - z) < depth / 2 + 1);
}
function build(line: Line) {
  if (!clear(line)) return false;
  let meat = 0;
  let bone = 0;
  const orders = segments(line).filter((o) => {
    const b = BLD[gBld[cellIdx(o.x, o.z)]];
    return !b?.alive || b.f !== H || b.def.key !== o.key;
  });
  if (!orders.length) return false;
  for (const o of orders) {
    const d = oriented(o.key, o.vertical);
    if (buildCheck(H, d, footprint(d, o.x, o.z))) return false;
    meat += d.essence ?? 0;
    bone += d.bone ?? 0;
  }
  const w = wallet(H);
  if (w.essence < meat + I.stock[hordeTier()] || w.bone < bone) return false;
  for (const o of orders) if (issue({ t: 'build', f: H, ...o })) return false;
  return true;
}
function plan(b: Building, offset: number) {
  const dx = CAMP.x - b.x;
  const dz = CAMP.z - b.z;
  const vertical = Math.abs(dx) > Math.abs(dz);
  const sign = Math.sign(vertical ? dx : dz);
  for (let k = 0; k < I.wallBudget; k++) {
    const dist = I.wallDistance[k % I.wallDistance.length] * sign;
    const side = (((offset + Math.floor(k / I.wallDistance.length)) % 7) - 3) * 2;
    const x = Math.floor(b.x + (vertical ? dist : side)) + 0.5;
    const z = Math.floor(b.z + (vertical ? side : dist)) + 0.5;
    const line = { x, z, vertical, wing: I.wing[hordeTier()] };
    if (build(line)) return line;
  }
  return null;
}
export function fortifyNest(h: Horde): void {
  const r = h.industry;
  if (G.time < r.nextWall || !r.tech.length || G.finalSpawned) return;
  if (!r.line && !r.jobs.some((o) => o.product.startsWith('F')) && !r.live.some(Boolean)) return;
  r.nextWall = G.time + I.wallRetry;
  if (r.line) {
    const damaged = segments(r.line).some((o) => gBld[cellIdx(o.x, o.z)] < 0);
    if (!damaged) {
      r.breach = 0;
      return;
    }
    if (!r.breach) r.breach = G.time + I.rebuild;
    if (G.time >= r.breach && build(r.line)) r.breach = 0;
    return;
  }
  const nests = BLD.filter((b) => b.f === H && b.alive && b.done && (b.def.key === 'nest' || b.def.key === 'hive'));
  const i = Math.floor(G.time / I.wallRetry);
  if (nests.length) r.line = plan(nests[i % nests.length], i);
}
