// Ground light pool tuning (light-pool.ts); view only.
/** Ground light pools (light-pool.ts), one per lit flame (FLAMES.max): radius `radius` m per unit of flame size,
 *  strength the size (at most `maxR` / `maxStrength`), `y` m over the terrain (plus depth bias `offset`); a disc of
 *  `segs` × `rings` quads tinted `color` (warmer than the flames, so it reads orange over the blue night ground),
 *  brightness (1 - d²)³ / (1 + `peak` · d²) at d = distance / radius;
 *  dark by day, × `night` at full night (night-view). */
export const LIGHT_POOL = {
  radius: 20,
  maxR: 18,
  maxStrength: 1.3,
  y: 0.06,
  offset: -4,
  segs: 48,
  rings: 16,
  peak: 6,
  color: 0xffa35c,
  night: 0.3,
} as const satisfies Record<string, number>;
