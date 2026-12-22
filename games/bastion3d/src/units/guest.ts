// Soldiers whose fighting belongs to somebody else: a def with a `guest` keeps the army's walking, targeting, armour
// and crowding, and asks these rules when it would strike, cast or be hit. The sunken court sets them (tide/step.ts).
import type { Soldier } from './units.ts';

export interface GuestRules {
  /** Start of its step; true: the rules moved it and nothing else happens. */
  step(s: Soldier, dt: number): boolean;
  /** Chance to start a skill on zombie row `zi`. */
  cast(s: Soldier, zi: number): boolean;
  /** It faces zombie row `zi` in reach and is ready to strike. */
  blow(s: Soldier, zi: number): void;
  /** What is left of a hit. */
  take(s: Soldier, dmg: number): number;
  /** No throw moves it now. */
  firm(s: Soldier): boolean;
  /** Once per step, after every soldier's. */
  after(dt: number): void;
  /** Zombie row `i` stands in for a guest and does not act by itself. */
  holds(i: number): boolean;
  /** Zombie row `i`, one of the court, has `s` for its foe: true when it needs nothing else. */
  strike(i: number, s: Soldier): boolean;
  /** What is left of a wound to row `i`, one of the court. */
  bear(i: number, dmg: number): number;
  /** No throw moves row `i` now. */
  rooted(i: number): boolean;
}
const NONE: GuestRules = {
  step: () => false,
  cast: () => false,
  blow: () => {},
  take: (_, dmg) => dmg,
  firm: () => false,
  after: () => {},
  holds: () => false,
  strike: () => false,
  bear: (_, dmg) => dmg,
  rooted: () => false,
};
export const GUEST = { rules: NONE };
export function setGuests(rules: GuestRules): void {
  GUEST.rules = rules;
}

/** Armour broken off zombies by a guest: zombie id -> points and the game time they come back. */
export const CRACKED = new Map<number, { by: number; until: number }>();
export function crackedArmor(id: number, now: number): number {
  const c = CRACKED.get(id);
  if (!c) return 0;
  if (c.until > now) return c.by;
  CRACKED.delete(id);
  return 0;
}
