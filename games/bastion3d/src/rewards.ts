// Kill rewards besides gear (loot.ts): clearing a neutral camp (gold, hero xp) and elite bounties.
import { CAMPS } from './data/camps.ts';
import { HERO } from './data/hero.ts';
import { ELITE } from './data/night.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { IN, runGain } from './run-stats.ts';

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
  runGain(IN.camp, T.gold, 0);
  bonusXp(T.xp);
  EV.emit(E.campCleared, c.x, 0, c.z, T.gold, k);
}

/** An elite (Z.rank `e`) died at (x, z): its bounty. */
export function eliteDied(e: number, x: number, z: number): void {
  const d = ELITE[e];
  if (!d) return;
  G.gold += d.gold;
  runGain(IN.elite, d.gold, 0);
  EV.emit(E.eliteDie, x, 0, z, d.gold, e);
}
