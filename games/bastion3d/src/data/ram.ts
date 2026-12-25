// Rams (ZRANK.ram): heavy walkers carrying a log that wreck wooden buildings. Balance changes go here.

/** From wave `from`, `share` of the wave's walkers are rams (picked by a hash of the zombie id, no RNG draw; a shade
 *  or bloater roll wins). One is drawn × `sc`, and its blow on a wooden building (data/material.ts) deals `woodMul` ×
 *  its building damage. Its numbers: data/foe-stats.ts. */
export const RAM = { from: 5, share: 0.05, sc: 1.08, woodMul: 3 } as const;
