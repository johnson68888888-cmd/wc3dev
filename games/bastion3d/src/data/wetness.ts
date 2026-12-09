// Wetness rules (wetness.ts): G.wet (0..1) rises under rain and snow and dries in clear and fog; wet buildings heat
// slower and smoke more when they burn.
import type { MapSpec } from './map.ts';

/** Per weather: G.wet change per second (positive wets, negative dries). Rain soaks fast, snow slowly. */
export const WET_RATE = {
  clear: -0.005,
  rain: 0.02,
  snow: 0.008,
  fog: -0.003,
} as const satisfies Record<MapSpec['weather'], number>;

/** G.snow (0..1) per second: `rise` in snow weather, `melt` otherwise; at full depth soldiers and zombies walk
 *  (1 - `slow`) as fast, except near a fire or when burning. */
export const SNOW_RULE = { rise: 0.01, melt: 0.02, slow: 0.4 } as const satisfies Record<string, number>;

/** At full wetness: building heat gain is cut by `heat` (× 1 - heat), smoke emission odds of burning buildings grow by
 *  `smoke` (× 1 + smoke). Stacks with WEATHER_SIM fireHeat. */
export const WET_RULE = { heat: 0.6, smoke: 1.5 } as const satisfies Record<string, number>;
