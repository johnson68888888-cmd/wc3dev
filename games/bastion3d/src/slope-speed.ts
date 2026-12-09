// Walking speed factor from the ground's slope along the heading: slower uphill, a little faster downhill. No three /
// DOM.
import { SLOPE } from './data/game.ts';
import { MUD } from './data/mud.ts';
import { SNOW_RULE } from './data/wetness.ts';
import { WOUNDED } from './data/wounded.ts';
import { G, soldierSpd } from './game-state.ts';
import { groundY } from './heights.ts';
import type { Soldier } from './units.ts';
import { coldSpeed, isWarm, zColdSpeed } from './warmth.ts';
import { Z } from './zombies.ts';

const { probe: PROBE, up: UP, down: DOWN, min: MIN, max: MAX, wet: WET } = SLOPE;
const { rain: RAIN, snow: SNOW } = WET;
const MUD_SLOW = MUD.slow;

/** Mud speed factor: 1 - MUD.slow * G.wet outside the snow biome, else 1. */
export const mudSpeed = (): number => (G.map.biome === 'snow' ? 1 : 1 - MUD_SLOW * G.wet);

/** Snow depth factor 1 - SNOW_RULE.slow * G.snow; 1 within reach of a fire (it melts the snow there). */
export const snowSpeed = (x: number, z: number): number =>
  G.snow === 0 || isWarm(x, z) ? 1 : 1 - SNOW_RULE.slow * G.snow;

/**
 * Speed factor for a step from (x, z) by (dx, dz): rise over run of the ground height, 1 on the flat or a zero step;
 * rain / snow make climbs slower and descents barely faster (SLOPE.wet); wet non-snow ground scales it by MUD.
 */
export function slopeSpeed(x: number, z: number, dx: number, dz: number): number {
  const run = Math.sqrt(dx * dx + dz * dz);
  if (run < 1e-6) return mudSpeed();
  const g = (groundY(x + dx, z + dz) - groundY(x, z)) / run;
  const w = G.map.weather;
  const up = w === 'rain' ? UP * RAIN.up : w === 'snow' ? UP * SNOW.up : UP;
  const down = w === 'rain' ? DOWN * RAIN.down : w === 'snow' ? DOWN * SNOW.down : DOWN;
  const k = 1 - g * (g > 0 ? up : down);
  return (k < MIN ? MIN : Math.min(k, MAX)) * mudSpeed();
}

/** Snow depth factor of zombie row i: 1 while it burns. */
const zSnow = (i: number): number => (Z.burn[i] > 0 ? 1 : 1 - SNOW_RULE.slow * G.snow);

/**
 * Slope, mud, snow and cold factor for zombie row i heading along the unit vector (u[0], u[1]); written to u[2].
 * Alloc-free: this runs per zombie per step, and doubles passed to or returned from a call that isn't inlined are
 * boxed.
 */
export function zombieSlope(i: number, u: Float64Array): void {
  const dx = u[0] * PROBE;
  const dz = u[1] * PROBE;
  const run = Math.sqrt(dx * dx + dz * dz);
  if (run < 1e-6) {
    u[2] = mudSpeed() * zColdSpeed(i) * zSnow(i);
    return;
  }
  const x = Z.x[i];
  const z = Z.z[i];
  const g = (groundY(x + dx, z + dz) - groundY(x, z)) / run;
  const w = G.map.weather;
  const up = w === 'rain' ? UP * RAIN.up : w === 'snow' ? UP * SNOW.up : UP;
  const down = w === 'rain' ? DOWN * RAIN.down : w === 'snow' ? DOWN * SNOW.down : DOWN;
  const k = 1 - g * (g > 0 ? up : down);
  u[2] = (k < MIN ? MIN : Math.min(k, MAX)) * mudSpeed() * zColdSpeed(i) * zSnow(i);
}

/** Speed factor from hp: WOUNDED.spd below WOUNDED.below of max hp, else 1; the hero is exempt. */
export const woundedSpeed = (s: Soldier): number => (s.def.hero || s.hp >= WOUNDED.below * s.def.hp ? 1 : WOUNDED.spd);

/**
 * Walking speed of soldier s toward the unit vector (ux, uz): its type's speed, weather, cold, wounds, snow and slope.
 */
export const soldierSpeed = (s: Soldier, ux: number, uz: number): number =>
  s.def.spd *
  soldierSpd() *
  coldSpeed(s.x, s.z) *
  woundedSpeed(s) *
  snowSpeed(s.x, s.z) *
  slopeSpeed(s.x, s.z, ux * PROBE, uz * PROBE);
