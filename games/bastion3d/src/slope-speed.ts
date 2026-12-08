// Walking speed factor from the ground's slope along the heading: slower uphill, a little faster downhill. No three /
// DOM.
import { SLOPE } from './data/game.ts';
import { G, soldierSpd } from './game-state.ts';
import { groundY } from './heights.ts';
import type { Soldier } from './units.ts';
import { coldSpeed } from './warmth.ts';
import { Z } from './zombies.ts';

const { probe: PROBE, up: UP, down: DOWN, min: MIN, max: MAX, wet: WET } = SLOPE;
const DRY = { up: 1, down: 1 } as const;

/**
 * Speed factor for a step from (x, z) by (dx, dz): rise over run of the ground height, 1 on the flat or a zero step;
 * rain / snow make climbs slower and descents barely faster (SLOPE.wet).
 */
export function slopeSpeed(x: number, z: number, dx: number, dz: number): number {
  const run = Math.sqrt(dx * dx + dz * dz);
  if (run < 1e-6) return 1;
  const g = (groundY(x + dx, z + dz) - groundY(x, z)) / run;
  const w = G.map.weather;
  const wet = w === 'rain' ? WET.rain : w === 'snow' ? WET.snow : DRY;
  const k = 1 - g * (g > 0 ? UP * wet.up : DOWN * wet.down);
  return k < MIN ? MIN : Math.min(k, MAX);
}

/** Slope factor for zombie row i heading along the unit vector (ux, uz). */
export const zombieSlope = (i: number, ux: number, uz: number): number =>
  slopeSpeed(Z.x[i], Z.z[i], ux * PROBE, uz * PROBE);

/** Walking speed of soldier s toward the unit vector (ux, uz): its type's speed, weather, cold and slope. */
export const soldierSpeed = (s: Soldier, ux: number, uz: number): number =>
  s.def.spd * soldierSpd() * coldSpeed(s.x, s.z) * slopeSpeed(s.x, s.z, ux * PROBE, uz * PROBE);
