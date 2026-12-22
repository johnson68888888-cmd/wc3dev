// Paid concentric walls. Work outward from gate shoulders, reserving a straight road through both belts.

import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD, footprint } from '../buildings/buildings.ts';
import { buildCheck } from '../buildings/tech.ts';
import { CITY as C } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { oriented } from '../data/footprint.ts';
import { BASE_SIZE } from '../data/map.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CELL, cellIdx, cellX, cellZ, gBld, gBlock, N } from '../world/grid.ts';
import { inSight } from '../world/vision.ts';
import { expansionStock } from './castle-plots.ts';
import { playerDeputy } from './control-state.ts';
import { abutment, crossing } from './curtain.ts';
import { fixedSite, planAt, visibleSite } from './deputy-sites.ts';
import { hordeFull } from './horde-state.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords } from './own-view.ts';
import { touchedCells } from './touch.ts';

function joined(x: number, z: number) {
  const b = BLD[gBld[cellIdx(x, z)]];
  return b?.alive && b.f === HUMAN && b.def.wall;
}
function flank(x: number, z: number, v: boolean) {
  for (const i of [-2, 2]) for (const j of [-1, 1]) if (abutment(x + (v ? j : i), z + (v ? i : j))) return true;
  return false;
}
function close(x: number, z: number, v: boolean, relief = false) {
  const d = oriented('gate', v);
  if (!ownAffords(d.gold, d.wood) || joined(x, z)) return false;
  const left = abutment(x + (v ? 0 : 2), z + (v ? 2 : 0));
  const right = abutment(x - (v ? 0 : 2), z - (v ? 2 : 0));
  if (relief ? !(left || right || flank(x, z, v)) : !(left && right)) return false;
  const p = footprint(d, x, z);
  if (
    p.cells.some(frontReserved) ||
    !visibleSite(p) ||
    touchedCells(HUMAN, p.cells) ||
    planAt(x, z, BDEF.gate.w) >= 0 ||
    buildCheck(HUMAN, d, p)
  )
    return false;
  return !issue({ t: 'build', key: 'gate', x, z, vertical: v, f: HUMAN });
}
function order(k: number, front: number) {
  return (front + k) % 4;
}
function gateAt(r: number, i: number) {
  const [dx, dz] = DIRS4[i];
  return close(OWN.homeX + r * dx, OWN.homeZ + r * dz, dx !== 0);
}
function segment(x: number, z: number) {
  return fixedSite(BDEF.wall, x, z) && !issue({ t: 'build', key: 'wall', x, z, f: HUMAN });
}
const checks = () => (N <= BASE_SIZE ? C.compactChecks : C.wallChecks);
function curtain(r: number, front: number, phase: number) {
  let tested = 0;
  // Rotate the inspection start to avoid repeatedly trying an occupied or inaccessible segment.
  const start = phase % 3 === 0 ? Math.floor(phase / 3) % (r - 1) : 0;
  for (let j = 0; j < r - 1; j++) {
    const offset = 2 + ((start + j) % (r - 1));
    for (let k = 0; k < 8; k++) {
      const [dx, dz] = DIRS4[order(k >> 1, front)];
      const sign = (k % 2) * 2 - 1;
      const x = OWN.homeX + dx * r + sign * dz * offset;
      const z = OWN.homeZ + dz * r + sign * dx * offset;
      if (!legalStrip(x, z)) continue;
      if (segment(x, z)) {
        extend(x, z, sign * dz, sign * dx, r - offset);
        return true;
      }
      if (++tested >= checks()) return false;
    }
  }
  return false;
}
// A short drag from the shoulder uses the remaining city purse. Recheck the route after each order.
function extend(x: number, z: number, dx: number, dz: number, room: number) {
  const a = playerDeputy().army;
  if (!a || a.city.wood < expansionStock()) return;
  for (let j = 1; j < C.wallBatch && j <= room; j++) {
    if (a.city.wood < C.wallBuffer + BDEF.wall.wood) break;
    const u = x + j * dx;
    const v = z + j * dz;
    if (!legalStrip(u, v) || !segment(u, v)) break;
  }
}
function legalStrip(x: number, z: number) {
  const c = cellIdx(x, z);
  return c >= 0 && inSight(x, z) && !frontReserved(c) && gBlock[c] === CELL.free;
}
function cover(r: number, front: number) {
  const key = r === C.front ? 'tower' : 'frost';
  const d = BDEF[key];
  if (!ownAffords(d.gold, d.wood + C.wallBuffer)) return false;
  for (let j = 0; j < 4; j++) {
    const [dx, dz] = DIRS4[order(j, front)];
    for (const s of [-1, 1]) {
      const x = OWN.homeX + dx * (r - C.gateSetback) + dz * C.gateFlank * s;
      const z = OWN.homeZ + dz * (r - C.gateSetback) + dx * C.gateFlank * s;
      if (
        Math.abs(Math.max(Math.abs(x - OWN.homeX), Math.abs(z - OWN.homeZ)) - C.front) < d.w / 2 ||
        !fixedSite(d, x, z)
      )
        continue;
      if (!issue({ t: 'build', key, x, z, f: HUMAN })) return true;
    }
  }
  return false;
}
export function fortifyCity(towers: number, gates: number): boolean {
  if (!hordeFull()) return false;
  const d = playerDeputy();
  const front = d.army?.front ?? d.cursor % 4;
  const outer = G.wave >= C.secondWave && gates >= (d.army ? 1 : 2) && OWN.wood >= expansionStock();
  if (
    d.cursor % C.towerCycle === 0 &&
    (towers < C.castleTowers || outer) &&
    cover(towers < C.castleTowers ? C.front : C.outer, front)
  )
    return true;
  return raiseWalls(towers, d.cursor, front, outer);
}
function raiseWalls(towers: number, cursor: number, front: number, outer: boolean) {
  if (OWN.wood < C.wallBuffer + BDEF.wall.wood) return false;
  if (cursor % 3 === 1) return false;
  for (let j = 0; j < 4; j++) if (gateAt(C.front, order(j, front))) return true;
  if (curtain(C.front, front, cursor)) return true;
  if (stitch(C.front, cursor)) return true;
  if (!outer || towers < (playerDeputy().army && N > BASE_SIZE ? C.firstTowers : C.castleTowers)) return false;
  return outerWall(cursor, front);
}
function outerWall(cursor: number, front: number) {
  for (let j = 0; j < 4; j++) if (gateAt(C.outer, order(j, front))) return true;
  return N > BASE_SIZE && cursor % 2 === 0
    ? stitch(C.outer, cursor) || curtain(C.outer, front, cursor)
    : curtain(C.outer, front, cursor) || stitch(C.outer, cursor);
}

const gap: number[] = [];
function stitch(r: number, phase: number) {
  if (!playerDeputy().army) return false;
  const { homeX: x, homeZ: z } = OWN;
  for (let i = 0; i < C.bend; i++) {
    if (!crossing(x, z, r, HUMAN, gap, false, true, phase * 7 + i * 3 * r)) return false;
    if (plug(x, z, r)) return true;
  }
  return false;
}
function plug(x: number, z: number, r: number) {
  let left: number = checks();
  for (let offset = 0; offset <= C.bend; offset++)
    for (const c of gap) {
      const u = cellX(c);
      const v = cellZ(c);
      if (Math.abs(Math.max(Math.abs(u - x), Math.abs(v - z)) - r) !== offset || !legalStrip(u, v)) continue;
      const vertical = Math.abs(u - x) > Math.abs(v - z);
      if (close(u, v, vertical) || segment(u, v) || postern(u, v, vertical)) return true;
      if (--left <= 0) return false;
    }
  return false;
}

function postern(x: number, z: number, v: boolean) {
  for (const d of [0, -1, 1]) {
    if (close(x + (v ? 0 : d), z + (v ? d : 0), v, true)) return true;
  }
  return false;
}
