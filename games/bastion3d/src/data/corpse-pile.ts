// Fresh corpses slow the living zombies that walk over them (corpse-pile.ts).
/** slow: speed lost at a full pile (0..1); cap: corpses on one 2 m cell that count towards it;
 *  fuel: fire ticks a cremated corpse adds to its burning cell. */
export const PILE = {
  slow: 0.4,
  cap: 4,
  fuel: 12,
} as const;
