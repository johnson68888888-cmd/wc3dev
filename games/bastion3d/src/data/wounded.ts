// Wounded soldiers walk slower (slope-speed.ts soldierSpeed); the hero is exempt.

/** Below `below` × max hp a soldier's walking speed is multiplied by `spd`. */
export const WOUNDED = { below: 0.4, spd: 0.8 } as const;
