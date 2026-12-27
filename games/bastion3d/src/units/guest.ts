// Soldiers whose fighting belongs to somebody else: a def with a `guest` keeps the army's walking, targeting, armour
// and crowding, and asks these rules when it would strike, cast or be hit. The sunken court (tide/step.ts) and the sky
// forge (sky/step.ts) are such houses.
import type { Building } from '../buildings/buildings.ts';
import type { Soldier } from './units.ts';

/** A body as others strike it: its radius, and the height of its middle (m). */
export interface Shape {
  readonly body: number;
  readonly high: number;
}
/** One house of guests answers for its own soldiers and rows and leaves everybody else's alone. */
export interface GuestRules {
  /** Start of its step; true: the rules moved it and nothing else happens. */
  step(s: Soldier, dt: number): boolean;
  /** Chance to start a skill on zombie row `zi`. */
  cast(s: Soldier, zi: number): boolean;
  /** It faces zombie row `zi` in reach and is ready to strike. */
  blow(s: Soldier, zi: number): void;
  /** What is left of a hit; `share` of that will reach its life. */
  take(s: Soldier, dmg: number, share: number): number;
  /** No throw moves it now. */
  firm(s: Soldier): boolean;
  /** Once per step, after every soldier's. */
  after(dt: number): void;
  /** Zombie row `i`, already ranked and placed, comes to life as one of the house, if it is one. */
  enrol(i: number): void;
  /** Zombie row `i` stands in for a guest and does not act by itself. */
  holds(i: number, rank: number): boolean;
  /** Zombie row `i`, one of the house, has `s` for its foe: true when it needs nothing else. */
  strike(i: number, s: Soldier): boolean;
  /** Row `i`, one of the house, stands before building `b` it is about to strike: true when it needs nothing else. */
  raze(i: number, b: Building): boolean;
  /** What is left of a wound to row `i`, one of the house. */
  bear(i: number, dmg: number): number;
  /** Row `i`, one of the house, has lost its last life; true when the house sees to what that brings. */
  fell(i: number): boolean;
  /** Row `i`, whoever it is, has been struck down and yet does not die. */
  spared(i: number): boolean;
  /** No throw moves row `i` now. */
  rooted(i: number): boolean;
  /** The body row `i` stands for, if it is one of the house. */
  shape(i: number): Shape | undefined;
  /** It is struck through a zombie row and not by itself. */
  hides(s: Soldier): boolean;
  /** What a shield over (x, z) lets through of `dmg` that would reach the life of somebody of faction `f`. */
  ward(f: number, x: number, z: number, dmg: number, soldier?: number): number;
}
const HOUSES: Partial<GuestRules>[] = [];
type Hold = GuestRules['holds'];
const plain: Hold[] = [];
const ranked: Hold[] = [];
/** Every question goes to the houses in turn; the first that has an answer settles it. No rest arguments and no
 *  iterators: some of these are asked for every zombie in every step. */
export const GUEST: { rules: GuestRules } = {
  rules: {
    step(s, dt) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].step?.(s, dt)) return true;
      return false;
    },
    cast(s, zi) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].cast?.(s, zi)) return true;
      return false;
    },
    blow(s, zi) {
      for (let k = 0; k < HOUSES.length; k++) HOUSES[k].blow?.(s, zi);
    },
    take(s, dmg, share) {
      let left = dmg;
      for (let k = 0; k < HOUSES.length; k++) left = HOUSES[k].take?.(s, left, share) ?? left;
      return left;
    },
    firm(s) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].firm?.(s)) return true;
      return false;
    },
    after(dt) {
      for (let k = 0; k < HOUSES.length; k++) HOUSES[k].after?.(dt);
    },
    enrol(i) {
      for (let k = 0; k < HOUSES.length; k++) HOUSES[k].enrol?.(i);
    },
    holds(i, rank) {
      const checks = rank ? ranked : plain;
      for (let k = 0; k < checks.length; k++) if (checks[k](i, rank)) return true;
      return false;
    },
    strike(i, s) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].strike?.(i, s)) return true;
      return false;
    },
    raze(i, b) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].raze?.(i, b)) return true;
      return false;
    },
    bear(i, dmg) {
      let left = dmg;
      for (let k = 0; k < HOUSES.length; k++) left = HOUSES[k].bear?.(i, left) ?? left;
      return left;
    },
    fell(i) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].fell?.(i)) return true;
      return false;
    },
    spared(i) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].spared?.(i)) return true;
      return false;
    },
    rooted(i) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].rooted?.(i)) return true;
      return false;
    },
    shape(i) {
      for (let k = 0; k < HOUSES.length; k++) {
        const found = HOUSES[k].shape?.(i);
        if (found) return found;
      }
      return undefined;
    },
    hides(s) {
      for (let k = 0; k < HOUSES.length; k++) if (HOUSES[k].hides?.(s)) return true;
      return false;
    },
    ward(f, x, z, dmg, soldier) {
      let left = dmg;
      for (let k = 0; k < HOUSES.length; k++) left = HOUSES[k].ward?.(f, x, z, left, soldier) ?? left;
      return left;
    },
  },
};
export function addHouse(rules: Partial<GuestRules> & { holdsRanked?: Hold }): void {
  HOUSES.push(rules);
  // Bosses and special guards have a nonzero rank. Ordinary walkers need only the checks that can stop them.
  if (rules.holds) {
    const check = rules.holds.bind(rules);
    plain.push(check);
    ranked.push(check);
  }
  if (rules.holdsRanked) ranked.push(rules.holdsRanked.bind(rules));
}
/** Puts other rules in front of every house: a lab's, which ask the ones before them in turn. */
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
