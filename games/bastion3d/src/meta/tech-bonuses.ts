// Zero-allocation getters and leaf hooks for wave boons, field runes, kill streaks and WC3 tech levels.
import { BOON_VAL, type BoonKey } from '../data/boons.ts';
import { TECH_BONUS } from '../data/research.ts';
import { RUNE_KEYS, RUNE_RULE, type RuneKey } from '../data/runes.ts';
import { STREAK_TIERS, STREAK_WINDOW } from '../data/streak.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { IN, runGain } from './run-stats.ts';

/** How many stacks of boon `k` the player has picked this run. */
export const boonCount = (k: BoonKey): number => G.boons[k] ?? 0;

/** Damage multiplier from Barracks weapon tech (soldiers and weapon buildings). */
export const techDmgMul = (): number => 1 + (TECH_BONUS.weaponDmg[G.tech.weapon] ?? 0);

/** Bonus soldier armor from Barracks armor tech. */
export const techArmorAdd = (): number => TECH_BONUS.armorAdd[G.tech.armor] ?? 0;

/** Max HP multiplier for non-hero soldiers from Barracks armor tech. */
export const techHpMul = (): number => 1 + (TECH_BONUS.armorHp[G.tech.armor] ?? 0);

/** Max HP multiplier for a building (all buildings get fort tech; walls/towers also get fortress boon). */
export function bldHpMul(isFort: boolean): number {
  const fort = 1 + (TECH_BONUS.fortHp[G.tech.fort] ?? 0);
  const fBoon = isFort ? 1 + BOON_VAL.fortress.hp * boonCount('fortress') : 1;
  return fort * fBoon;
}

/** Bonus weapon range (m) for towers, ballistas and catapults from CC fort tech. */
export const techBldRange = (): number => TECH_BONUS.fortRange[G.tech.fort] ?? 0;

/** Current global army damage multiplier from active kill streak tier. */
export const streakMul = (): number => (G.streakTier >= 0 ? 1 + STREAK_TIERS[G.streakTier].dmgMul : 1);

/** Decays the active kill-streak combo timer each step. Allocates nothing. */
export function streakStep(dt: number): void {
  if (G.streakT <= 0) return;
  G.streakT = Math.max(0, G.streakT - dt);
  if (G.streakT === 0) {
    G.streak = 0;
    G.streakTier = -1;
  }
}

/** Deferred corpse-explosion coordinates drained each step by boons.ts (never re-enters zEach during zKill). */
export const BOON_POPS: number[] = [];

/** Called when any zombie dies: increments kill streak, awards goldBounty and queues corpsePop bursts. */
export function boonOnKill(x: number, z: number): void {
  G.streak++;
  G.streakT = STREAK_WINDOW;
  const next = G.streakTier + 1;
  if (next < STREAK_TIERS.length && G.streak >= STREAK_TIERS[next].kills) {
    G.streakTier = next;
    EV.emit(E.streakTier, x, 0, z, G.streak, next);
  }
  const gb = boonCount('goldBounty');
  if (gb > 0) {
    const g = BOON_VAL.goldBounty * gb;
    G.gold += g;
    runGain(IN.boon, g, 0);
  }
  const cp = boonCount('corpsePop');
  if (cp > 0 && SR.boons() < BOON_VAL.corpsePop.chance * cp) BOON_POPS.push(x, z);
}

/** Spawns a random field rune at (x, z) if under the active cap; a `sure` one (a camp's reward) replaces the oldest
 *  rune instead. */
export function spawnRuneAt(x: number, z: number, sure = false): void {
  if (G.runes.length >= RUNE_RULE.max && !sure) return;
  if (G.runes.length >= RUNE_RULE.max) G.runes.shift();
  const kind: RuneKey = RUNE_KEYS[Math.floor(SR.boons() * RUNE_KEYS.length)];
  G.runes.push({ id: G.runeNext++, kind, x, z });
}
