// Runs the construction plan (data/city-plan.ts): guards and targets by name, the first doable step wins.

import { BLD, type Building } from '../buildings/buildings.ts';
import { researching } from '../buildings/research-state.ts';
import { CITY, HORDE } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { type CapName, CITY_PLAN, type CityPlan, type GuardName, type Step } from '../data/city-plan.ts';
import { choosePlan, townPlans } from '../data/plan-book.ts';
import { TECH_DEF } from '../data/research.ts';
import { UDEF } from '../data/units.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { raiseBattery } from './battery.ts';
import { balanceCity, needsTimber } from './city-economy.ts';
import {
  city,
  counts,
  deferred,
  research,
  style,
  surplus,
  upgrade,
  build as wants,
  woodStarved,
} from './city-verbs.ts';
import { fortifyCity } from './city-walls.ts';
import { commission, saveForPost } from './contracts.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { available, grown, recruit, woodGlut } from './deputy-recruit.ts';
import { investDistrict } from './district.ts';
import { underArmed } from './forecast.ts';
import { raiseMachines } from './mech-plan.ts';
import { OWN } from './own-view.ts';
import { raiseSpires } from './spire-plan.ts';
import { investStock } from './stock-plan.ts';

const readyBarracks = (b: Building): boolean => b.def.key === 'barracks' && available(b);

/** Weapon research waits on wood with an idle barracks at hand. */
const weaponWait = (): boolean => !city.prepare && !G.tech.weapon && !researching('weapon') && BLD.some(readyBarracks);

const GUARDS: Record<GuardName, () => boolean> = {
  nightmare: () => G.diff === HORDE.fullFrom && heroPilot().on,
  expedition: () => G.diff >= HORDE.fullFrom && heroPilot().on,
  training: () => city.training && counts.barracks >= ARMY.barracks && !city.recover,
  scarce: woodStarved,
  heroUp: () => !!counts.altar || G.hero.summoned,
  tower: () => !!counts.tower,
  barracks: () => !!counts.barracks,
  wave: () => city.wave,
  prepare: () => city.prepare,
  underArmed,
  glut: woodGlut,
  fort: () => !!G.tech.fort,
  fortOpen: () => G.tech.fort < TECH_DEF.fort.cost.length,
  surplus,
  housed: () => counts.house >= CITY.houses,
  settled: () => counts.tower >= style().towers && counts.house >= CITY.houses,
  foothold: () => counts.tower >= Math.min(style().openingTowers, CITY.firstTowers),
  twoLabs: () => style().barracks > 1,
  weaponWait,
  goldUnit: () => OWN.wood < TECH_DEF.weapon.cost[0].wood && !UDEF[style().recruit].wood,
};

const CAPS: Record<CapName, () => number> = {
  openingTowers: () => style().openingTowers,
  firstTowers: () => CITY.firstTowers,
  styleTowers: () => style().towers,
  grownStyleTowers: () => grown(style().towers, 'towers'),
  grownTowers: () => grown(ARMY.towers, 'towers'),
  houses: () => CITY.houses,
  grownHouses: () => grown(ARMY.houses, 'houses'),
  styleBarracks: () => style().barracks,
  armyBarracks: () => ARMY.barracks,
  saws: () => CITY.saws,
  grownSaws: () => grown(ARMY.saws, 'saws'),
  docks: () => CITY.docks,
  engines: () => CITY.engines,
  artillery: () => ARMY.artillery,
  grownWalls: () => grown(style().walls, 'walls'),
};

function holds(s: Step): boolean {
  const g = s.if;
  if (!g) return true;
  for (let i = 0; i < g.length; i++) {
    const name = g[i];
    const not = name.charCodeAt(0) === 33;
    if (GUARDS[(not ? name.slice(1) : name) as GuardName]() === not) return false;
  }
  return true;
}

/** Walls count stone and wooden segments together. */
const owned = (s: Step): number => (s.key === 'wall' ? counts.wall + counts.swall : s.key ? counts[s.key] : 0);
const target = (s: Step): number => (typeof s.upTo === 'string' ? CAPS[s.upTo]() : (s.upTo ?? 0));
const short = (s: Step): boolean => owned(s) < target(s);
const sites = (s: Step): number => (s.sites === 'slice' ? CITY.slice : CITY.sector * (s.sites ?? 1));
const heroHouse = (s: Step): boolean => heroPilot().on && wants(s.key ?? 'altar', sites(s), s.prioritySite);

/** One step: undefined to fall through, otherwise the think's result. */
function act(s: Step): boolean | undefined {
  if (!holds(s)) return undefined;
  if (s.key === 'saw' && (s.do === 'upgrade' || counts.saw >= CITY.saws) && !s.if?.includes('scarce') && !needsTimber())
    return undefined;
  let r: boolean;
  switch (s.do) {
    case 'stop':
      return false;
    case 'build':
    case 'hero':
      if (!short(s)) return undefined;
      r = s.do === 'hero' ? heroHouse(s) : wants(s.key ?? 'house', sites(s), s.prioritySite);
      break;
    case 'upgrade':
      r = upgrade(s.key ?? 'tower');
      break;
    case 'research':
      r = research();
      break;
    default:
      r = recruit();
  }
  return r || s.halt ? r : undefined;
}

function walk(steps: readonly Step[]): boolean | undefined {
  for (let i = 0; i < steps.length; i++) {
    const r = act(steps[i]);
    if (r !== undefined) return r;
  }
  return undefined;
}

/** A goal still open: a building short of its target, or a stop holding the city back. */
function open(s: Step): boolean {
  // A pass with no room for both shoulders must never prevent expansion.
  if (s.key === 'gate' || s.key === 'wall') return false;
  if (s.do === 'stop') return holds(s);
  if (s.do !== 'build' && s.do !== 'hero') return false;
  return (s.do === 'build' || heroPilot().on) && holds(s) && short(s);
}

const planOf = (): CityPlan =>
  playerDeputy().army ? choosePlan(townPlans, playerDeputy().style, G.diff) : CITY_PLAN.l3;

/** The first phase with an open goal (the last once all are met). */
export function cityPhase(plan: CityPlan = planOf()): number {
  const phases = plan.phases;
  for (let p = 0; p < phases.length - 1; p++) if (phases[p].steps.some(open)) return p;
  return phases.length - 1;
}

/** The name of the phase the deputy last worked on. */
export const stageName = (): string => planOf().phases[playerDeputy().stage]?.name ?? '';

export function runPlan(): boolean {
  deferred.key = null;
  deferred.reason = '';
  const gold = OWN.gold;
  const wood = OWN.wood;
  try {
    return executePlan();
  } finally {
    OWN.gold = gold;
    OWN.wood = wood;
  }
}

function growTimber(): boolean {
  if (researching('saw')) return false;
  const retry = counts.brazier > 0 && playerDeputy().cursor % CITY.millRetry === 0;
  const trees = (retry ? 1 : CITY.sawYield) * BLD_RULES.treesPerWood;
  if (counts.saw < CITY.saws && wants('saw', CITY.sector * CITY.millSectors, false, trees)) return true;
  if (!counts.brazier && wants('brazier')) return true;
  if (counts.saw > city.mills && upgrade('saw', true)) return true;
  return (
    (G.projects.saw ?? 1) >= 2 &&
    counts.saw >= CITY.saws &&
    counts.saw < ARMY.saws &&
    wants('saw', CITY.sector * CITY.millSectors, false, CITY.sawYield * BLD_RULES.treesPerWood)
  );
}

// Let a new mill claim its trees before choosing the next site. Houses and the altar can rise in parallel.
function startTown(): boolean | undefined {
  if (!city.established && city.attacked && counts.tower < style().openingTowers && wants('tower', CITY.sector * 2))
    return true;
  if (city.wave && !playerDeputy().army) return false;
  if (city.established) return undefined;
  if (!counts.altar && wants('altar', CITY.sector * 2)) return true;
  if (city.mills >= CITY.saws && counts.altar) return undefined;
  if (city.mills < CITY.saws && !city.buildingMill && growTimber()) return true;
  const pending = Math.max(0, CITY.saws - counts.saw);
  const wood = pending * BDEF.saw.wood + (counts.altar ? 0 : BDEF.altar.wood);
  return counts.house < CITY.starterHouses && OWN.wood >= wood + BDEF.house.wood && wants('house');
}

/** The keep consumes only surplus once the completed defence line can hold. */
function readyForKeep(): boolean {
  const towers = style().keepTowers;
  if (!counts.barracks || counts.tower < towers) return false;
  let barracks = false;
  let ready = 0;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !b.done || b.f !== HUMAN) continue;
    if (b.def.key === 'barracks') barracks = true;
    if (b.def.key === 'tower') ready++;
  }
  return barracks && ready >= towers;
}
function develop() {
  const canStudy = !!playerDeputy().army && G.wave >= CITY.improve;
  const missing = canStudy && ARMY.tech.some((k) => G.tech[k] < TECH_DEF[k].cost.length);
  if (missing && research()) return true;
  if (raiseMachines() || raiseSpires() || investStock() || raiseBattery() || balanceCity()) return true;
  return canStudy && !missing && research();
}
function startInfrastructure() {
  const opening = startTown();
  if (opening !== undefined) return opening;
  if (playerDeputy().army && !counts.barracks && GUARDS.heroUp() && wants('barracks', CITY.sector * 2, true))
    return true;
  if (investDistrict() || commission()) return true;
  if (saveForPost()) return false;
  return undefined;
}
function executePlan(): boolean {
  const opening = startInfrastructure();
  if (opening !== undefined) return opening;
  if (develop()) return true;
  if (
    !city.wave &&
    counts.barracks &&
    counts.tower >= (playerDeputy().army ? CITY.firstTowers : CITY.guardTowers) &&
    fortifyCity(counts.tower, counts.gate)
  )
    return true;
  if (readyForKeep() && upgrade('cc')) return true;
  const plan = planOf();
  const r = walk(plan.always);
  if (r !== undefined) return r;
  for (let p = 0; p < plan.phases.length; p++) {
    const q = walk(plan.phases[p].steps);
    if (q !== undefined) return q;
  }
  return false;
}
