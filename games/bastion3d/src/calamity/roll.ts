// Everybody who fights for the calamities: they themselves, and those who serve one of them. Bottom of the module
// graph of the fight: it knows them only by their shape.
import type { FiendId } from '../data/calamity-wild.ts';
import type { Calamity } from './calamity.ts';
import type { Hand } from './hand.ts';
import type { Lens } from './lens.ts';

/** Somebody with a body in the horde's table (host.ts). */
export interface Actor {
  /** Its number in the fight; never used twice. */
  readonly who: number;
  readonly hand: Hand;
  /** Its row in the horde's table by id, 0 while it has none, and the life that row was given last. */
  key: number;
  shown: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  /** Its life unhurt. */
  readonly full: number;
  readonly guard: FiendId;
  readonly trunk: { readonly tail: number; readonly head: number; readonly body: number };
  readonly down: boolean;
  /** Nothing of it can be struck. */
  readonly buried: boolean;
  /** Runs `run` as if it were as great as `lens` says (reach.ts). */
  within?<T>(lens: Lens, run: () => T): T;
  take(dmg: number): void;
  /** What is left of a blow of `dmg` before it reaches its life. */
  hide?(dmg: number): number;
}
export const HUNTERS: Calamity[] = [];
export function actorOf(who: number): Actor | undefined {
  for (const m of HUNTERS) {
    if (m.who === who) return m;
    for (const a of m.train) if (a.who === who) return a;
  }
  return undefined;
}
export function actorIn(key: number): Actor | undefined {
  if (!key) return undefined;
  for (const m of HUNTERS) {
    if (m.key === key) return m;
    for (const a of m.train) if (a.key === key) return a;
  }
  return undefined;
}
