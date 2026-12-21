// Upgrade levels, repair cost base and the palisade-to-stone cost. Balance changes go here.

import { t } from '../i18n/t.ts';
import { BDEF, type BuildingKey, type Cost, type WeaponStats } from './buildings.ts';

export interface LevelDef extends Cost, WeaponStats {
  /** finished buildings that must stand to upgrade to this level */
  requires?: readonly string[];
  hp: number;
  name?: string;
  flammable?: number;
  /** model key of this level */
  model: string;
  /** sawmill level stats (reach m, max claimed trees, trees per +1 wood, max wood/tick) */
  sawReach?: number;
  sawTrees?: number;
  treesPerWood?: number;
  sawWood?: number;
  /** economy / population upgrade overrides */
  ig?: number;
  iw?: number;
  pop?: number;
  terr?: number;
  garrison?: number;
}

/** Levels 2.. of each upgradable building; the cost is what that step costs. */
export const UPG: Partial<Record<BuildingKey, readonly LevelDef[]>> = {
  house: [{ gold: 60, wood: 40, hp: 700, ig: 6, pop: 9, flammable: 0, name: t`石砌宅邸`, model: 'house2' }],
  catapult: [{ gold: 180, wood: 120, hp: 750, dmg: 60, rate: 3.2, splash: 5, atkType: 'siege', model: 'catapult2' }],
  cc: [
    { gold: 300, wood: 200, hp: 4000, ig: 14, iw: 7, pop: 15, terr: 26, garrison: 6, model: 'cc2' },
    { gold: 600, wood: 400, hp: 6000, ig: 18, iw: 9, pop: 20, terr: 26, garrison: 8, model: 'cc3' },
  ],
  saw: [
    { gold: 80, wood: 40, hp: 550, sawReach: 13, sawTrees: 48, treesPerWood: 3, sawWood: 16, model: 'saw2' },
    { gold: 150, wood: 80, hp: 750, sawReach: 17, sawTrees: 72, treesPerWood: 2.5, sawWood: 28, model: 'saw3' },
  ],
  dock: [
    { gold: 110, wood: 70, hp: 850, ig: 26, iw: 8, pop: 8, model: 'dock2' },
    {
      gold: 200,
      wood: 100,
      hp: 1300,
      ig: 42,
      iw: 14,
      pop: 12,
      range: 19,
      dmg: 38,
      rate: 1.9,
      splash: 2.8,
      atkType: 'siege',
      model: 'dock3',
    },
  ],
  frost: [
    { gold: 120, wood: 60, hp: 850, range: 18, dmg: 34, rate: 1.6, splash: 1.5, requires: ['altar'], model: 'frost2' },
  ],
  tower: [
    { gold: 70, wood: 40, hp: 650, range: 17, dmg: 20, rate: 0.62, model: 'tower2' },
    { gold: 120, wood: 60, requires: ['barracks'], hp: 850, range: 19, dmg: 26, rate: 0.5, multi: 2, model: 'tower3' },
  ],
  ballista: [{ gold: 160, wood: 80, hp: 900, range: 21, dmg: 50, rate: 1.8, splash: 3.3, model: 'ballista2' }],
};
/** Repair cost base for buildings with no build cost. */
export const REPAIR_BASE: Partial<Record<BuildingKey, Cost>> = { cc: { gold: 150, wood: 100 } };
/** Cost of upgrading one palisade segment to stone wall. */
export const WALL_UP: Cost = { gold: BDEF.swall.gold - BDEF.wall.gold, wood: BDEF.swall.wood - BDEF.wall.wood };
export const GATE_CONVERT = { gold: 70, wood: 40, bt: 10 } as const;
export const WINTER_TIME = 12;

export const FIRE_STONE = { radius: 2, duration: 4 } as const;
