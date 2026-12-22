// Hero skill looks for the fire rain, shafts of sunlight and the iron guard's lasting wards.
// Colours are linear and may exceed 1 (bloom); times in s, sizes in m.

/** Fire rain: `rate` meteors / s per zone of radius 4 (× area), falling from `height` m at `speed` m/s, slanted by
 *  `slant` (horizontal per vertical m). A meteor streak is `len` × `w`; impacts throw sparks [n, spd] and embers,
 *  puff dust, flash with odds `flashOdds`. */
export const FLARE_FX = {
  pool: 96,
  rate: 16,
  volley: 6,
  height: [14, 20],
  speed: 30,
  slant: 0.45,
  len: 4,
  w: 0.55,
  head: [2.1, 0.65, 0.19],
  tail: [1.57, 0.12, 0.015],
  sparks: [7, 5],
  embers: 3,
  dust: [2, 1.2, 0.5, 0.8],
  flashOdds: 0.18,
  flash: [0.8, 9],
  /** camera shake per impact in view (they overlap into a rumble) */
  shake: 0.035,
  emberJet: { speed: [1.5, 3.5], jitter: 0.8, life: [1.2, 2.6], size: [0.04, 0.09] },
} as const;

/** Dawn: a narrow shaft between the wings with pools of light under the falling feathers. */
export const DAWN_FX = {
  pillar: { life: 1.27, h: 17, r0: 0.47, r1: 1.46, rise: 0.14, color: [1.53, 0.95, 0.47] },
  core: { r0: 0.2, r1: 0.57 },
  disc: { life: 2.4, grow: 0.22, y: 0.15, color: [1.15, 0.69, 0.18] },
  motes: 90,
  moteJet: { speed: [2.5, 6], jitter: 1.2, life: [1.2, 2.4], size: [0.06, 0.14] },
  flash: [4, 51],
} as const;

/** The iron guard's 修补光环: every `every` s, `n` sparks `y` m over each damaged building in reach. */
export const GUARD_FX = {
  mend: { every: 0.6, y: 1.2, n: 3, spd: 1.4 },
} as const;
