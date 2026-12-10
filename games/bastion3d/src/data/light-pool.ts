// Ground light pool tuning (light-pool.ts); view only.
/** Ground light pools (light-pool.ts), one per lit flame (FLAMES.max): radius `radius` m per unit of flame size,
 *  strength the size (at most `maxR` / `maxStrength`), `y` m over the terrain (plus depth bias `offset`); a disc of
 *  `segs` × `rings` quads shifting from warm amber `color` at the core to deep `edgeColor` at the rim, multiplied into
 *  the scene colour (`dst * (1 + src)`) so shadows and ground textures stay crisp without milky smog; brightness
 *  (1 - d²)³ / (1 + `peak` · d²) at d = distance / radius, breathing by ± `flicker`; dark by day, × `night` at night.
 */
export const LIGHT_POOL = {
  radius: 17,
  maxR: 20,
  maxStrength: 1.5,
  y: 0.05,
  offset: -4,
  segs: 48,
  rings: 16,
  peak: 2.2,
  color: 0xffbe68,
  edgeColor: 0xeb641e,
  night: 2.15,
  flicker: 0.07,
} as const satisfies Record<string, number>;
