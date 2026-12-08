// Fire crackle (fire-spread.ts fireNoise): burning cells make noise that wakes dormant camps.

/** Per fire tick each burning 4-cell word makes noise with chance `odds` (a stateless hash draw, not SR.fire), at most
 *  `maxPerTick` per tick; `loud` × the noise radius (weather and night carry apply as for any noise). */
export const FIRE_NOISE = { loud: 0.7, odds: 0.2, maxPerTick: 3 } as const;
