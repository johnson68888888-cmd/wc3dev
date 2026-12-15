// Kill rewards besides gear (loot.ts): clearing a neutral camp (gold, hero xp, rune), elite bounties and kill boons.
import { CAMPS } from '../data/camps.ts';
import { HERO } from '../data/hero.ts';
import { ELITE } from '../data/night.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { IN, runGain } from './run-stats.ts';
import { boonOnKill, campGoldMul, spawnRuneAt, xpRushMul } from './tech-bonuses.ts';

/** The hero earns `xp` (camp bonus, wherever it stands). A fallen or not yet summoned hero banks it in G.hero.xp:
 *  heroStep turns it into levels once the hero stands again. */
function bonusXp(xp: number): void {
  const h = G.hero;
  if (h.level >= HERO.maxLevel) return;
  const rush = xpRushMul();
  h.xp += Math.round(xp * G.rules.heroXpMul * rush);
}

/** Called on every zombie kill: awards goldBounty and rolls corpsePop bursts. */
export function killExtras(x: number, z: number): void {
  boonOnKill(x, z);
}

/** The last guard clears camp k. Only its first company pays xp and drops a field rune. */
export function guardDied(k: number): void {
  const c = G.camps[k];
  if (!c || c.left <= 0) return;
  c.left--;
  if (c.left > 0) return;
  const T = CAMPS.tiers[c.tier];
  const gold = Math.round(T.gold * campGoldMul() * (c.refilledAt ? CAMPS.refill.gold : 1));
  wallet(HUMAN).gold += gold;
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
  wallet(HUMAN).gold += d.gold;
  runGain(IN.elite, d.gold, 0);
  EV.emit(E.eliteDie, x, 0, z, d.gold, e);
}
