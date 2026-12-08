// Weather rules (MAP.weather): zombie and soldier walking speed and soldiers' / towers' sight; the look is
// data/weather.ts.
import type { MapSpec } from './map.ts';

/** Per weather: zombie speed ×, soldier speed ×, sight × (target range, stacks with night's). Clear is all 1. */
export const WEATHER_SIM = {
  clear: { zSpd: 1, sSpd: 1, sight: 1 },
  rain: { zSpd: 0.92, sSpd: 1, sight: 0.9 },
  snow: { zSpd: 0.85, sSpd: 0.92, sight: 1 },
  fog: { zSpd: 1, sSpd: 1, sight: 0.6 },
} as const satisfies Record<MapSpec['weather'], { zSpd: number; sSpd: number; sight: number }>;
