// Firefighting (fire-fight.ts): idle soldiers beat out burning cells beside them.

/** `reach` cells around the soldier (Chebyshev); `cut` fire ticks taken off a burning cell per fire tick;
 *  `perSoldier` burning cells one soldier works on per fire tick. */
export const FIGHT = { reach: 1, cut: 2, perSoldier: 2 } as const;
