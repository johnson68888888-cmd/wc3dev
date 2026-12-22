// Pay for a connected curtain in one think. Both flanks and the gate apron must remain passable around the ends.

import { BLD, type Building, footprint } from '../buildings/buildings.ts';
import { buildCheck, placeCheck } from '../buildings/tech.ts';
import { BDEF } from '../data/buildings.ts';
import { oriented } from '../data/footprint.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CAMP, CELL, cellIdx, gBld, gBlock } from '../world/grid.ts';
import { flatCells } from '../world/heights.ts';
import { natural } from './curtain.ts';
import type { Horde } from './faction-state.ts';
import { bankCourt } from './horde-curtain.ts';
import type { Rampart as Line } from './horde-industry-state.ts';
import { safePerimeter, safeStrip } from './horde-space.ts';
import { HORDE_F as H, hordeTier } from './horde-state.ts';
import { issue } from './issue.ts';

function perimeter(b: Building, x: number, z: number, r: number): Line | null {
  if (r < b.def.w / 2 + 2) return null;
  if (!ringClear(x, z, r)) return null;
  const line = gateFace(b, x, z, r);
  if (clearApproach(line)) line.foregate = true;
  return line;
}
const openRing = (cells: number[]) => flatCells(cells) && Number.isFinite(fDist[cells[0]]);
const borderBlocked = (c: number) => c < 0 || gBlock[c] !== CELL.free || frontReserved(c);
function ringClear(x: number, z: number, r: number) {
  const cells: number[] = [];
  for (let a = -r - 1; a <= r + 1; a++)
    for (let d = -r - 1; d <= r + 1; d++) {
      const reach = Math.max(Math.abs(a), Math.abs(d));
      if (reach < r - 1) continue;
      const c = cellIdx(x + a, z + d);
      if (borderBlocked(c)) return false;
      if (reach !== r) continue;
      if (placeCheck(H, BDEF.D01, footprint(BDEF.D01, x + a, z + d), true, true)) return null;
      cells.push(c);
    }
  return openRing(cells);
}
function gateFace(b: Building, x: number, z: number, r: number): Line {
  const dx = CAMP.x - x;
  const dz = CAMP.z - z;
  const vertical = Math.abs(dx) > Math.abs(dz);
  return {
    x: x + (vertical ? Math.sign(dx) * r : 0),
    z: z + (vertical ? 0 : Math.sign(dz) * r),
    vertical,
    wing: r - 1,
    court: { id: b.id, x, z, paid: 0 },
  };
}
export function reserveCourt(h: Horde): void {
  const s = h.industry;
  if (s.line?.court && !BLD[s.line.court.id]?.alive) {
    s.line = null;
    s.nextWall = 0;
    s.breach = 0;
  }
  if (s.nextWall || s.line) return;
  s.nextWall = G.time + I.wallRetry;
  const nests = BLD.filter((b) => b.alive && b.done && b.f === H && (b.def.key === 'hive' || b.def.key === 'nest'));
  nests.sort((a, b) => Number(!!b.def.lair) - Number(!!a.def.lair));
  for (const b of nests) {
    s.line = chooseCourt(b);
    if (s.line) return;
  }
}
function chooseCourt(b: Building) {
  const offsets = b.def.w % 2 ? [0] : [-0.5, 0.5];
  for (const r of I.courtRadius)
    for (const i of offsets)
      for (const j of offsets) {
        const line = perimeter(b, b.x + i, b.z + j, r);
        if (line) return line;
      }
  return terrainCourt(b, offsets);
}
function terrainCourt(b: Building, offsets: number[]) {
  for (const r of I.bankRadius.filter((n) => n >= b.def.w / 2 + 2))
    for (const i of offsets)
      for (const j of offsets) {
        const line = gateFace(b, b.x + i, b.z + j, r);
        if (!bankCourt(line)) continue;
        if (clearApproach(line)) line.foregate = true;
        return line;
      }
  return null;
}

function segments(line: Line) {
  const { x, z, vertical, wing } = line;
  const orders = [{ key: 'D02' as 'D01' | 'D02', x, z, vertical }];
  for (let j = 2; j <= wing + 1; j++)
    for (const d of [-j, j])
      orders.push({ key: 'D01', x: vertical ? x : x + d, z: vertical ? z + d : z, vertical: false });
  return orders;
}
function forward(line: Line, d: number, k: number) {
  const v = line.vertical;
  const shift = d * Math.sign(v ? CAMP.x - line.x : CAMP.z - line.z);
  return { x: line.x + (v ? shift : k), z: line.z + (v ? k : shift) };
}
function clearApproach(line: Line) {
  const cells: number[] = [];
  for (let d = 1; d <= I.apron + 1; d++)
    for (let k = -I.bastion - 1; k <= I.bastion + 1; k++) {
      const p = forward(line, d, k);
      const c = cellIdx(p.x, p.z);
      if (borderBlocked(c)) return false;
      cells.push(c);
    }
  return openRing(cells);
}
function forecourt(line: Line) {
  const face = forward(line, I.apron, 0);
  const orders = segments({ ...line, ...face, wing: I.bastion - 1 });
  for (let d = 1; d < I.apron; d++)
    for (const k of [-I.bastion, I.bastion]) orders.push({ ...forward(line, d, k), key: 'D01', vertical: false });
  return orders;
}
function section(line: Line, side: number) {
  return outline(line, side).filter((o) => o.key === 'D02' || !natural(gBlock[cellIdx(o.x, o.z)]));
}
function outline(line: Line, side: number) {
  if (side === I.wallStages) return forecourt(line);
  const core = line.court;
  if (!core || !side) return segments(line);
  if (side === 3) return segments({ ...line, x: 2 * core.x - line.x, z: 2 * core.z - line.z });
  const r = line.wing + 1;
  const wing = (side === 1 ? -1 : 1) * r;
  return Array.from({ length: 2 * r - 1 }, (_, j) => ({
    key: 'D01' as const,
    x: core.x + (line.vertical ? j + 1 - r : wing),
    z: core.z + (line.vertical ? wing : j + 1 - r),
    vertical: false,
  }));
}
function clear(line: Line) {
  const { x, z, vertical, wing } = line;
  const w = vertical ? 1 : 3 + 2 * wing;
  const depth = vertical ? 3 + 2 * wing : 1;
  const p = footprint({ ...BDEF.D02, w, depth }, x, z);
  if (!safeStrip(p, w, depth) || !flatCells(p.cells)) return false;
  return !SOL.some((u) => u.alive && Math.abs(u.x - x) < w / 2 + 1 && Math.abs(u.z - z) < depth / 2 + 1);
}
function stock(side: number) {
  return I.stock[hordeTier()] + (side === I.wallStages ? I.outerReserve : 0);
}
function build(line: Line, side = 0) {
  if (!line.court && !clear(line)) return false;
  let meat = 0;
  let bone = 0;
  const orders = section(line, side).filter((o) => {
    const b = BLD[gBld[cellIdx(o.x, o.z)]];
    return !b?.alive || b.f !== H || b.def.key !== o.key;
  });
  if (!orders.length) return false;
  for (const o of orders) {
    const d = oriented(o.key, o.vertical);
    if (SOL.some((u) => u.alive && Math.abs(u.x - o.x) < d.w / 2 + 1 && Math.abs(u.z - o.z) < (d.depth ?? d.w) / 2 + 1))
      return false;
    if (buildCheck(H, d, footprint(d, o.x, o.z))) return false;
    meat += d.essence ?? 0;
    bone += d.bone ?? 0;
  }
  const w = wallet(H);
  if (w.essence < meat + stock(side) || w.bone < bone) return false;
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
function guarded(x: number, z: number, r: number): boolean {
  return BLD.some((b) => b.alive && b.f === H && b.def.range && Math.hypot(x - b.x, z - b.z) < r);
}
function reinforceGate(line: Line) {
  const flank = line.foregate ? I.bastion + I.turretOffset : line.wing;
  for (const s of [-1, 1]) {
    const spot = forward(line, I.turretOffset, s * flank);
    if (guarded(spot.x, spot.z, I.bastion)) continue;
    if (raiseTurret(spot.x, spot.z, s < 0)) return;
  }
}
function raiseTurret(x: number, z: number, left: boolean) {
  const order = left ? (['D04', 'D03', 'spike'] as const) : (['D05', 'D03', 'D04', 'spike'] as const);
  for (const key of order) {
    const d = BDEF[key];
    const fp = footprint(d, x, z);
    if (wallet(H).essence < (d.essence ?? 0) + I.reserve || buildCheck(H, d, fp) || !safePerimeter(key, fp)) continue;
    if (!issue({ t: 'build', key, x: fp.cx, z: fp.cz, f: H })) return true;
  }
  return false;
}
function service(h: Horde, line: Line) {
  const r = h.industry;
  const count = line.court?.paid ?? 1;
  for (let i = 0; i < count; i++) {
    if (!section(line, i).some((o) => gBld[cellIdx(o.x, o.z)] < 0)) continue;
    if (!r.breach) r.breach = G.time + I.rebuild;
    if (G.time >= r.breach && build(line, i)) r.breach = 0;
    return;
  }
  r.breach = 0;
  extendCourt(h, line, count);
}
function extendCourt(h: Horde, line: Line, count: number) {
  if (line.court && count < I.wallStages + Number(!!line.foregate)) {
    if (!section(line, count).length || build(line, count)) line.court.paid++;
    if (!count) {
      if (!line.court.paid) relocate(h, line.court.id);
      return;
    }
  }
  reinforceGate(line);
}
export function fortifyNest(h: Horde): void {
  const r = h.industry;
  if (G.time < r.nextWall || G.finalSpawned) return;
  if (!r.tech.length && !BLD.some((b) => b.alive && b.f === H && (b.def.key === 'T01' || b.def.key === 'T02'))) return;
  if (!r.line && !r.jobs.some((o) => o.product.startsWith('F')) && !r.live.some(Boolean)) return;
  r.nextWall = G.time + I.wallRetry;
  if (r.line) {
    service(h, r.line);
    return;
  }
  const nests = BLD.filter((b) => b.f === H && b.alive && b.done && (b.def.key === 'nest' || b.def.key === 'hive'));
  const i = Math.floor(G.time / I.wallRetry);
  if (nests.length) r.line = plan(nests[i % nests.length], i);
}

function relocate(h: Horde, id: number) {
  const r = h.industry;
  if (r.tech.length < 2 || wallet(H).essence < I.reserve * 2) return;
  r.line = null;
  for (const b of BLD) {
    if (!b.alive || !b.done || b.f !== H || b.def.key !== 'nest' || b.id === id) continue;
    r.line = chooseCourt(b);
    if (r.line) break;
  }
}
