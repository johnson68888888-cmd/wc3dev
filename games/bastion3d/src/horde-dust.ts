// Horde dust rules (pure): how likely a running zombie kicks up a puff and how big. zombie-view.ts emits them.

import { HORDE_DUST as HD } from './data/horde-dust.ts';
import type { MapSpec } from './data/map.ts';

/** Weather that decides dust: snow biomes count as snow whatever the sky says. */
export function dustWeather(biome: MapSpec['biome'], weather: MapSpec['weather']): MapSpec['weather'] | 'snow' {
  return biome === 'snow' ? 'snow' : weather;
}

/** Chance of a puff per visit: 0 on wet or snowy ground or below `minSpd`, rising with speed (m/s) and body radius. */
export function dustChance(speed: number, weather: MapSpec['weather'] | 'snow', rad: number): number {
  if (weather === 'rain' || weather === 'snow' || speed <= HD.minSpd) return 0;
  return Math.min(1, HD.chance * (speed - HD.minSpd) * (rad / HD.radRef));
}

/** Puff size for body radius `rad`. */
export function dustSize(rad: number): number {
  return HD.size * Math.sqrt(rad / HD.radRef);
}
