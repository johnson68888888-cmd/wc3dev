// Well (well.ts): a finished well douses the fire around it on every fire tick.

/** Within `r` m of the well's centre: `cut` fire ticks taken off each burning tree / ground cell per fire tick, and
 *  `cool` heat per s taken off each flammable building whose centre is in range (building-fire.ts heat). */
export const WELL = { r: 7, cut: 6, cool: 1 } as const;
