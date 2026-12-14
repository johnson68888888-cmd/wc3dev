// Cold nights: on a snow biome map or in snow weather, unburnt zombies slow down at night (derived, nothing saved).
import { COLD } from '../data/weather-sim.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';

const snowMap = (): boolean => G.map.biome === 'snow' || G.map.weather === 'snow';

/** Whether the map is cold now: night on a snow biome or in snow weather. */
export const isCold = (): boolean => G.night && snowMap();

/** Walking speed factor of zombie row i: COLD.zSpd when it is cold and the zombie is not burning, else 1. (The boss
 *  walks in boss.ts and never asks.) */
export const zColdSpeed = (i: number): number => (isCold() && !(Z.burn[i] > 0) ? COLD.zSpd : 1);
