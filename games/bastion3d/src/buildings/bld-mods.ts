// Modifiers on buildings' weapons and the hits they take (garrison, tech, decrees, sets, sight): the one place the sim
// (building-step.ts) and the panel's breakdowns (bld-breakdown.ts) read them. Allocation-free.
import { BOON_VAL } from '../data/boons.ts';
import { SETS } from '../data/sets.ts';
import { GARRISON } from '../data/units.ts';
import { setLive } from '../gear/sets.ts';
import { boonCount, legionDmg, legionRate, techBldRange, techDmgMul, techRateMul } from '../meta/tech-bonuses.ts';
import { HUMAN } from '../sim/faction.ts';
import { sight } from '../sim/game-state.ts';
import type { Building } from './buildings.ts';

/** Stacks of the siegeBlast decree that building b's shots get (ballista, catapult, dock). */
export const siegeStacks = (b: Building): number =>
  b.def.key === 'ballista' || b.def.key === 'catapult' || b.def.key === 'dock' ? boonCount('siegeBlast') : 0;

/** Building b's weapon reach now: own range, its garrison and fort tech, × the sight factor. */
export const bldRange = (b: Building): number =>
  ((b.st.range ?? 0) + GARRISON.range * b.garN + (b.f === HUMAN ? techBldRange() : 0)) * sight();

/** Building b's shot damage now: own damage and its garrison's, × weapon tech × the siegeBlast decree. */
export const bldDmg = (b: Building): number =>
  ((b.st.dmg ?? 0) + GARRISON.dmg * b.garN) *
  (b.f === HUMAN ? techDmgMul() * legionDmg() : 1) *
  (1 + BOON_VAL.siegeBlast.dmg * siegeStacks(b));

export const bldRate = (b: Building): number => (b.st.rate ?? 1) * (b.f === HUMAN ? techRateMul() * legionRate() : 1);

/** Building b's splash radius now: own, plus the siegeBlast decree's. */
export const bldSplash = (b: Building): number => (b.st.splash ?? 0) + BOON_VAL.siegeBlast.splash * siegeStacks(b);

/** Extra arrows a tower looses per shot: its level's and the multiTower decree's. */
export const towerExtra = (b: Building): number =>
  (b.st.multi ?? 1) - 1 + boonCount('multiTower') * BOON_VAL.multiTower;

/** Share of a hit building b takes through its garrison's cover. */
export const garrisonTake = (b: Building): number => 1 - GARRISON.armor * b.garN;

/** Share of a hit buildings take while the hero carries two wall-guard pieces. */
export const wallSetTake = (): number => (setLive('wall') >= 2 ? SETS.wall.bldTake : 1);
