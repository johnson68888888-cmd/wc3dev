// Embers: a burning tree may throw one spark downwind that lands on a standing tree beyond its neighbours.
import { FIRE_EMBER } from '../data/fire.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { windAt } from '../weather/wind-sim.ts';
import { CELL, gBlock, gFire, N } from '../world/grid.ts';

/** Per-tick state set by prepareEmbers: ember odds per burning tree, and the wind direction. */
let odds = 0;
let dir = 0;

/** Reads the wind and weather for this fire tick. */
export function prepareEmbers(): void {
  const w = windAt(G.time);
  odds = FIRE_EMBER.odds * WEATHER_SIM[G.map.weather].fireSpread * w.amp;
  dir = w.dir;
}

/** The standing, unlit tree cell hit by the ember burning tree cell c throws this tick, or -1 (none thrown, or it
 *  landed elsewhere). The caller still applies water damping. */
export function emberTarget(c: number): number {
  if (!(SR.fire() < odds)) return -1;
  const dist = FIRE_EMBER.min + Math.floor(SR.fire() * (FIRE_EMBER.reach - FIRE_EMBER.min + 1));
  const a = dir + (SR.fire() * 2 - 1) * FIRE_EMBER.cone;
  const x = (c % N) + Math.round(Math.cos(a) * dist);
  const z = ((c / N) | 0) + Math.round(Math.sin(a) * dist);
  if (x < 0 || z < 0 || x >= N || z >= N) return -1;
  const t = z * N + x;
  return gBlock[t] === CELL.tree && gFire[t] === 0 ? t : -1;
}
