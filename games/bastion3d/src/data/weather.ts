// Biome and weather look (view only): snow cover, frosted trees and grass, rain and snow fall, fog and wet ground.
import type { FallLook } from '@wc3dev/render';

/** Snow biome: ground turns `ground` RGB where it is flat (normal y from `flat[0]` to `flat[1]`), less on worn
 *  ground (× 1 - `wear`) and roads (× 1 - `road`), patchy by `patch`; roughness `rough`; tree tops and grass mix
 *  `trees` / `grass` of the way to `frost`. */
export const SNOW_LOOK = {
  ground: [0.78, 0.82, 0.9],
  flat: [0.55, 0.85],
  wear: 0.75,
  road: 0.6,
  patch: 0.35,
  rough: 0.75,
  frost: [0.82, 0.86, 0.92],
  trees: 0.55,
  grass: 0.7,
} as const;

/** Rain: fast streaks (the ground gets wet: WET). */
const RAIN: FallLook = {
  n: 9000,
  box: [70, 30, 70],
  speed: 22,
  size: [0.025, 0.9],
  color: [0.55, 0.62, 0.72],
  opacity: 0.35,
  wind: [2, 1],
};
/** Snowfall: slow, drifting flakes. */
const SNOWFALL: FallLook = {
  n: 7000,
  box: [70, 30, 70],
  speed: 1.6,
  size: [0.14, 0.14],
  color: [0.9, 0.93, 1],
  opacity: 0.8,
  sway: 0.6,
  wind: [0.6, 0.3],
  round: true,
};
/** Per weather: the fall (if any), fog density × `fog`, fog height falloff × `fogFalloff` (lower = mist climbs higher),
 *  ground wetness 0..1. */
export const WEATHER_LOOK = {
  clear: { fall: null, fog: 1, fogFalloff: 1, wet: 0 },
  rain: { fall: RAIN, fog: 1.6, fogFalloff: 0.8, wet: 1 },
  snow: { fall: SNOWFALL, fog: 1.5, fogFalloff: 0.8, wet: 0 },
  fog: { fall: null, fog: 2.4, fogFalloff: 0.5, wet: 0.3 },
} as const satisfies Record<string, { fall: FallLook | null; fog: number; fogFalloff: number; wet: number }>;
/** Lightning while it rains: a strike every `gap[0]`..`gap[1]` s (seeded), `dist` m away (thunder follows at the speed
 *  of sound); the flash is a pool light `h` m above the camera target, `power` at the nearest strike and `far` of
 *  that at the farthest, fading at `decay` per s, with a second flicker `flicker` s after the first. */
export const STORM = {
  gap: [6, 22],
  dist: [300, 3000],
  h: 45,
  power: 9000,
  far: 0.4,
  decay: 22,
  flicker: 0.1,
  color: 0xc8d8ff,
  range: 200,
} as const;
/** Wet ground: darker × `dark`, roughness × `rough`, never below `minRough` (smoother ground mirrors the moon as a
 *  glaring spot). */
export const WET = { dark: 0.7, rough: 0.8, minRough: 0.5 } as const;
/** Wet units in rain (lit LODs only): colour × `dark`, roughness × `rough`, scaled by uWet. */
export const WET_UNIT = { dark: 0.82, rough: 0.7 } as const;
/** Day look (the stage's lights retinted while not G.night): a pale overcast sun instead of blue moonlight, a
 *  warmer, brighter fill, and a grey-blue fog; × `light` on the sun and fill. Night eases from these to STAGE's
 *  moonlit colours, then dims by NIGHT_LOOK. */
export const DAY_LOOK = {
  sun: [1.0, 0.9, 0.76],
  light: 1.25,
  hemiSky: [0.52, 0.55, 0.6],
  hemiGround: [0.12, 0.1, 0.07],
  fogColor: [0.075, 0.085, 0.1],
} as const;
/** Night (data/night.ts) look, eased in and out at `rate` per s: lights × moon / fill, fog density × fog, fog and
 *  sky tint toward fogColor (linear RGB). Items on the ground glint: `glint.n` sparks every `glint.every` s,
 *  only for drops within `glint.seenR` m of the view and at most `glint.cap` per tick. */
export const NIGHT_LOOK = {
  rate: 0.6,
  moon: 0.38,
  fill: 0.44,
  fog: 1.05,
  fogColor: [0.015, 0.023, 0.04],
  glint: { every: 0.3, n: 3, spd: 1.6, y: 0.9, seenR: 3, cap: 24 },
} as const;

/** Wind (view only, wind-state.ts; the direction is the sim wind's, data/fire.ts WIND_SIM): strength 0..1 wanders over
 * `base` (re-rolled every `baseEvery` s, eased at `baseEase`/s)
 *  plus gusts: every `gap` s one of height `gust` that rises at `attack`/s and falls at `decay`/s. `speed` = m/s at
 *  strength 1 (smoke and ember drift). Per weather: rain is the storm. */
export const WIND_STATE = {
  baseEvery: [10, 25],
  baseEase: 0.15,
  attack: 2.5,
  decay: 0.7,
  speed: 6,
  weather: {
    clear: { base: [0.1, 0.4], gust: [0.1, 0.35], gap: [8, 20] },
    rain: { base: [0.4, 0.7], gust: [0.3, 0.6], gap: [3, 9] },
    snow: { base: [0.15, 0.4], gust: [0.1, 0.3], gap: [8, 20] },
    fog: { base: [0.05, 0.2], gust: [0.05, 0.15], gap: [10, 25] },
  },
} as const satisfies {
  baseEvery: readonly [number, number];
  baseEase: number;
  attack: number;
  decay: number;
  speed: number;
  weather: Record<keyof typeof WEATHER_LOOK, WindMood>;
};
export interface WindMood {
  readonly base: readonly [number, number];
  readonly gust: readonly [number, number];
  readonly gap: readonly [number, number];
}

/** Fire crackle level (fire-sound.ts): each burning cell adds `perCell` × its distance weight (1 at the look-at point,
 *  0 at SOUND_SPATIAL.range); the sum saturates towards 1. */
export const FIRE_SOUND = { perCell: 0.12 } as const;
