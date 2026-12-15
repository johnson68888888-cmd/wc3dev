// Horde building surfaces (linear RGB), growth, motion, particle and ruin settings. View only.
import { HORDE_TABLE } from './horde-buildings.ts';

export type HordeKey = keyof typeof HORDE_TABLE;
export const HORDE_KEYS = Object.keys(HORDE_TABLE) as HordeKey[];
/** Kit names double as layer names. The last two layers only show during construction. */
export const TISSUE = {
  flesh: [0.112, 0.017, 0.025],
  sinew: [0.209, 0.039, 0.038],
  rot: [0.063, 0.021, 0.037],
  maw: [0.016, 0.003, 0.009],
  ivory: [0.69, 0.47, 0.26],
  egg: [0.32, 0.092, 0.075],
  blood: [0.105, 0.007, 0.018],
  bubble: [0.25, 0.023, 0.041],
  membrane: [0.143, 0.025, 0.041],
  cord: [0.126, 0.018, 0.034],
} as const;
export const TISSUE_NAMES = Object.keys(TISSUE) as (keyof typeof TISSUE)[];

export const HORDE_ART = {
  growth: 'cocoonScale',
  bud: 0.28,
  cocoonHeight: 0.89,
  vent: [0.18, 4.14, 0.12],
  pulse: 4.8,
  swell: 0.045,
  rim: [0.245, 0.084, 0.066],
  breath: 1.65,
  expand: 0.029,
  boil: 4.3,
  rise: 0.19,
  mist: { rate: 7, speed: [1.4, 2.3], jitter: 0.46, life: [1.3, 2.2], size: [0.64, 1.1] },
  tip: [0.73, HORDE_TABLE.spike.h, -0.16],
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
