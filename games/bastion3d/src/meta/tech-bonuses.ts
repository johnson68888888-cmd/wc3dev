// Zero-allocation getters and leaf hooks for field runes, kill streaks and WC3 tech levels.
import { LEGION } from '../data/forge.ts';
import { branchLevel, refineMul, TECH_BONUS, TECH_MAX, type TechKey } from '../data/research.ts';
import { RUNE_KEYS, RUNE_RULE, type RuneKey } from '../data/runes.ts';
import { STREAK_TIERS, STREAK_WINDOW } from '../data/streak.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';

/** The player's refinement factor on a track: levels past the last fixed one. */
const refined = (key: TechKey): number => refineMul(G.tech[key] - TECH_MAX);

/** Damage multiplier from Barracks weapon tech (soldiers and weapon buildings). */
export const techDmgMul = (): number =>
  (1 + (TECH_BONUS.weaponDmg[branchLevel(G.tech.weapon, G.spec.weapon, 0)] ?? 0)) * refined('weapon');

export const techRateMul = (): number => (G.spec.weapon === 1 ? 1 / (1 + TECH_BONUS.speed) : 1);

export const legionDmg = (level = G.legion.dmg): number => 1 + level * LEGION.dmg;
export const legionRate = (level = G.legion.speed): number => 1 / (1 + level * LEGION.speed);

/** Bonus soldier armor from Barracks armor tech. */
export const techArmorAdd = (): number => TECH_BONUS.armorAdd[branchLevel(G.tech.armor, G.spec.armor, 0)] ?? 0;

/** Max HP multiplier for non-hero soldiers from Barracks armor tech. */
export const techHpMul = (): number =>
  (1 + (TECH_BONUS.armorHp[branchLevel(G.tech.armor, G.spec.armor, 1)] ?? 0)) * refined('armor');

export function bldHpMul(): number {
  return (1 + (TECH_BONUS.fortHp[branchLevel(G.tech.fort, G.spec.fort, 0)] ?? 0)) * refined('fort');
}

/** Bonus weapon range (m) for towers, ballistas and catapults from CC fort tech. */
export const techBldRange = (): number => TECH_BONUS.fortRange[branchLevel(G.tech.fort, G.spec.fort, 1)] ?? 0;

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

export function streakOnKill(x: number, z: number): void {
  G.streak++;
  G.streakT = STREAK_WINDOW;
  const next = G.streakTier + 1;
  if (next < STREAK_TIERS.length && G.streak >= STREAK_TIERS[next].kills) {
    G.streakTier = next;
    EV.emit(E.streakTier, x, 0, z, G.streak, next);
  }
}

/** Spawns a random field rune at (x, z) if under the active cap; a `sure` one (a camp's reward) replaces the oldest
 *  rune instead. */
export function spawnRuneAt(x: number, z: number, sure = false): void {
  if (G.runes.length >= RUNE_RULE.max && !sure) return;
  if (G.runes.length >= RUNE_RULE.max) G.runes.shift();
  const kind: RuneKey = RUNE_KEYS[Math.floor(SR.runes() * RUNE_KEYS.length)];
  G.runes.push({ id: G.runeNext++, kind, x, z });
}
