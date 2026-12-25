// Horde building growth, motion, particle and ruin settings. View only.
import { HORDE_TABLE } from './horde-buildings.ts';

export type HordeKey = keyof typeof HORDE_TABLE;
export const HORDE_KEYS = Object.keys(HORDE_TABLE) as HordeKey[];
export const HORDE_ART = {
  bud: 0.28,
  vent: [0.18, 3.23, 0.12],
  pulse: 4.8,
  swell: 0.045,
  mist: { rate: 7, speed: [1.4, 2.3], jitter: 0.46, life: [1.3, 2.2], size: [0.64, 1.1] },
  tip: [-0.207, 2.234, -0.149],
  collapse: 0.56,
  flash: { sparks: [0, 9, 2.4], flash: [0, 12] },
  // Bodies of a fallen building: perM per m of width (at least min) within width x spread, shrinking away over the
  // last fade of their life; at most max on the map.
  corpse: {
    max: 120,
    perM: 1.6,
    min: 4,
    spread: 0.36,
    lift: 0.2,
    scale: [0.78, 1.05],
    tint: [0.77, 0.48, 0.44],
    sink: 0.35,
    fade: 0.25,
  },
} as const;
