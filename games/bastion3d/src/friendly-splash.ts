// Friendly splash: a blast hurts every living non-hero soldier in its radius (hero exempt; garrisoned ones are off the
// map and not alive). Stateless.
import type { AtkType } from './data/damage.ts';
import { FRIENDLY } from './data/friendly-fire.ts';
import { SOL, uDamage } from './units.ts';

/** Hurts each living non-hero soldier within r of (x, z) by dmg × FRIENDLY.mul, fading with distance. */
export function soldierArea(x: number, z: number, r: number, dmg: number, atk: AtkType): void {
  const rr = r * r;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || s.def.hero) continue;
    const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d2 > rr) continue;
    uDamage(s, dmg * FRIENDLY.mul * (1 - (Math.sqrt(d2) / r) * FRIENDLY.falloff), atk);
  }
}
