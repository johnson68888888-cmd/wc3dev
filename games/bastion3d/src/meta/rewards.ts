// Kill rewards besides gear (loot.ts): clearing a neutral camp (gold, hero xp, rune), elite bounties and kill streaks.

import { CAMPS } from '../data/camps.ts';
import { HERO } from '../data/hero.ts';
import { ELITE } from '../data/night.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { deposit } from '../sim/storage.ts';
import { IN, runGain } from './run-stats.ts';
import { spawnRuneAt, streakOnKill } from './tech-bonuses.ts';

/** The hero earns `xp` (camp bonus, wherever it stands). A fallen or not yet summoned hero banks it in G.hero.xp:
 *  heroStep turns it into levels once the hero stands again. */
function bonusXp(xp: number): void {
  const h = G.hero;
  if (h.level >= HERO.maxLevel) return;
  h.xp += Math.round(xp * G.rules.heroXpMul);
}

/** Called on every zombie kill: awards goldBounty and rolls corpsePop bursts. */
export function killExtras(x: number, z: number): void {
  streakOnKill(x, z);
}

/** The last guard clears camp k. Only its first company pays xp and drops a field rune. */
export function guardDied(k: number): void {
  const c = G.camps[k];
  if (!c || c.left <= 0) return;
  c.left--;
  if (c.left > 0) return;
  const T = CAMPS.tiers[c.tier];
  const gold = deposit(HUMAN, 'gold', Math.round(T.gold * (c.refilledAt ? CAMPS.refill.gold : 1)));
  runGain(IN.camp, gold, 0);
  if (!c.refilledAt) {
    bonusXp(T.xp);
    spawnRuneAt(c.x, c.z, true);
  }
  EV.emit(E.campCleared, c.x, 0, c.z, gold, k);
}

/** An elite (Z.rank `e`) died at (x, z): its bounty. */
export function eliteDied(e: number, x: number, z: number): void {
  const d = ELITE[e];
  if (!d) return;
  const gold = deposit(HUMAN, 'gold', d.gold);
  runGain(IN.elite, gold, 0);
  EV.emit(E.eliteDie, x, 0, z, gold, e);
}
