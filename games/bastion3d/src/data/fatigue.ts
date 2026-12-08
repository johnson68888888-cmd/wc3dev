// Soldier fatigue: sustained fire cuts shot damage, rest restores it (derived lazily, no per-step work).
export const FATIGUE = {
  /** tired added by each shot (0..1 scale) */
  perShot: 0.03,
  /** tired lost per second of not shooting */
  rest: 0.02,
  /** shot damage lost at tired = 1 (hero exempt) */
  max: 0.4,
  /** the status icon shows above this tired value */
  show: 0.25,
} as const;
