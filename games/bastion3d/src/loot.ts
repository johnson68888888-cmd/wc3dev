// Kill rewards: clearing a neutral camp (gold, hero xp, an item on the ground), elite bounties and champion drops.
import { CAMPS } from './data/camps.ts';
import { HERO } from './data/hero.ts';
import type { ItemKey } from './data/items.ts';
import { ELITE, NIGHT_WAVE } from './data/night.ts';
import { ZRANK } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { SR } from './sim-rng.ts';

/** Item kinds in IDEF order are hero.ts ITEM_KEYS; events carry the index into a loot table instead (`v`). */
function drop(x: number, z: number, table: readonly ItemKey[]): void {
  const k = Math.floor(SR.loot() * table.length);
  G.loot.push({ x, z, item: table[k] });
  EV.emit(E.lootDrop, x, 0, z);
}

/** The living hero earns `xp` (camp bonus, wherever it stands). */
function bonusXp(xp: number): void {
  const h = G.hero;
  if (h.slot >= 0 && h.level < HERO.maxLevel) h.xp += xp;
}

/** A guard of camp `k` died: the last one clears the camp. */
export function guardDied(k: number): void {
  const c = G.camps[k];
  if (!c || c.left <= 0) return;
  c.left--;
  if (c.left > 0) return;
  const T = CAMPS.tiers[c.tier];
  G.gold += T.gold;
  bonusXp(T.xp);
  drop(c.x, c.z, T.loot);
  EV.emit(E.campCleared, c.x, 0, c.z, T.gold, k);
}

/** An elite (Z.rank `e`) died at (x, z): its bounty, and a champion's item. */
export function eliteDied(e: number, x: number, z: number): void {
  const d = ELITE[e];
  if (!d) return;
  G.gold += d.gold;
  if (e === ZRANK.champion) drop(x, z, NIGHT_WAVE.loot);
  EV.emit(E.eliteDie, x, 0, z, d.gold, e);
}
