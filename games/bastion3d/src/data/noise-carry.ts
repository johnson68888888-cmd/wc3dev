// How far noise carries (noise.ts noiseAt): × on the noise radius per weather (clear = 1) and at night; they multiply.
import type { MapSpec } from './map.ts';

export const NOISE_CARRY = {
  rain: 0.7,
  snow: 0.6,
  fog: 0.9,
  night: 1.25,
} as const satisfies Record<Exclude<MapSpec['weather'], 'clear'> | 'night', number>;

/** Night construction knocks: `loud` × noise radius, once per 1/`steps` of progress (daytime builds are silent). */
export const BUILD_NOISE = { loud: 0.8, steps: 10 } as const;
