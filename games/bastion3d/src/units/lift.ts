// Soldiers off the ground, in it, or held as they stand: whoever does it to them says how high each is drawn and who
// is held; nobody does, as a rule.
import type { Soldier } from './units.ts';

export const SOLDIER_LIFT: {
  of?: (s: Soldier) => number;
  /** Given only while somebody is held. */
  still?: ((s: Soldier) => boolean) | undefined;
} = {};
