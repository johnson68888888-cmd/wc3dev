// Paid production, permanent research, blocked exits and the four independent boss lifecycles.

import { BLD, type Building } from '../buildings/buildings.ts';
import type { Cost } from '../data/def-shape.ts';
import { BRANCHES, DISCIPLINES, type Discipline, HELPERS, type Helper, INDUSTRY as I } from '../data/horde-industry.ts';
import { FACTORIES, factoryKey } from '../data/horde-sites.ts';
import { hostType } from '../data/legion.ts';
import { ZTYPE } from '../data/zombies.ts';
import { enlist } from '../legion/wave.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { canPay, pay } from '../sim/wallet.ts';
import { fDist } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock } from '../world/grid.ts';
import { Z, ZSTATE, zGather, zId, zRowOf, zSpawn } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import type { Product, WorkOrder } from './horde-industry-state.ts';
import { HORDE_F as H, horde } from './horde-state.ts';

export const discipline = (k: string): k is Discipline => Object.hasOwn(DISCIPLINES, k);
export const helper = (k: string): k is Helper => Object.hasOwn(HELPERS, k);
export const worksAt = (id: BuildingId): WorkOrder | undefined => horde()?.industry.jobs.find((o) => o.site === id);
const standing = (key: string) => BLD.some((b) => b.f === H && b.alive && b.done && b.def.key === key);
const branchOf = (key: string): number => BRANCHES.findIndex((d) => d.temple === key);
function orderPrice(k: Product): Cost {
  if (discipline(k)) return DISCIPLINES[k].cost;
  if (helper(k)) return HELPERS[k].cost;
  return FACTORIES[k].price;
}
export function rebirthCost(h: Horde, k: Product): number {
  const j = branchOf(k);
  return j < 0 ? 1 : Math.min(I.maxTax, 1 + h.industry.dead[j] * I.rebirth);
}
function legal(h: Horde, b: Building, k: Product) {
  const r = h.industry;
  if (discipline(k)) {
    const d = DISCIPLINES[k];
    return d.lab === b.def.key && standing(d.need) && !r.tech.includes(k) && !r.jobs.some((o) => o.product === k);
  }
  if (helper(k))
    return (
      (HELPERS[k].home === b.def.key || (k === 'H03' && b.def.key === 'hive')) &&
      !r.helpers.some((a) => a.job === k) &&
      !r.jobs.some((o) => o.product === k)
    );
  if (!factoryKey(k) || b.def.key !== k || !b.host) return false;
  const j = branchOf(k);
  if (j >= 0 && !r.tech.includes(BRANCHES[j].rite)) return false;
  return j < 0 || (!r.live[j] && r.until[j] <= G.time && !r.jobs.some((o) => o.product === k));
}
export function workCheck(id: BuildingId, k: Product): string {
  const h = horde();
  const b = BLD[id];
  if (!h?.full || G.finalSpawned || !b?.alive || b.f !== H || !b.done || worksAt(id) || !legal(h, b, k))
    return why('badMutation');
  return canPay(H, orderPrice(k), rebirthCost(h, k)) ? '' : why('noRes');
}
export function workApply(site: BuildingId, k: Product): void {
  const h = horde();
  if (!h) return;
  const r = h.industry;
  pay(H, orderPrice(k), rebirthCost(h, k));
  const seconds = discipline(k) ? DISCIPLINES[k].time : helper(k) ? HELPERS[k].time : FACTORIES[k].seconds;
  r.jobs.push({ site, product: k, start: G.time, end: G.time + seconds, serial: ++r.serial, retry: 0 });
  const b = BLD[site];
  EV.emit(E.jobStart, b.x, 0, b.z, r.serial, site);
}
// Stay on the apron of the actual door, never search across a cliff for a free tile.
export function doorCell(b: Building): number {
  const x = G.campX - b.x;
  const z = G.campZ - b.z;
  const side = Math.abs(x) > Math.abs(z);
  const dx = side ? Math.sign(x) : 0;
  const dz = side ? 0 : Math.sign(z);
  const d = (side ? b.def.w : (b.def.depth ?? b.def.w)) / 2 + 0.5;
  return cellIdx(b.x + dx * d, b.z + dz * d);
}
function born(b: Building, k: Product, h: Horde): boolean {
  const c = doorCell(b);
  if (c < 0 || gBlock[c] !== CELL.free || !Number.isFinite(fDist[c]) || zGather(cellX(c), cellZ(c), 0.55)) return false;
  const type = helper(k) ? HELPERS[k].type : (hostType(b.host ?? 0)?.height ?? 0) >= 3 ? ZTYPE.fat : ZTYPE.walker;
  const i = zSpawn(type, cellX(c), cellZ(c), true, Math.max(1, G.wave));
  if (i < 0) return false;
  const r = h.industry;
  EV.emit(E.unitExit, Z.x[i], Z.id[i], Z.z[i], worksAt(b.id)?.serial ?? 0, b.id);
  if (helper(k)) {
    Z.duty[i] = r.helpers.push({ id: zId(i), job: k, home: b.id, goal: c, loaded: false, path: [], index: 0 });
    return true;
  }
  if (!b.host) throw Error('No legion rig');
  enlist(i, b.host);
  const j = branchOf(k);
  if (j >= 0) r.live[j] = zId(i);
  const side = h.picks[0] ?? h.last;
  const sq = h.sq.push({ side: Math.max(side, 0), nest: b.id, rally: c, hold: !G.finalSpawned, t: G.time });
  Z.sq[i] = sq;
  return true;
}
function maintain(h: Horde) {
  const r = h.industry;
  for (let j = 0; j < r.live.length; j++) {
    if (!r.live[j]) continue;
    const i = zRowOf(r.live[j], -1);
    if (i >= 0 && Z.state[i] !== ZSTATE.dying) continue;
    r.live[j] = 0;
    r.dead[j]++;
    r.until[j] = G.time + I.cooldown;
  }
  maintainHelpers(h);
}
function maintainHelpers(h: Horde) {
  const r = h.industry;
  for (let j = r.helpers.length - 1; j >= 0; j--) {
    const i = zRowOf(r.helpers[j].id, -1);
    if (i < 0 || Z.state[i] === ZSTATE.dying) {
      r.helpers.splice(j, 1);
      for (let u = j; u < r.helpers.length; u++) {
        const row = zRowOf(r.helpers[u].id, -1);
        if (row >= 0) Z.duty[row] = u + 1;
      }
    }
  }
}
export function industryStep(dt: number): void {
  const h = horde();
  if (!h?.full) return;
  maintain(h);
  const r = h.industry;
  for (let i = 0; i < r.jobs.length; ) {
    const o = r.jobs[i];
    const b = BLD[o.site];
    if (!b?.alive || (G.finalSpawned && o.retry > 0 && !Number.isFinite(fDist[doorCell(b)]))) {
      r.jobs.splice(i, 1);
      continue;
    }
    if (o.end > G.time + dt / 2 || o.retry > G.time) {
      i++;
      continue;
    }
    if (discipline(o.product)) r.tech.push(o.product);
    else if (!born(b, o.product, h)) {
      o.retry = G.time + I.retry;
      i++;
      continue;
    }
    r.jobs.splice(i, 1);
  }
}
