// The rules of the iron guard's ring of shields; its look is WALL_RITE (hero-rites.ts).
export const SHIELD_RING = {
  /** metres from the hero to the steel, and how much farther a zombie is thrown as it lands and as it bursts */
  bulwark: { out: 1.9, throw: 1.3 },
  unbowed: { out: 2.4, throw: 2.4 },
  /** seconds after the cast the shields bite, how long a throw lasts, and how long before its end the ring bursts */
  land: 0.15,
  blast: 0.25,
  burst: 0.2,
  /** m/s the ring moves a small zombie, and a heavy one (which it stops but does not throw) */
  speed: 20,
  heavySpeed: 5,
  /** the hero strikes over the rim, this far past it */
  over: 0.35,
} as const;
