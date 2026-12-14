// Kill rewards besides gear (loot.ts): clearing a neutral camp (gold, hero xp, rune), elite bounties and kill boons.
import { BOON_VAL } from '../data/boons.ts';
import { CAMPS } from '../data/camps.ts';
import { HERO } from '../data/hero.ts';
import { ELITE } from '../data/night.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { IN, runGain } from './run-stats.ts';
import { boonCount, boonOnKill, spawnRuneAt } from './tech-bonuses.ts';

/** The hero earns `xp` (camp bonus, wherever it stands). A fallen or not yet summoned hero banks it in G.hero.xp:
 *  heroStep turns it into levels once the hero stands again. */
function bonusXp(xp: number): void {
  const h = G.hero;
  if (h.level >= HERO.maxLevel) return;
  const rush = 1 + BOON_VAL.xpRush.xpMul * boonCount('xpRush');
  h.xp += Math.round(xp * G.rules.heroXpMul * rush);
}

/** Called on every zombie kill: awards goldBounty and rolls corpsePop bursts. */
export function killExtras(x: number, z: number): void {
  boonOnKill(x, z);
}

/** A guard of camp `k` died: the last one clears the camp and drops a glowing WC3 field rune. */
export function guardDied(k: number): void {
  const c = G.camps[k];
  if (!c || c.left <= 0) return;
  c.left--;
  if (c.left > 0) return;
  const T = CAMPS.tiers[c.tier];
  const gold = T.gold * (1 + boonCount('xpRush'));
  G.gold += gold;
  runGain(IN.camp, gold, 0);
  bonusXp(T.xp);
  spawnRuneAt(c.x, c.z, true);
  EV.emit(E.campCleared, c.x, 0, c.z, gold, k);
}

/** An elite (Z.rank `e`) died at (x, z): its bounty. */
export function eliteDied(e: number, x: number, z: number): void {
  const d = ELITE[e];
  if (!d) return;
  G.gold += d.gold;
  runGain(IN.elite, d.gold, 0);
  EV.emit(E.eliteDie, x, 0, z, d.gold, e);
}
