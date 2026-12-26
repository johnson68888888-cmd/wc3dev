// What enemy skills leave on a soldier: dazed (stands still), slowed, bleeding, silenced, sundered (less armour) and
// being thrown. Also the one place health is given back, since the crowned stag's aura halves healing.

import { HEFT } from '../data/foe-stats.ts';
import { heftOf, throwShare } from '../data/heft.ts';
import { HOST_AILMENT } from '../data/host-blows.ts';
import { BLOOD_THIRST } from '../data/thornwood-skills.ts';
import { ringOf } from '../heroes/shield-ring.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { GUEST } from './guest.ts';
import { excessShield, type Trooper } from './troop-state.ts';
import type { Soldier } from './units.ts';

export interface Ailments {
  /** Seconds left standing dazed. */
  daze: number;
  bind: number;
  /** Seconds left bleeding, and the damage a second. */
  bleed: number;
  bleedBy: number;
  /** Seconds left silenced: no hero skills, no blessings. */
  hush: number;
  /** Seconds left with `sunderBy` less armour. */
  sunder: number;
  sunderBy: number;
  /** Seconds left of a throw, and its speed. */
  shove: number;
  shoveX: number;
  shoveZ: number;
}
export const noAilments = (): Ailments => ({
  daze: 0,
  bind: 0,
  bleed: 0,
  bleedBy: 0,
  hush: 0,
  sunder: 0,
  sunderBy: 0,
  shove: 0,
  shoveX: 0,
  shoveZ: 0,
});

/** A throw takes this long, whatever its length. */
const SHOVE_TIME = 0.3;

export function ailmentStep(s: Soldier, dt: number): void {
  if (s.bind > 0) s.bind = Math.max(0, s.bind - dt);
  if (s.bleed > 0) s.bleed = Math.max(0, s.bleed - dt);
  if (s.hush > 0) s.hush = Math.max(0, s.hush - dt);
  if (s.daze > 0) s.daze = Math.max(0, s.daze - dt);
  if (s.sunder > 0) s.sunder = Math.max(0, s.sunder - dt);
  if (s.shove > 0) s.shove = Math.max(0, s.shove - dt);
}

/** Contracted giants are bosses themselves: nothing here moves or weakens them. */
export const steady = (s: Trooper): boolean => heftOf(s.def) === HEFT.giant;

export const controlSeconds = (s: Trooper, seconds: number): number => seconds * (1 - (s.def.boost?.tenacity ?? 0));

export function dazeSoldier(s: Soldier, seconds: number): void {
  if (!steady(s)) s.daze = Math.max(s.daze, controlSeconds(s, seconds));
}
export function bindSoldier(s: Soldier, seconds: number): void {
  if (!steady(s)) s.bind = Math.max(s.bind, controlSeconds(s, seconds));
}
export function hushSoldier(s: Soldier, seconds: number): void {
  if (!steady(s)) s.hush = Math.max(s.hush, seconds);
}
/** A new wound of the same depth starts over; a shallower one changes nothing. */
export function bleedSoldier(s: Soldier, by: number, seconds: number): void {
  if (steady(s) || (s.bleed > 0 && s.bleedBy > by)) return;
  s.bleed = seconds;
  s.bleedBy = by;
}
/** The stronger of two breaks holds; the same one starts over. */
export function sunderSoldier(s: Soldier, by: number, seconds: number): void {
  if (steady(s) || (s.sunder > 0 && s.sunderBy > by)) return;
  s.sunder = seconds;
  s.sunderBy = by;
}
/** Throws s `length` m along the unit vector (x, z), the heavy less far; terrain still stops it, and behind his ring
 *  of shields the iron guard does not budge. */
export function shoveSoldier(s: Soldier, x: number, z: number, length: number): void {
  if (steady(s) || ringOf(s) || (s.def.guest && GUEST.rules.firm(s))) return;
  const far = length * throwShare(heftOf(s.def), s.def.boost?.weight);
  s.shove = SHOVE_TIME;
  s.shoveX = (x * far) / SHOVE_TIME;
  s.shoveZ = (z * far) / SHOVE_TIME;
}
export const brokenArmor = (s: Soldier): number => (s.sunder > 0 ? s.sunderBy : 0);

/** Whether the crowned stag's heart draws on s. */
export function bloodDrained(s: Trooper): boolean {
  const c = G.stag;
  if (!c?.alive || steady(s) || !canHit(c.f, s.f)) return false;
  return (s.x - c.x) ** 2 + (s.z - c.z) ** 2 <= BLOOD_THIRST.radius ** 2;
}
export function drainedSpeed(s: Soldier): number {
  const speed = (bloodDrained(s) ? BLOOD_THIRST.spd : 1) * (s.bind > 0 ? HOST_AILMENT.bind : 1);
  return speed < 1 && s.def.boost?.slowResist ? speed + (1 - speed) * s.def.boost.slowResist : speed;
}
export const healingBonus = (s: Trooper): number => 1 + (s.def.boost?.healing ?? 0);
export const healingPenalty = (s: Trooper): number => (bloodDrained(s) ? BLOOD_THIRST.heal : 1);

/** Gives s back up to `amount` health; returns how much it took. Every heal of a soldier goes through here. */
export function mend(s: Trooper, amount: number): number {
  const was = s.hp;
  const total = was + amount * healingPenalty(s) * healingBonus(s);
  s.hp = Math.min(s.def.hp, total);
  if (total > s.hp && s.def.boost?.overheal) excessShield(s, total - s.hp);
  return s.hp - was;
}
