// L2 construction orders and L3 development. A refusal falls through to the next legal candidate.
import { BLD, type Building } from '../buildings/buildings.ts';
import { techCost } from '../buildings/research.ts';
import { researching, studyPick } from '../buildings/research-state.ts';
import { reqMissing } from '../buildings/tech.ts';
import { wallRun } from '../buildings/upgrade.ts';
import { CITY, DEPUTY, DEPUTY_STYLE } from '../data/ai.ts';
import { ARMY, PHASE } from '../data/army.ts';
import { BDEF, BUILD_ORDER, type BuildingKey } from '../data/buildings.ts';
import { MAP_SIZES } from '../data/map.ts';
import { TECH_DEF, TECH_KEYS } from '../data/research.ts';
import { UDEF } from '../data/units.ts';
import { UPG, WALL_UP } from '../data/upgrades.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { dropPlan } from './blueprint.ts';
import type { BrainAction } from './brain.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { available, grown, recruit, woodGlut } from './deputy-recruit.ts';
import { bestSite, fixedSite } from './deputy-sites.ts';
import { underArmed } from './forecast.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords } from './own-view.ts';
import { addCandidate } from './utility.ts';

const counts = Object.fromEntries(BUILD_ORDER.map((k) => [k, 0])) as Record<BuildingKey, number>;
const style = () => DEPUTY_STYLE[playerDeputy().style];

export const city = { wave: false, prepare: false, saving: false, recover: false, training: false };

function countBuildings(full: boolean): void {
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
}

function waveMode(): void {
  const d = playerDeputy();
  city.wave = d.level === 3 && (G.dawnAt > 0 || G.finalSpawned);
  city.prepare = d.level === 3 && G.nextWave - G.time <= CITY.prepare;
  if (d.army) {
    city.wave = d.army.phase === PHASE.defend || G.dawnAt > 0 || G.finalSpawned;
    city.prepare = d.army.phase === PHASE.recall;
  }
}
export function senseCity(): void {
  const d = playerDeputy();
  waveMode();
  city.saving = false;
  city.recover = false;
  if (d.level === 1 || (city.wave && !d.army)) return;
  if (d.level === 2 && OWN.trains && OWN.popFree < DEPUTY.popSlack) d.cursor++;
  if (d.level >= 3) {
    countBuildings(!!d.army);
    city.recover = !!d.army && (!counts.saw || !counts.barracks || G.income[HUMAN].wood < ARMY.wood);
    if (counts.wall) quoted.fill(0);
  }
  const p = d.plans[0];
  if (!p || d.reviewing || city.wave) return;
  const def = BDEF[p.key];
  // Accumulate a shortfall without starving construction of missing prerequisites.
  if (d.army && !counts.saw && OWN.wood < def.wood) return;
  city.saving = !ownAffords(def.gold, def.wood) && !reqMissing(HUMAN, def);
}

const EMPTY = [] as const;
const none = () => EMPTY;
export const planAction: BrainAction = {
  base: () => CITY.priority.plan,
  cons: none,
  gather(c, act) {
    const d = playerDeputy();
    if (d.level > 1 && !city.wave && !d.reviewing && (!city.saving || d.army) && d.plans.length)
      addCandidate(c, act, 0);
  },
  run() {
    const d = playerDeputy();
    // L4 rotates the last slot to reach past long blocked prefixes.
    const count = d.army ? Math.min(CITY.sector, d.plans.length) : 1;
    for (let i = 0; i < count; i++) {
      const j = i + 1 === count && count < d.plans.length ? i + ((d.army?.thinks ?? 0) % (d.plans.length - i)) : i;
      const p = d.plans[j];
      const def = BDEF[p.key];
      if (!ownAffords(def.gold, def.wood) || !fixedSite(def, p.x, p.z, true)) continue;
      if (issue({ t: 'build', key: p.key, x: p.x, z: p.z, f: HUMAN })) continue;
      dropPlan(j);
      return true;
    }
    return false;
  },
};

function build(key: BuildingKey, n: number = CITY.sector): boolean {
  const def = BDEF[key];
  if (!ownAffords(def.gold, def.wood) || reqMissing(HUMAN, def)) return false;
  const d = playerDeputy();
  let fp = bestSite(key, n, d.cursor);
  // A narrow plateau can miss every standard ring. Spend only the remaining site budget.
  if (!fp && d.army && G.wave > 0 && ((key === 'barracks' && !counts.barracks) || (key === 'ballista' && surplus())))
    fp = bestSite(key, CITY.slice, d.cursor, true);
  return !!fp && !issue({ t: 'build', key, x: fp.cx, z: fp.cz, f: HUMAN });
}

export function settleHouse(): boolean {
  return build('house', CITY.slice);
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

function upgrade(key: BuildingKey): boolean {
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

function research(): boolean {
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

function wall(): boolean {
  return counts.wall + counts.swall < grown(style().walls, 'walls') && build('wall', CITY.sector * 2);
}

function fortify(): boolean {
  if (counts.tower < grown(style().towers, 'towers') && build('tower', CITY.sector * 2)) return true;
  return upgrade('tower') || wall() || upgrade('wall');
}

/** The altar and the shop are built only for a delegated hero. */
const heroHouse = (key: 'altar' | 'shop'): boolean => heroPilot().on && !counts[key] && build(key);

function opening(): boolean {
  const row = style();
  if (!counts.tower && build('tower')) return true;
  if (!counts.saw && build('saw', CITY.sector * 3)) return true;
  if (upgrade('saw')) return true;
  if (counts.tower < row.openingTowers && build('tower')) return true;
  if (heroHouse('altar')) return true;
  return settle();
}

function settle(): boolean {
  const row = style();
  if (counts.tower < Math.min(row.openingTowers, CITY.firstTowers) && !city.prepare) return false;
  if (!counts.barracks && build('barracks')) return true;
  if (!counts.house && build('house')) return true;
  // Keep the next income for an absent lab, without blocking dusk defenses or a missing altar.
  if (!counts.barracks && !city.prepare) return false;
  return expand();
}

const readyBarracks = (b: Building): boolean => b.def.key === 'barracks' && available(b);

function expand(): boolean {
  const row = style();
  if (counts.dock < CITY.docks && build('dock')) return true;
  if (upgrade('dock')) return true;
  if (counts.saw < CITY.saws && build('saw')) return true;
  if (counts.barracks < row.barracks && build('barracks')) return true;
  if (research()) return true;
  if (!city.prepare && !G.tech.weapon && !researching('weapon') && BLD.some(readyBarracks)) {
    // A wood shortage need not leave the barracks idle. Rangers cost only gold.
    const cost = TECH_DEF.weapon.cost[0];
    const unit = UDEF[row.recruit];
    return OWN.wood < cost.wood && !unit.wood && recruit();
  }
  if (row.barracks > 1 && recruit()) return true;
  if (upgrade('tower') || recruit()) return true;
  return reinforce();
}

function reinforce(): boolean {
  if (counts.house < CITY.houses && build('house')) return true;
  if (counts.ballista < CITY.engines && build('ballista')) return true;
  if (!counts.catapult && build('catapult')) return true;
  if (heroHouse('shop')) return true;
  if (!counts.well && build('well')) return true;
  if (!counts.brazier && build('brazier')) return true;
  if (!counts.lookout && build('lookout')) return true;
  return upgrade('ballista') || fortify();
}

/** Wood binds: too little comes in, or gold piles up over an empty woodpile (a sawmill going up will soon help). */
function woodStarved(): boolean {
  const w = wallet(HUMAN);
  if (BLD.some((b) => b.alive && b.f === HUMAN && b.def.key === 'saw' && !b.done)) return false;
  return G.income[HUMAN].wood < ARMY.wood || (w.gold >= ARMY.surplus.gold && w.wood < ARMY.surplus.wood);
}

// L4 can keep production and existing defenses running even when a wave closes ordinary construction.
function campaign(): boolean {
  // A second training queue must not indefinitely lock both labs out of research.
  if (city.training && counts.barracks >= ARMY.barracks && !city.recover && research()) return true;
  if (!counts.saw && build('saw', CITY.sector * 2)) return true;
  const scarce = woodStarved();
  if (scarce && upgrade('saw')) return true;
  if (!counts.barracks && (counts.altar || G.hero.summoned)) return build('barracks', CITY.sector * 2);
  if (scarce && counts.tower && counts.saw < grown(ARMY.saws, 'saws') && build('saw')) return true;
  return city.wave ? upgrade('tower') || research() : campaignBase();
}

function campaignBase(): boolean {
  // Houses pay for the altar and its first summon through their gold income.
  if (!counts.house && build('house')) return true;
  if (!counts.tower && build('tower')) return true;
  // The next wave would outlast our fire: the opening towers go up before the rest of the houses.
  if (counts.tower < style().openingTowers && underArmed() && build('tower')) return true;
  if (counts.house < CITY.houses && build('house')) return true;
  if (!counts.altar) return heroHouse('altar');
  if (!counts.tower) return false;
  return (!woodGlut() && upgrade('saw')) || campaignDefense();
}

function campaignDefense(): boolean {
  if (counts.tower < CITY.firstTowers && build('tower')) return true;
  // The shop sells the hero's potions and lifts curses; without it both never happen.
  if (heroHouse('shop')) return true;
  if (!G.tech.fort && research()) return true;
  if (upgrade('tower')) return true;
  if (counts.barracks < ARMY.barracks && build('barracks')) return true;
  return campaignGuns();
}
function surplus(): boolean {
  const cityFunds = playerDeputy().army?.city;
  return !!cityFunds && cityFunds.gold >= ARMY.surplus.gold && cityFunds.wood >= ARMY.surplus.wood;
}

function spendSurplus(): boolean {
  return surplus() && (upgrade('ballista') || (counts.ballista < CITY.engines && build('ballista')));
}

function campaignGuns(): boolean {
  if (G.tech.fort < TECH_DEF.fort.cost.length && research()) return true;
  if (counts.tower < style().openingTowers && build('tower')) return true;
  if (counts.house < grown(ARMY.houses, 'houses') && build('house')) return true;
  if (counts.tower < style().towers && build('tower')) return true;
  if (research()) return true;
  if (spendSurplus()) return true;
  if (counts.catapult < ARMY.artillery && build('catapult')) return true;
  if (counts.tower < grown(ARMY.towers, 'towers') && build('tower')) return true;
  return counts.tower >= style().towers && counts.house >= CITY.houses && expand();
}

export const cityAction: BrainAction = {
  base: () => CITY.priority.city,
  cons: none,
  gather(c, act) {
    const d = playerDeputy();
    if (d.level < 3 || (city.wave && !d.army) || city.saving || d.reviewing) return;
    if (!city.wave || city.recover) d.cursor++;
    addCandidate(c, act, 0);
  },
  run: () => (playerDeputy().army ? campaign() : (city.prepare && fortify()) || opening()),
};

/** L4 recruiting, its own action kind so a barracks order never takes the think's construction slot. */
export const recruitAction: BrainAction = {
  base: () => CITY.priority.army,
  cons: none,
  gather(c, act) {
    const d = playerDeputy();
    if (!d.army || city.saving || d.reviewing) return;
    addCandidate(c, act, 0);
  },
  run: recruit,
};
