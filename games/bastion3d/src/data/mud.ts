// Mud rules (slope-speed.ts): wet ground (G.wet) slows every walker outside the snow biome.

/** At full wetness walking speed is cut by `slow` (× 1 - slow); the snow biome has no mud. */
export const MUD = { slow: 0.25 } as const satisfies Record<string, number>;
