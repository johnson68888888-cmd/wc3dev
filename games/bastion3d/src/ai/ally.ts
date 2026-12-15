// Allied settlement: independent production and response to visible threats at either base.

import { BLD, type Building, footprint } from '../buildings/buildings.ts';
import { needsRepair } from '../buildings/repair.ts';
import { buildCheck } from '../buildings/tech.ts';
import { ALLY_PLAN as P } from '../data/ally.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { UDEF } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { canHit, HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import type { BuildingId, SoldierId } from '../sim/ids.ts';
import { popUsed, SOL, type Soldier } from '../units/units.ts';
import { blockedAt, CAMP } from '../world/grid.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { Brain, BrainAction } from './brain.ts';
import { issue } from './issue.ts';
import { addCandidate, createCandidates } from './utility.ts';

const F = SUPPORT_F;
const memory = () => G.factions[F].mem;
let home: Building | undefined;
let lab: Building | undefined;
let next: BuildingKey | undefined;
let pressure = -1;

function threat(x: number, z: number, radius: number): number {
  const n = zGather(x, z, radius);
  const hits = zHits();
  let target = -1;
  let best = radius ** 2;
  for (let i = 0; i < n; i++) {
    const k = hits[i];
    if (Z.state[k] !== ZSTATE.active || !canHit(F, Z.f[k]) || !zInSight(k)) continue;
    const d = (Z.x[k] - x) ** 2 + (Z.z[k] - z) ** 2;
    if (d < best) {
      target = k;
      best = d;
    }
  }
  return target;
}
function prioritySite(houses: number, towers: number): BuildingKey | undefined {
  if (!lab) return 'barracks';
  if (!towers) return 'tower';
  if (houses < P.houses) return 'house';
  return towers < P.towers ? 'tower' : undefined;
}
function sense(): boolean {
  if (!G.rules.allies || !G.founded || G.over || G.out[F]) return false;
  home = lab = undefined;
  let houses = 0;
  let towers = 0;
  for (const b of BLD) {
    if (!b.alive || b.f !== F) continue;
    switch (b.def.key) {
      case 'cc':
        home = b;
        break;
      case 'house':
        houses++;
        break;
      case 'barracks':
        lab = b;
        break;
      case 'tower':
        towers++;
        break;
    }
  }
  if (!home) return false;
  next = prioritySite(houses, towers);
  pressure = G.out[HUMAN] ? -1 : threat(CAMP.x, CAMP.z, P.threat);
  return true;
}

const plot = { ix0: 0, iz0: 0, cells: [] as number[], cx: 0, cz: 0 };
function develop(): boolean {
  if (!home || !next) return false;
  const def = BDEF[next];
  const radius = P.rings[memory().thinks % P.rings.length];
  for (let i = 0; i < P.sites; i++) {
    const angle = (i * Math.PI * 2) / P.directions;
    footprint(def, home.x + radius * Math.cos(angle), home.z + radius * Math.sin(angle), plot);
    if ((plot.cx - CAMP.x) ** 2 + (plot.cz - CAMP.z) ** 2 < BDEF.cc.terr ** 2 || buildCheck(F, def, plot)) continue;
    return !issue({ t: 'build', key: next, x: plot.cx, z: plot.cz, f: F });
  }
  return false;
}
const repairIds: BuildingId[] = [];
function maintain(): boolean {
  let worst: Building | undefined;
  let tower: Building | undefined;
  for (const b of BLD) {
    if (b.f !== F || !b.alive || !b.done) continue;
    if (needsRepair(b) && (!worst || b.hp / b.mhp < worst.hp / worst.mhp)) worst = b;
    if (b.def.key === 'tower' && (!tower || b.lv < tower.lv)) tower = b;
  }
  if (worst) {
    repairIds[0] = worst.id;
    return !issue({ t: 'repair', ids: repairIds, f: F });
  }
  return !!tower && !!lab?.done && !issue({ t: 'upgrade', id: tower.id, f: F });
}
function reserveUpgrade(): boolean {
  const cost = UPG.tower?.[0];
  if (!cost || wallet(F).wood < cost.wood || wallet(F).gold >= cost.gold + UDEF.ranger.gold) return false;
  return BLD.some(needsTower);
}
function needsTower(b: Building): boolean {
  return b.f === F && b.alive && b.def.key === 'tower' && b.lv === 1;
}
function train(): boolean {
  if (!lab?.done || lab.queue.length) return false;
  const used = popUsed(F);
  if (used >= P.troops || (used > P.guard && reserveUpgrade())) return false;
  return !issue({ t: 'train', id: lab.id, unit: 'ranger', f: F });
}
const ids: SoldierId[] = [];
function dispatch(s: Soldier, x: number, z: number): boolean {
  if (blockedAt(x, z) || s.tid !== -1 || (s.x - x) ** 2 + (s.z - z) ** 2 <= P.post ** 2) return false;
  if (s.order.kind === 'attack' && s.order.x === x && s.order.z === z) return false;
  ids[0] = s.id;
  return !issue({ t: 'order', ids, kind: 'attack', x, z, f: F });
}
function defend(): boolean {
  if (!home) return false;
  const local = threat(home.x, home.z, BDEF.cc.sight);
  let n = 0;
  let changed = false;
  for (const s of SOL) {
    if (!s.alive || s.f !== F) continue;
    const support = n++ >= P.guard && pressure >= 0;
    const k = support ? pressure : local;
    const x = k >= 0 ? Z.x[k] : home.x;
    const z = k >= 0 ? Z.z[k] : home.z + P.post;
    if (dispatch(s, x, z)) changed = true;
  }
  return changed;
}
const empty = [] as const;
function action(priority: number, run: () => boolean): BrainAction {
  return {
    base: () => priority,
    cons: () => empty,
    gather(c, i) {
      addCandidate(c, i, 0);
    },
    run,
  };
}
const actions = [
  action(P.priorities.build, develop),
  action(P.priorities.maintain, maintain),
  action(P.priorities.train, train),
  action(P.priorities.defend, defend),
];
export const ALLY_BRAIN: Brain = {
  period: P.interval,
  acts: actions.length,
  sense,
  yieldStep() {},
  memory,
  actions,
  jitter: 0,
  draw: () => 0,
  cands: createCandidates(actions.length, 1),
};
