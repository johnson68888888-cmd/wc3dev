// Friendly fire (friendly-splash.ts): building-fired splash (catapult stones) also hurts soldiers in the blast.

/** A soldier at distance d from the impact (radius r) takes dmg × `mul` × (1 − d / r × `falloff`). */
export const FRIENDLY = { mul: 0.5, falloff: 0.6 } as const;
