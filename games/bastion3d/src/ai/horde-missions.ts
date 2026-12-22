// Small paid parties follow saved waypoints. The crowd still shares the siege field.

import { BLD, type Building } from '../buildings/buildings.ts';
import { HELPERS, INDUSTRY as I } from '../data/horde-industry.ts';
import { MAP_SITE } from '../data/map-layer.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { siteApproach } from '../scenario/site-approach.ts';
import { G } from '../sim/game-state.ts';
import { deposit, spaceFor } from '../sim/storage.ts';
import { astar, nearestFree } from '../world/flow.ts';
import { CAMP, cellIdx, cellX, cellZ } from '../world/grid.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import { fieldOrders } from './horde-field.ts';
import type { Retainer, Route } from './horde-industry-state.ts';
import { doorCell } from './horde-orders.ts';
import { hordeSees } from './horde-sense.ts';
import { HORDE_F as H, horde } from './horde-state.ts';

function observeSites(h: Horde) {
  const doc = LAYER.doc;
  if (!doc) return;
  for (let k = 0; k < doc.sites.length; k++) {
    const kind = doc.sites[k].kind;
    if (kind !== 'mine' && kind !== 'lumber') continue;
    const p = LAYER.sites[k];
    if (hordeSees(p.x, p.z) && !h.industry.mines.includes(k)) h.industry.mines.push(k);
  }
}
function carry(h: Horde, a: Retainer, i: number, home: Building) {
  const c = doorCell(home);
  if (a.loaded) {
    if (Math.hypot(cellX(c) - Z.x[i], cellZ(c) - Z.z[i]) < 2) {
      if (spaceFor(H, 'bone') < I.cargo) return c;
      deposit(H, 'bone', I.cargo);
      a.loaded = false;
    }
    return c;
  }
  let best = -1;
  let dist = Number.POSITIVE_INFINITY;
  for (const k of h.industry.mines) {
    const p = LAYER.sites[k];
    const d = Math.hypot(p.x - home.x, p.z - home.z);
    if (d >= dist) continue;
    const t = siteApproach(cellIdx(p.x, p.z), Z.x[i], Z.z[i], H);
    if (t < 0) continue;
    if (Math.hypot(p.x - Z.x[i], p.z - Z.z[i]) <= MAP_SITE.r && !G.scn.own[k]) {
      a.loaded = true;
      return c;
    }
    dist = d;
    best = t;
  }
  return best >= 0 ? best : c;
}
function objective(h: Horde, a: Retainer, i: number, b: Building) {
  if (a.job === 'H02') return carry(h, a, i, b);
  if (a.job === 'H01') {
    const work = BLD.find((x) => x.f === H && x.alive && !x.done);
    if (work) {
      if (Math.hypot(work.x - Z.x[i], work.z - Z.z[i]) <= work.def.w / 2 + 2) h.industry.builder = work.id;
      return doorCell(work);
    }
  }
  if (a.job === 'H03') {
    const side = (G.factions[H].mem.thinks >> 4) % 4;
    const angle = (side * Math.PI) / 2;
    return nearestFree(cellIdx(CAMP.x + Math.cos(angle) * I.rally, CAMP.z + Math.sin(angle) * I.rally));
  }
  const target = BLD.find((x) => x.alive && x.f === H && G.time - x.hitT < I.rally);
  if (a.job === 'H04' && !target) return h.industry.guard;
  return doorCell(target ?? b);
}
function reassign(a: Retainer): Building | undefined {
  const home = BLD[a.home];
  if (home?.alive) return home;
  a.loaded = false;
  const next =
    BLD.find((b) => b.f === H && b.alive && b.done && b.def.key === HELPERS[a.job].home) ??
    (a.job === 'H03' ? BLD.find((b) => b.f === H && b.alive && b.done && b.def.key === 'hive') : undefined);
  if (next) a.home = next.id;
  return next;
}
// An orphaned carrier would otherwise join the attack path before the replacement mine opens.
function shelter(a: Retainer): number {
  if (a.job !== 'H02') return -1;
  const depot =
    BLD.find((b) => b.alive && b.done && b.f === H && b.def.key === 'R04') ??
    BLD.find((b) => b.alive && b.done && b.f === H && b.def.key === 'hive');
  return depot ? doorCell(depot) : a.goal;
}
export function missionOrders(h: Horde): void {
  observeSites(h);
  fieldOrders(h);
  const r = h.industry;
  r.builder = -1;
  for (const a of r.helpers) {
    const b = reassign(a);
    const i = zRowOf(a.id, -1);
    if (i < 0) continue;
    const goal = b?.alive ? objective(h, a, i, b) : shelter(a);
    a.goal = goal;
    a.path = goal < 0 ? [] : (astar(Z.x[i], Z.z[i], cellX(goal), cellZ(goal), I.pathBudget, H) ?? []);
    a.index = 0;
  }
}
export function followDuty(i: number, st: Float64Array): boolean {
  if (G.finalSpawned || Z.tgt[i] !== -1) return false;
  const r = horde()?.industry;
  const a: Route | undefined = Z.duty[i] ? r?.helpers[Z.duty[i] - 1] : r?.detachments[Z.id[i]];
  if (!a || a.id !== Z.id[i] || a.goal < 0) return false;
  st[0] = st[1] = 0;
  while (a.index < a.path.length) {
    const p = a.path[a.index];
    const x = p[0] - Z.x[i];
    const z = p[1] - Z.z[i];
    const d = Math.hypot(x, z);
    if (d > 0.55) {
      st[0] = x / d;
      st[1] = z / d;
      return true;
    }
    a.index++;
  }
  return !!Z.duty[i] || a.goal === r?.guard;
}
