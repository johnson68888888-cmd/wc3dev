// Weather rules (MAP.weather): zombie and soldier walking speed, soldiers' / towers' sight, and how fast fire spreads
// and how long trees burn; the look is data/weather.ts.
import type { MapSpec } from './map.ts';

interface WeatherSim {
  zSpd: number;
  sSpd: number;
  sight: number;
  zSee: number;
  fireSpread: number;
  fireBurn: number;
  fireHeat: number;
}

/** Per weather: zombie speed ×, soldier speed ×, sight × (target range, stacks with night's), zombie sight × (wake and
 *  chase radius to soldiers), fire spread odds ×, tree burn time ×, building heat gain ×. Clear is all 1. */
export const WEATHER_SIM = {
  clear: { zSpd: 1, sSpd: 1, sight: 1, zSee: 1, fireSpread: 1, fireBurn: 1, fireHeat: 1 },
  rain: { zSpd: 0.92, sSpd: 1, sight: 0.9, zSee: 0.85, fireSpread: 0.35, fireBurn: 0.5, fireHeat: 0.5 },
  snow: { zSpd: 0.85, sSpd: 0.92, sight: 1, zSee: 0.9, fireSpread: 0.5, fireBurn: 0.7, fireHeat: 1 },
  fog: { zSpd: 1, sSpd: 1, sight: 0.6, zSee: 0.6, fireSpread: 1, fireBurn: 1, fireHeat: 1 },
} as const satisfies Record<MapSpec['weather'], WeatherSim>;

/** Snow biome or snow weather at night: soldiers walk `spd` × unless within `warmR` m of a warm source (a lit
 *  building, a burning cell); zombies walk `zSpd` × unless burning (the boss is exempt). A wet soldier loses `wet` ×
 *  G.wet more (floored at `min`); one soaked to `wetAt` is cold by day on snow too. */
export const COLD = { spd: 0.9, warmR: 6, zSpd: 0.85, wet: 0.15, wetAt: 0.5, min: 0.7 } as const;
