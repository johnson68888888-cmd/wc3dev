// Walking speed factor from the ground's slope along the heading: slower uphill, faster downhill; snow chills zombies;
// a hand-made map's swamp and flood zones slow everyone wading through.
import { SLOPE } from '../data/game.ts';
import { ARMY_BUFF } from '../data/items.ts';
import { SKILL } from '../data/skills.ts';
import { SNOW_RULE } from '../data/wetness.ts';
import { deathAuraSpeed } from '../heroes/lich-skills.ts';
import { zoneSpeed } from '../scenario/layer-gen.ts';
import { G, soldierSpd } from '../sim/game-state.ts';
import { drainedSpeed } from '../units/ailments.ts';
import type { Soldier } from '../units/units.ts';
import { zColdSpeed } from '../weather/warmth.ts';
import { Z } from '../zombies/zombies.ts';
import { groundY, RELIEF_SPAN } from './heights.ts';

const { probe: PROBE, up: UP, down: DOWN, min: MIN, max: MAX, wet: WET } = SLOPE;
const { rain: RAIN, snow: SNOW } = WET;

/** slopeSpeed's input, from (x, z) by (dx, dz): a typed array, so that no double crosses the call. */
export const CLIMB = new Float64Array(4);
/**
 * Speed factor for the step in CLIMB: rise over run of the ground height, 1 on the flat or a zero step;
 * rain / snow make climbs slower and descents barely faster (SLOPE.wet).
 */
export function slopeSpeed(): number {
  if (RELIEF_SPAN.hi === RELIEF_SPAN.lo) return 1;
  const x = CLIMB[0];
  const z = CLIMB[1];
  const dx = CLIMB[2];
  const dz = CLIMB[3];
  const run = Math.sqrt(dx * dx + dz * dz);
  if (run < 1e-6) return 1;
  const g = (groundY(x + dx, z + dz) - groundY(x, z)) / run;
  const w = G.map.weather;
  const up = w === 'rain' ? UP * RAIN.up : w === 'snow' ? UP * SNOW.up : UP;
  const down = w === 'rain' ? DOWN * RAIN.down : w === 'snow' ? DOWN * SNOW.down : DOWN;
  const k = 1 - g * (g > 0 ? up : down);
  return k < MIN ? MIN : Math.min(k, MAX);
}

/** Snow depth factor of zombie row i: 1 while it burns. */
const zSnow = (i: number): number => (Z.burn[i] > 0 ? 1 : 1 - SNOW_RULE.slow * G.snow);

/**
 * Slope, snow and cold factor for zombie row i heading along the unit vector (u[0], u[1]); written to u[2].
 * Alloc-free: this runs per zombie per step, and doubles passed to or returned from a call that isn't inlined are
 * boxed.
 */
export function zombieSlope(i: number, u: Float64Array): void {
  const dx = u[0] * PROBE;
  const dz = u[1] * PROBE;
  const run = Math.sqrt(dx * dx + dz * dz);
  const x = Z.x[i];
  const z = Z.z[i];
  const zone = G.scn.zones ? zoneSpeed(x, z, G.scn.zones, true) : 1;
  if (RELIEF_SPAN.hi === RELIEF_SPAN.lo || run < 1e-6) {
    u[2] = zColdSpeed(i) * zSnow(i) * zone;
    return;
  }
  const g = (groundY(x + dx, z + dz) - groundY(x, z)) / run;
  const w = G.map.weather;
  const up = w === 'rain' ? UP * RAIN.up : w === 'snow' ? UP * SNOW.up : UP;
  const down = w === 'rain' ? DOWN * RAIN.down : w === 'snow' ? DOWN * SNOW.down : DOWN;
  const k = 1 - g * (g > 0 ? up : down);
  u[2] = (k < MIN ? MIN : Math.min(k, MAX)) * zColdSpeed(i) * zSnow(i) * zone;
}

/** Haste rune or scroll walking factor while it runs. */
export const runeSpdMul = (): number => (G.buffs.haste > 0 ? ARMY_BUFF.hasteSpd : 1);

/** Soldier s's walking factor on flat ground: weather, the death aura, haste, the hero's skills. */
export function soldierSpeedMul(s: Soldier): number {
  let mul = soldierSpd() * deathAuraSpeed(s) * drainedSpeed(s) * runeSpdMul();
  if (G.scn.zones) mul *= zoneSpeed(s.x, s.z, G.scn.zones, false);
  if (s.def.hero) {
    if (G.hero.st.windwalk > 0) mul *= SKILL.windwalk.spd;
    if (G.hero.st.bladestorm > 0) mul *= SKILL.bladestorm.spd;
  }
  return mul;
}

/** Walking speed of soldier s toward the unit vector (ux, uz): its flat-ground factor and the slope. */
export function soldierSpeed(s: Soldier, ux: number, uz: number): number {
  CLIMB[0] = s.x;
  CLIMB[1] = s.z;
  CLIMB[2] = ux * PROBE;
  CLIMB[3] = uz * PROBE;
  return s.def.spd * soldierSpeedMul(s) * slopeSpeed();
}
