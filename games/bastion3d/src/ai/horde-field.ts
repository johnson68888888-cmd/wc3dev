// Assign a bounded escort or raid from already trained legion members. Routes are discarded on loss of contact.

import type { Building } from '../buildings/buildings.ts';
import { BLD } from '../buildings/buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { hostType } from '../data/legion.ts';
import { G } from '../sim/game-state.ts';
import { astar, nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ, N } from '../world/grid.ts';
import { Z, ZSTATE, zId, zRowOf } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import { doorCell } from './horde-orders.ts';
import { HORDE_F as H, hordeTier } from './horde-state.ts';

function objective(h: Horde) {
  const r = h.industry;
  const attack = BLD.find((b) => b.alive && b.f === H && G.time - b.hitT < I.rally);
  const temple = r.jobs.find((o) => o.product.startsWith('F'));
  const leader = r.live.map((id) => (id ? zRowOf(id, -1) : -1)).find((i) => i >= 0 && h.sq[Z.sq[i] - 1]?.hold);
  const b = attack ?? (leader !== undefined ? undefined : temple ? BLD[temple.site] : undefined);
  r.guard = b ? flank(b) : leader !== undefined ? cellIdx(Z.x[leader], Z.z[leader]) : -1;
  if (r.guard >= 0) {
    r.order = attack ? 'return' : leader !== undefined ? 'rally' : 'guard';
    r.objective = -1;
    return r.guard;
  }
  return raidGoal(h);
}
function raidGoal(h: Horde) {
  const r = h.industry;
  if (r.nextRaid <= G.time) {
    const target = r.reports.find((o) => o.key === 'saw' || o.key === 'dock');
    if (target) {
      r.objective = target.id;
      r.nextRaid = G.time + I.interval[hordeTier()];
      r.assault = G.time + I.forward;
    }
  }
  const report = r.reports.find((o) => o.id === r.objective);
  if (report && G.time < r.assault) {
    r.order = 'raid';
    return nearestFree(cellIdx(report.x, report.z));
  }
  r.order = 'attack';
  return -1;
}
export function fieldOrders(h: Horde): void {
  const r = h.industry;
  const goal = objective(h);
  r.detachments = {};
  if (goal < 0) return;
  const list: number[] = [];
  for (const id in G.cohorts) {
    const i = zRowOf(+id, -1);
    if (i >= 0 && Z.state[i] === ZSTATE.active && !hostType(Z.host[i])?.boss) list.push(i);
  }
  const x = cellX(goal);
  const z = cellZ(goal);
  const distance = (i: number) => (Z.x[i] - x) ** 2 + (Z.z[i] - z) ** 2;
  list.sort((a, b) => distance(a) - distance(b));
  const budget = Math.min(I.slots, hordeTier() + 1 + (r.helpers.some((a) => a.job === 'H04') ? 1 : 0));
  for (const i of list.slice(0, budget)) {
    if (r.guard >= 0 && r.order !== 'return' && distance(i) > I.forward ** 2) continue;
    const path = astar(Z.x[i], Z.z[i], x, z, I.pathBudget, H);
    if (path) r.detachments[Z.id[i]] = { id: zId(i), goal, path, index: 0 };
  }
}

function flank(b: Building) {
  const c = doorCell(b);
  return c + (Math.abs(G.campX - b.x) > Math.abs(G.campZ - b.z) ? N : 1);
}
