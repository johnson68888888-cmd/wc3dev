// The faction view's own side (design/faction-ai.md 4.1) for the player's faction: home, money above the reserve,
// free population, whether anything trains soldiers and how many houses are being built. Read once per think.

import { BLD } from '../buildings/buildings.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { popUsed } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';

export const OWN = {
  homeX: 0,
  homeZ: 0,
  /** gold and wood above the reserve (never negative) */
  gold: 0,
  wood: 0,
  popFree: 0,
  /** a finished building trains soldiers (not only heroes) */
  trains: false,
  /** houses still being built */
  houseSites: 0,
};

/** The base's centre: the living command centre, else where the camp was founded. */
export function homePoint(): Readonly<typeof CAMP> {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive && b.def.key === 'cc') return b;
  }
  return CAMP;
}
export function senseHome(): void {
  const home = homePoint();
  OWN.homeX = home.x;
  OWN.homeZ = home.z;
}

function trainsSoldiers(keys: readonly UnitKey[] | undefined): boolean {
  if (!keys) return false;
  for (const k of keys) if (!UDEF[k].hero) return true;
  return false;
}

/** Fills OWN, keeping `keepGold` / `keepWood` out of the money. */
export function senseOwn(keepGold: number, keepWood: number): void {
  senseHome();
  OWN.gold = Math.max(0, wallet(HUMAN).gold - keepGold);
  OWN.wood = Math.max(0, wallet(HUMAN).wood - keepWood);
  OWN.popFree = G.popCap[HUMAN] - popUsed(HUMAN);
  OWN.trains = false;
  OWN.houseSites = 0;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || b.f !== HUMAN) continue;
    if (!b.done && b.def.key === 'house') OWN.houseSites++;
    if (b.done && !OWN.trains) OWN.trains = trainsSoldiers(b.def.trains);
  }
}

/** True when OWN's money covers `gold` and `wood`. */
export const ownAffords = (gold: number, wood: number): boolean => gold <= OWN.gold && wood <= OWN.wood;
