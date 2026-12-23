// Deputy brain (design/faction-ai.md 6.1): L1 maintenance plus the optional blueprint and development actions.

import { BLD, type Building, footprint } from '../buildings/buildings.ts';
import { investedCost, needsRepair, repairCost } from '../buildings/repair.ts';
import { buildCheck } from '../buildings/tech.ts';
import { CITY, DEPUTY, DEPUTY_IN, MAINTENANCE } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { reasonKey } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import type { Brain, BrainAction } from './brain.ts';
import { playerDeputy } from './control-state.ts';
import { city, cityAction, planAction, recruitAction, senseCity, settleHouse } from './deputy-city.ts';
import { beginSites, fixedSite } from './deputy-sites.ts';
import { issue } from './issue.ts';
import { rushMachines } from './mech-plan.ts';
import { OWN, ownAffords, senseOwn } from './own-view.ts';
import { touchedCells, touchedId } from './touch.ts';
import { addCandidate, type Candidates, createCandidates, setInput } from './utility.ts';

const P = FACTION.player;
const { need: NEED, value: VALUE, cheap: CHEAP } = DEPUTY_IN;

/** 1 when `gold + wood` is nothing next to the money above the reserve, 0 when it takes all of it. */
const cheapness = (gold: number, wood: number): number => {
  const have = OWN.gold + OWN.wood;
  return have > 0 ? 1 - (gold + wood) / have : 1;
};

const worth = (gold: number, wood: number): number => (gold + wood) / DEPUTY.valueFull;

const price = { gold: 0, wood: 0 };
const invested = { gold: 0, wood: 0 };
const NO_WEIGHTS = [] as const;

/** Rows kept free for the actions after maintenance (house, plan, city, and recruiting at L4). */
const spare = (): number => (playerDeputy().army ? 4 : 3);
const crowded = (c: Candidates): boolean => playerDeputy().level > 1 && c.n >= c.cap - spare();
const repair: BrainAction = {
  base: () => (playerDeputy().level === 1 ? MAINTENANCE.repair.base : CITY.priority.repair),
  cons: () => (city.prepare || city.wave ? NO_WEIGHTS : MAINTENANCE.repair.cons),
  gather(c, act) {
    const below = city.prepare || city.wave ? 1 : DEPUTY.repairBelow;
    for (let i = 0; i < BLD.length; i++) {
      const b = BLD[i] as Building;
      if (!b.ai || b.hp >= b.mhp * below || !needsRepair(b) || touchedId(P, b.id)) continue;
      const cost = repairCost(b, price);
      if (!cost || !ownAffords(cost.gold, cost.wood)) continue;
      if (crowded(c)) return;
      const row = addCandidate(c, act, b.id);
      if (row < 0) return;
      const inv = investedCost(b, invested);
      setInput(c, row, NEED, 1 - b.hp / b.mhp / DEPUTY.repairBelow);
      setInput(c, row, VALUE, worth(inv.gold, inv.wood));
      setInput(c, row, CHEAP, cheapness(cost.gold, cost.wood));
    }
  },
  run(id) {
    // An earlier action this think may have spent the money: price again against the refreshed funds.
    const cost = repairCost(BLD[id] as Building, price);
    if (!cost || !ownAffords(cost.gold, cost.wood)) return false;
    return issue({ t: 'repair', ids: [id as BuildingId], f: P }) === '';
  },
};

/** Reasons a rebuild may still work later: the ruin is kept and tried again. */
const WAIT = new Set(['zombieNear', 'noRes', 'needBld', 'outTerr']);

function dropRuin(id: number): void {
  const ruins = playerDeputy().ruins;
  const k = ruins.findIndex((r) => r.id === id);
  if (k >= 0) ruins.splice(k, 1);
}

const rebuild: BrainAction = {
  base: () => (playerDeputy().level === 1 ? MAINTENANCE.rebuild.base : CITY.priority.rebuild),
  cons: () => MAINTENANCE.rebuild.cons,
  gather(c, act) {
    if (city.wave || city.saving || city.recover) return;
    for (const r of playerDeputy().ruins) {
      const def = BLD[r.id].def;
      if (G.time - r.t < DEPUTY.rebuildDelay || !ownAffords(def.gold, def.wood)) continue;
      if (city.prepare && !def.wall && !def.range) continue;
      if (crowded(c)) return;
      const row = addCandidate(c, act, r.id);
      if (row < 0) return;
      setInput(c, row, VALUE, worth(def.gold, def.wood));
      setInput(c, row, CHEAP, cheapness(def.gold, def.wood));
    }
  },
  run(id) {
    const b = BLD[id] as Building;
    if (!ownAffords(b.def.gold, b.def.wood)) return false; // keep the ruin for a later think
    if (playerDeputy().level > 1 && !fixedSite(b.def, b.x, b.z)) return false;
    const why = issue({ t: 'build', key: b.def.key, x: b.x, z: b.z, f: P });
    if (!why || !WAIT.has(reasonKey(why))) dropRuin(id);
    return !why;
  },
};

const FP = footprint(BDEF.house, 0, 0);
/** Directions tried around an anchor: sides first, then corners. */
const DIRS = [1, 0, 0, 1, -1, 0, 0, -1, 1, 1, -1, 1, -1, -1, 1, -1] as const;

let tries = 0;

/** Rings of spots around (ax, az): true with the first legal one in FP; stops once DEPUTY.houseTries are used. */
function ringSpot(ax: number, az: number): boolean {
  for (let d = DEPUTY.houseStep; d <= DEPUTY.houseReach; d += DEPUTY.houseStep)
    for (let k = 0; k < DIRS.length; k += 2) {
      if (tries++ >= DEPUTY.houseTries) return false;
      footprint(BDEF.house, ax + d * DIRS[k], az + d * DIRS[k + 1], FP);
      if (!buildCheck(P, BDEF.house, FP)) return true;
    }
  return false;
}

/** A legal house spot (into FP) next to the newest houses, else around home, within DEPUTY.houseTries checks. */
function houseSpot(): boolean {
  tries = 0;
  for (let i = BLD.length - 1; i >= 0 && tries < DEPUTY.houseTries; i--) {
    const b = BLD[i] as Building;
    if (b.alive && b.def.key === 'house' && ringSpot(b.x, b.z)) return true;
  }
  return tries < DEPUTY.houseTries && ringSpot(OWN.homeX, OWN.homeZ);
}

const house: BrainAction = {
  base: () => (playerDeputy().level === 1 ? MAINTENANCE.house.base : CITY.priority.pop),
  cons: () => MAINTENANCE.house.cons,
  gather(c, act) {
    if (city.wave || city.saving || city.prepare || city.recover) return;
    const def = BDEF.house;
    if (OWN.popFree >= DEPUTY.popSlack || !OWN.trains || OWN.houseSites > 0 || !ownAffords(def.gold, def.wood)) return;
    const row = addCandidate(c, act, 0);
    if (row < 0) return;
    setInput(c, row, NEED, 1 - Math.max(0, OWN.popFree) / DEPUTY.popSlack);
    setInput(c, row, CHEAP, cheapness(def.gold, def.wood));
  },
  run() {
    if (playerDeputy().level > 1) return settleHouse();
    return (
      ownAffords(BDEF.house.gold, BDEF.house.wood) &&
      houseSpot() &&
      issue({ t: 'build', key: 'house', x: FP.cx, z: FP.cz, f: P }) === ''
    );
  },
};

/** Forgets ruins it can no longer rebuild: too old. */
function pruneRuins(): void {
  const ruins = playerDeputy().ruins;
  for (let k = ruins.length - 1; k >= 0; k--) {
    const r = ruins[k];
    if (G.time - r.t > DEPUTY.ruinTtl) ruins.splice(k, 1);
  }
}

/** The player built or demolished on a ruin's spot: the deputy drops that ruin (player priority). */
function yieldRuins(): void {
  const ruins = playerDeputy().ruins;
  for (let k = ruins.length - 1; k >= 0; k--) if (touchedCells(P, BLD[ruins[k].id].cells)) ruins.splice(k, 1);
}

/** Money above the reserves, within the city's share at L4. */
function senseMoney(): void {
  const d = playerDeputy();
  const keep = DEPUTY.keeps[d.keep];
  senseOwn(d.level >= 3 ? Math.max(keep.gold, d.reserve) : keep.gold, keep.wood);
  if (d.army) {
    OWN.gold = Math.min(OWN.gold, d.army.city.gold);
    OWN.wood = Math.min(OWN.wood, d.army.city.wood);
  }
}

const CANDS: Candidates = createCandidates(64, 3);

export const DEPUTY_BRAIN: Brain = {
  period: DEPUTY.think,
  acts: DEPUTY.acts,
  once: true,
  after: senseMoney,
  sense() {
    const d = playerDeputy();
    if (!d.on || !G.founded || G.over) return false;
    pruneRuins();
    senseMoney();
    senseCity();
    rushMachines();
    if (d.level > 1 && (d.army || !city.wave || city.recover || city.attacked || G.scn.mercenaries)) beginSites();
    return true;
  },
  yieldStep: yieldRuins,
  actions: [repair, rebuild, house, planAction, cityAction, recruitAction],
  memory: () => G.factions[P].mem,
  jitter: 0,
  draw: () => SR.ai(),
  cands: CANDS,
};

/** Remember buildings under the deputy's control that fell to damage. */
export function deputyFell(b: Building): void {
  const d = playerDeputy();
  // The campaign replaces production by current demand, without also rebuilding on the old spot.
  if (
    (d.army && (b.def.key === 'barracks' || b.def.key === 'warehouse' || b.def.key === 'house')) ||
    (d.level >= 3 && b.def.key === 'saw')
  )
    return;
  if (b.ai && d.on && b.def.key !== 'cc') d.ruins.push({ id: b.id, t: G.time });
}
