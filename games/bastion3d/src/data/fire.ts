// Fire spread rules (fire-spread.ts): burning ground lights the trees around it; weather factors are in weather-sim.ts.

import type { BuildingKey } from './buildings.ts';

/** The fire advances every `tick` s. Each burning cell lights each standing tree among its 8 neighbours with odds
 *  `spread` per s (× weather); a lit tree burns `burn` s (× weather), then is felled; ground under a flare patch keeps
 *  burning `ground` s after the patch last covered it. */
export const FIRE = {
  tick: 0.25,
  spread: 0.05,
  burn: 6,
  ground: 1,
  wind: 0.8,
  /** Ignition odds × per adjacent water cell (of a tree's 8 neighbours), floored at `waterMin`; burning ground
   *  beside water burns out after half the ticks. */
  waterDamp: 0.5,
  waterMin: 0.1,
} as const satisfies Record<string, number>;

/** Burn-through (building-fire.ts): a burning wooden building of these keys keeps losing `dps` hp per s below the
 *  BLD_RULES.ignite floor until it falls (houses release zombies, walls open the flow field). Stone never burns
 *  through (data/material.ts), whatever is listed. */
export const FIRE_THROUGH = {
  wall: { dps: 4 },
  house: { dps: 6 },
} as const satisfies Partial<Record<BuildingKey, { dps: number }>>;

/** Embers (fire-embers.ts): each fire tick a burning tree throws one with odds `odds` × weather spread × wind
 *  strength, landing `min`..`reach` cells away within `cone` rad of the wind direction. */
export const FIRE_EMBER = { odds: 0.15, min: 3, reach: 8, cone: 0.25 } as const satisfies Record<string, number>;

/** Sim wind (wind-sim.ts), a pure function of map seed, weather and time. Direction = seeded start + two slow sines
 *  (`period` s, `swing` rad); strength = per-weather `base` + `gust` × two sines of `gustPeriod` s, clamped to 0..1.
 *  Fire spread odds toward a neighbour × (1 + FIRE.wind × strength × cos(angle to the wind)). */
export const WIND_SIM = {
  turn: [
    { period: 410, swing: 1.6 },
    { period: 130, swing: 0.5 },
  ],
  gustPeriod: [47, 13],
  weather: {
    clear: { base: 0.5, gust: 0.45 },
    rain: { base: 0.15, gust: 0.1 },
    snow: { base: 0.3, gust: 0.2 },
    fog: { base: 0.1, gust: 0.1 },
  },
} as const;

/** Flames on burning trees (tree-fire-view.ts): `size` flame scale, `y` m above the ground. */
export const FIRE_VIEW = { size: 1.4, y: 0.6 } as const satisfies Record<string, number>;
