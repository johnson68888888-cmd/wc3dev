// The hero's artifact (its kind's, data/hero.ts HEROES): crafted at an altar from legend essence and gold. No DOM.

import { type Building, nearBuilding } from '../buildings/buildings.ts';
import { ALTAR_REACH } from '../data/artifact.ts';
import { LOOT_SRC } from '../data/loot.ts';
import { heroRefresh, heroUnit } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, heroKindDef, wallet } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { rollArtifact } from './gear.ts';
import { lootLevel } from './loot.ts';
import { carryCheck, pickupSlot } from './pickup.ts';

/** A finished altar within reach of (x, z). */
export function nearAltar(x: number, z: number): Building | undefined {
  return nearBuilding(x, z, ALTAR_REACH, (b) => b.def.key === 'altar');
}

/** The hero has its artifact anywhere: equipped, in the backpack or put down on the ground (one at a time). */
function artOwned(): boolean {
  for (const it of G.hero.items) if (typeof it === 'object' && it?.art) return true;
  return G.loot.drops.some((d) => d.gear.art);
}

/** Why the hero can't craft its artifact now, or ''. */
export function craftCheck(): string {
  const s = heroUnit();
  const M = heroKindDef().artifact;
  if (!M) return why('noArtifact');
  if (!s) return why('noHero');
  if (G.hero.level < M.heroLv) return why('craftLv', M.heroLv);
  if (!nearAltar(s.x, s.z)) return why('nearAltar');
  if (artOwned()) return why('artHeld', M.name);
  if (carryCheck({ base: M.base, q: M.q, lv: 1, aff: [], art: true })) return why('bagFull');
  if (G.mats.essence < M.essence) return why('noEssence');
  return wallet(HUMAN).gold < M.gold ? why('noGold') : '';
}

/** Pays and puts the artifact, at the boss drop's item level, where a pickup would land it (active slots only within
 *  the equip limits: a second weapon goes to the backpack). */
export function craftApply(): void {
  const M = heroKindDef().artifact;
  if (!M) return;
  G.mats.essence -= M.essence;
  wallet(HUMAN).gold -= M.gold;
  const g = rollArtifact(M, lootLevel(LOOT_SRC.midBoss), SR.loot);
  const slot = pickupSlot(g);
  G.hero.items[slot] = g;
  heroRefresh();
  EV.emit(E.artMade, G.hero.x, 0, G.hero.z, 0, slot);
}
