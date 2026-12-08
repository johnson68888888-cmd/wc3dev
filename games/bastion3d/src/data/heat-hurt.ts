// Radiant heat (heat-hurt.ts): soldiers beside burning trees or buildings take damage each fire tick.

/** `dps` damage per s of fire tick (× FIRE.tick per tick) of attack type `atk`, to a soldier standing in or beside a
 *  burning tree / building cell. */
export const HEAT_HURT = { dps: 6, atk: 'normal' } as const;
