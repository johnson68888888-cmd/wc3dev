// The deputy's construction verbs: count its buildings, build, upgrade and research. ai/city-plan.ts sequences them.

import { BLD, type Building } from '../buildings/buildings.ts';
import { techCost } from '../buildings/research.ts';
import { researching, studyPick } from '../buildings/research-state.ts';
import { reqMissing } from '../buildings/tech.ts';
import { wallRun } from '../buildings/upgrade.ts';
import { CITY, CITY_ECON, DEPUTY_STYLE, type DeputyStyle } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BDEF, BUILD_ORDER, type BuildingKey } from '../data/buildings.ts';
import { MAX_MAP_EDGE } from '../data/map.ts';
import { TECH_DEF, TECH_KEYS, TECH_MAX, type TechKey } from '../data/research.ts';
import { STORAGE } from '../data/storage.ts';
import { BUILD_PLANS, DOCTRINE_PLAN, DOCTRINES, isProject, PROJECTS } from '../data/studies.ts';
import { UPG, WALL_UP } from '../data/upgrades.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { fullness } from '../sim/storage.ts';
import { SOL } from '../units/units.ts';
import { playerDeputy } from './control-state.ts';
import { available } from './deputy-recruit.ts';
import { bestSite, defendedGate } from './deputy-sites.ts';
import { hordeFull } from './horde-state.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords } from './own-view.ts';

/** Our finished-or-rising buildings by kind (the command centre and dry wells aside), counted once per think. */
export const counts = Object.fromEntries(BUILD_ORDER.map((k) => [k, 0])) as Record<BuildingKey, number>;
export const style = (): (typeof DEPUTY_STYLE)[DeputyStyle] => DEPUTY_STYLE[playerDeputy().style];

export const city = {
  wave: false,
  prepare: false,
  saving: false,
  recover: false,
  training: false,
  mills: 0,
  buildingMill: false,
  attacked: false,
  established: false,
};

function countMill(b: Building): void {
  if (!b.done) city.buildingMill = true;
  else if (b.woodRate >= CITY.sawYield) city.mills++;
}

function countBuilding(b: Building, full: boolean): void {
  if (b.f !== HUMAN) return;
  if (b.def.wall || b.def.key === 'barracks') city.established = true;
  if (G.time - b.hitT < CITY.alarm) city.attacked = true;
  if (!b.alive || b.def.key === 'cc' || b.dry) return;
  if (b.def.key === 'saw') countMill(b);
  if (full && b.def.key === 'barracks') {
    if (!b.ai) return;
    if (b.queue.length) city.training = true;
  }
  counts[b.def.key]++;
}

export function countBuildings(full: boolean): void {
  city.training = false;
  city.mills = 0;
  city.buildingMill = false;
  city.attacked = false;
  city.established = false;
  for (let i = 0; i < BUILD_ORDER.length; i++) counts[BUILD_ORDER[i]] = 0;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    countBuilding(b, full);
  }
  deferred.key = null;
  deferred.reason = '';
  if (counts.wall) quoted.fill(0);
}

/** The city's share holds more than it needs for its own buildings. */
export function surplus(): boolean {
  const cityFunds = playerDeputy().army?.city;
  return !!cityFunds && cityFunds.gold >= ARMY.surplus.gold && cityFunds.wood >= ARMY.surplus.wood;
}

/** Wood binds: too little comes in, or gold piles up over an empty woodpile (a sawmill going up will soon help). */
export function woodStarved(): boolean {
  const w = wallet(HUMAN);
  if (w.wood >= CITY_ECON.timberCeiling) return false;
  if (BLD.some((b) => b.alive && b.f === HUMAN && b.def.key === 'saw' && !b.done)) return false;
  return G.income[HUMAN].wood < ARMY.wood || (w.gold >= ARMY.surplus.gold && w.wood < ARMY.surplus.wood);
}

/** Scratch for the current plan traversal only. Retries advance with the saved site cursor. */
export const deferred = { key: null as BuildingKey | null, reason: '' as '' | 'money' | 'tech' | 'site' };

function skip(key: BuildingKey, reason: typeof deferred.reason, priority: boolean): false {
  if (priority) {
    deferred.key = key;
    deferred.reason = reason;
    if (reason === 'money') {
      OWN.gold = Math.max(0, OWN.gold - BDEF[key].gold);
      OWN.wood = Math.max(0, OWN.wood - BDEF[key].wood);
    }
  }
  return false;
}
function closeGate(): boolean {
  if (!counts.barracks || !ownAffords(BDEF.gate.gold, BDEF.gate.wood)) return false;
  const gate = defendedGate();
  return !!gate && !issue({ t: 'build', key: 'gate', ...gate, f: HUMAN });
}
const skipWall = (key: BuildingKey) => key === 'wall' && hordeFull() && playerDeputy().level >= 3;
const maySweep = (key: BuildingKey, priority: boolean) => priority || (key === 'ballista' && surplus() && G.wave > 0);
export function build(key: BuildingKey, n: number = CITY.sector, priority = false, minTrees = 0): boolean {
  if (skipWall(key)) return false;
  if (key === 'gate') return closeGate();
  const def = BDEF[key];
  if (deferred.key === key || (key === 'saw' && city.buildingMill)) return false;
  if (reqMissing(HUMAN, def)) return skip(key, 'tech', priority);
  if (!ownAffords(def.gold, def.wood)) return skip(key, 'money', priority);
  const d = playerDeputy();

  let fp = bestSite(key, key === 'wall' ? CITY.slice : n, d.cursor, false, minTrees);
  // Rotate the secondary sweep. Leave at least one sector for later steps after a priority miss.
  const sweep = G.map.relief === 'flat' ? CITY.sector * 2 : CITY.slice - n - CITY.sector;
  if (!fp && d.army && maySweep(key, priority)) fp = bestSite(key, priority ? sweep : CITY.slice, d.cursor, true);
  if (!fp) return skip(key, 'site', priority);
  return !issue({ t: 'build', key, x: fp.cx, z: fp.cz, f: HUMAN });
}

const quoted = new Uint8Array(MAX_MAP_EDGE ** 2);
const segments: Building[] = [];
const wooden = (b: Building): boolean => b.done && b.def.key === 'wall';

function affordableRun(b: Building): boolean {
  if (quoted[b.cells[0]]) return false;
  const run = wallRun(b, wooden, undefined, segments);
  for (let i = 0; i < run.length; i++) quoted[run[i].cells[0]] = 1;
  return ownAffords(WALL_UP.gold * run.length, WALL_UP.wood * run.length) && run.every(available);
}

function keepReady(b: Building): boolean {
  const cost = UPG.cc?.[0];
  return b.lv === 1 && !!cost && ownAffords(cost.gold + BDEF.house.gold, cost.wood + BDEF.house.wood);
}
function candidate(b: Building, key: BuildingKey, belowYield: boolean): boolean {
  if (key === 'cc' && !keepReady(b)) return false;
  return b.def.key === key && available(b) && !b.dry && (!belowYield || b.woodRate < CITY.sawYield);
}
export function upgrade(key: BuildingKey, belowYield = false): boolean {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!candidate(b, key, belowYield)) continue;
    if (!canUpgrade(b)) continue;
    if (!issue({ t: 'upgrade', id: b.id, f: HUMAN })) return true;
  }
  return false;
}

function canUpgrade(b: Building): boolean {
  const key = b.def.key;
  if (key === 'wall') return affordableRun(b);
  const cost = UPG[key]?.[b.lv - 1];
  if (!cost || researchingProject(b)) return false;
  const [gold, wood] = isProject(key) ? PROJECTS[key][b.lv - 1] : [cost.gold, cost.wood];
  return ownAffords(gold, wood);
}
function researchingProject(b: Building): boolean {
  return isProject(b.def.key) && researching(b.def.key);
}
function doctrine(): boolean {
  const plan = DOCTRINE_PLAN[playerDeputy().style];
  for (let i = 0; i < plan.length; i++) {
    const key = plan[i];
    const d = DOCTRINES[key];
    if (G.doctrines[key] || researching(key) || !ownAffords(d.gold, d.wood)) continue;
    for (let k = 0; k < BLD.length; k++) {
      const b = BLD[k];
      if (
        b.def.key === d.building &&
        available(b) &&
        (!d.keep || b.lv >= 2) &&
        !issue({ t: 'research', id: b.id, key, f: HUMAN })
      )
        return true;
    }
  }
  return false;
}
export function research(): boolean {
  if (G.tech.weapon && !playerDeputy().army && !SOL.some((s) => s.alive && s.f === HUMAN && !s.def.hero)) return false;
  if (!G.tech.weapon || !G.tech.armor || !G.tech.fort) return basicResearch();
  if (playerDeputy().army && G.wave >= CITY.improve && ARMY.tech.some((key) => G.tech[key] < TECH_DEF[key].cost.length))
    return basicResearch();
  if (doctrine()) return true;
  for (const key of BUILD_PLANS[playerDeputy().style]) {
    if (key === 'saw' && !woodStarved()) continue;
    if (upgrade(key)) return true;
  }
  return basicResearch() || refine();
}
function basicResearch(): boolean {
  const keys = playerDeputy().army ? ARMY.tech : TECH_KEYS;
  for (const key of keys) if (G.tech[key] < TECH_MAX && study(key)) return true;
  return false;
}
function study(key: TechKey): boolean {
  const cost = techCost(key);
  if (researching(key) || !ownAffords(cost.gold, cost.wood)) return false;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.def.key !== TECH_DEF[key].building || !available(b)) continue;
    if (!issue({ t: 'research', id: b.id, key, pick: studyPick(key, playerDeputy().style), f: HUMAN })) return true;
  }
  return false;
}
/** Soldiers, guns and depots come first: what still fills the store goes into refinement, the lowest track first. */
function refine(): boolean {
  if (fullness(HUMAN, 'gold') < STORAGE.low) return false;
  const keys = [...ARMY.tech].sort((a, b) => G.tech[a] - G.tech[b]);
  return keys.some(study);
}
