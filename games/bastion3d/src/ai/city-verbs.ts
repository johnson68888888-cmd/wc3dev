// The deputy's construction verbs: count its buildings, build, upgrade and research. ai/city-plan.ts sequences them.
import { BLD, type Building } from '../buildings/buildings.ts';
import { techCost } from '../buildings/research.ts';
import { researching, studyPick } from '../buildings/research-state.ts';
import { reqMissing } from '../buildings/tech.ts';
import { wallRun } from '../buildings/upgrade.ts';
import { CITY, DEPUTY_STYLE, type DeputyStyle } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BDEF, BUILD_ORDER, type BuildingKey } from '../data/buildings.ts';
import { MAP_SIZES } from '../data/map.ts';
import { TECH_DEF, TECH_KEYS } from '../data/research.ts';
import { UPG, WALL_UP } from '../data/upgrades.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { playerDeputy } from './control-state.ts';
import { available } from './deputy-recruit.ts';
import { bestSite } from './deputy-sites.ts';
import { issue } from './issue.ts';
import { ownAffords } from './own-view.ts';

/** Our finished-or-rising buildings by kind (the command centre and dry wells aside), counted once per think. */
export const counts = Object.fromEntries(BUILD_ORDER.map((k) => [k, 0])) as Record<BuildingKey, number>;
export const style = (): (typeof DEPUTY_STYLE)[DeputyStyle] => DEPUTY_STYLE[playerDeputy().style];

export const city = { wave: false, prepare: false, saving: false, recover: false, training: false };

export function countBuildings(full: boolean): void {
  city.training = false;
  for (let i = 0; i < BUILD_ORDER.length; i++) counts[BUILD_ORDER[i]] = 0;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || b.f !== HUMAN || b.def.key === 'cc' || b.dry) continue;
    if (full && b.def.key === 'barracks') {
      if (!b.ai) continue;
      if (b.queue.length) city.training = true;
    }
    counts[b.def.key]++;
  }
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
  if (BLD.some((b) => b.alive && b.f === HUMAN && b.def.key === 'saw' && !b.done)) return false;
  return G.income[HUMAN].wood < ARMY.wood || (w.gold >= ARMY.surplus.gold && w.wood < ARMY.surplus.wood);
}

export function build(key: BuildingKey, n: number = CITY.sector): boolean {
  const def = BDEF[key];
  if (!ownAffords(def.gold, def.wood) || reqMissing(HUMAN, def)) return false;
  const d = playerDeputy();
  let fp = bestSite(key, n, d.cursor);
  // A narrow plateau can miss every standard ring. Spend only the remaining site budget.
  if (!fp && d.army && G.wave > 0 && ((key === 'barracks' && !counts.barracks) || (key === 'ballista' && surplus())))
    fp = bestSite(key, CITY.slice, d.cursor, true);
  return !!fp && !issue({ t: 'build', key, x: fp.cx, z: fp.cz, f: HUMAN });
}

const quoted = new Uint8Array(MAP_SIZES.giant ** 2);
const segments: Building[] = [];
const wooden = (b: Building): boolean => b.done && b.def.key === 'wall';

function affordableRun(b: Building): boolean {
  if (quoted[b.cells[0]]) return false;
  const run = wallRun(b, wooden, undefined, segments);
  for (let i = 0; i < run.length; i++) quoted[run[i].cells[0]] = 1;
  return ownAffords(WALL_UP.gold * run.length, WALL_UP.wood * run.length) && run.every(available);
}

export function upgrade(key: BuildingKey): boolean {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.def.key !== key || !available(b) || b.dry) continue;
    const cost = key === 'wall' ? WALL_UP : UPG[key]?.[b.lv - 1];
    if (!cost || !ownAffords(cost.gold, cost.wood)) continue;
    if (key === 'wall' && !affordableRun(b)) continue;
    if (!issue({ t: 'upgrade', id: b.id, f: HUMAN })) return true;
  }
  return false;
}

export function research(): boolean {
  const keys = playerDeputy().army ? ARMY.tech : TECH_KEYS;
  for (const key of keys) {
    const cost = techCost(key);
    if (!cost || researching(key) || !ownAffords(cost.gold, cost.wood)) continue;
    for (let i = 0; i < BLD.length; i++) {
      const b = BLD[i];
      if (b.def.key !== TECH_DEF[key].building || !available(b)) continue;
      if (!issue({ t: 'research', id: b.id, key, pick: studyPick(key, playerDeputy().style), f: HUMAN })) return true;
    }
  }
  return false;
}
