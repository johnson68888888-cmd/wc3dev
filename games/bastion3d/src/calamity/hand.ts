// Whose blow is falling: its side, its strength and its lens. A blow that lands later keeps the hand it left.
import type { Weight } from '../data/calamity-war.ts';
import { FLOW_F } from '../sim/faction.ts';
import { LENS, type Lens, through } from './lens.ts';

export interface Hand {
  /** Whose it is among all actors of the fight; 0: nobody's any more. */
  who: number;
  /** Its faction. */
  f: number;
  /** What every wound it deals is multiplied by. */
  might: number;
  /** In a match: what its blows weigh (calamity/weight.ts). */
  war?: Weight;
  lens: Lens;
}
export let HAND: Hand = { who: 0, f: FLOW_F, might: 1, lens: LENS };
/** Runs `run` with this hand, through its lens. */
export function as<T>(hand: Hand, run: () => T): T {
  const before = HAND;
  HAND = hand;
  try {
    return through(hand.lens, run);
  } finally {
    HAND = before;
  }
}
