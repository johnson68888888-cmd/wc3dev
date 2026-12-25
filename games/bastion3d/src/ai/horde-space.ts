// A connected walkable perimeter preserves every existing path through a new footprint.

import { BLD, type Footprint } from '../buildings/buildings.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { factoryKey } from '../data/horde-sites.ts';
import { fDist } from '../world/flow.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CAMP, CELL, cellX, cellZ, gBlock, N } from '../world/grid.ts';
import type { Rampart } from './horde-industry-state.ts';
import { doorCell } from './horde-orders.ts';
import { HORDE_F as H, horde } from './horde-state.ts';
export function safePerimeter(key: BuildingKey, p: Footprint): boolean {
  const d = BDEF[key];
  const w = d.w;
  const depth = 'depth' in d ? (d.depth ?? w) : w;
  const line = horde()?.industry.line;
  if (line?.court && BLD[line.court.id]?.alive) {
    if (line.foregate && crossesApproach(line, p, w, depth)) return false;
    const r = line.wing + 1;
    if (Math.abs(p.cx - line.court.x) < r + 1.5 + w / 2 && Math.abs(p.cz - line.court.z) < r + 1.5 + depth / 2)
      return false;
  }
  return safeStrip(p, w, depth, 'fells' in d);
}
/** `fells`: trees round it do not count, they go with those under it. */
export function safeStrip(p: Footprint, w: number, depth: number, fells = false): boolean {
  if (p.ix0 < 1 || p.iz0 < 1 || p.ix0 + w >= N || p.iz0 + depth >= N || p.cells.some(frontReserved)) return false;
  const start = p.iz0 * N + p.ix0;
  return ring(start, w, depth, p, fells) && freeDoors(p, w, depth);
}
function ring(start: number, w: number, depth: number, p: Footprint, fells: boolean) {
  if (!Number.isFinite(fDist[start]) && !Number.isFinite(fDist[p.cells[Math.floor(depth / 2) * w + Math.floor(w / 2)]]))
    return false;
  for (let z = -1; z <= depth; z++)
    for (let x = -1; x <= w; x++) {
      if (x >= 0 && x < w && z >= 0 && z < depth) continue;
      const cell = gBlock[start + z * N + x];
      if (cell !== CELL.free && !(fells && cell === CELL.tree)) return false;
    }
  return true;
}
function freeDoors(p: Footprint, w: number, depth: number) {
  for (const b of BLD) {
    if (
      !b.alive ||
      b.f !== H ||
      (!factoryKey(b.def.key) &&
        b.def.key !== 'nest' &&
        b.def.key !== 'hive' &&
        b.def.key !== 'R02' &&
        b.def.key !== 'T04')
    )
      continue;
    const c = doorCell(b);
    if (Math.abs(cellX(c) - p.cx) < w / 2 + 1 && Math.abs(cellZ(c) - p.cz) < depth / 2 + 1) return false;
  }
  return true;
}

function crossesApproach(line: Rampart, p: Footprint, w: number, d: number) {
  const v = line.vertical;
  const x = p.cx - line.x;
  const z = p.cz - line.z;
  const distance = (v ? x : z) * Math.sign(v ? CAMP.x - line.x : CAMP.z - line.z);
  return (
    distance > 0 &&
    distance < I.apron + 1.5 + (v ? w : d) / 2 &&
    Math.abs(v ? z : x) < I.bastion + 1.5 + (v ? d : w) / 2
  );
}
