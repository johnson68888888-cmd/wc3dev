// Hero skill looks (view only): pierce arrow streak, fire rain meteors and burning ground, dawn pillar and sun disc.
// Colours are linear and may exceed 1 (bloom); times in s, sizes in m.

/** Pierce: a bolt flies the line in `flight` s, its glowing trail `trail` m long, the line fades over `fade` s.
 *  `y` above the ground at the hero; `w` the streak width; sparks every `sparkStep` m behind the bolt. */
export const PIERCE_FX = {
  pool: 4,
  flight: 0.24,
  fade: 0.55,
  trail: 9,
  y: 1.3,
  w: 1.4,
  core: [4, 3.6, 2.6],
  edge: [0.35, 0.8, 2.2],
  sparkStep: 1.6,
  sparks: [5, 3.5],
  dust: [2, 0.8, 0.5, 0.6],
  endFlash: [1, 22],
  endRing: 2.4,
  /** camera shake at the end of the line when it is in view */
  endShake: 0.12,
} as const;

/** Fire rain: `rate` meteors / s per zone of radius 4 (× area), falling from `height` m at `speed` m/s, slanted by
 *  `slant` (horizontal per vertical m). A meteor streak is `len` × `w`; impacts throw sparks [n, spd] and embers,
 *  puff dust, flash with odds `flashOdds`. Burning ground: `flames` flames per zone of radius 4, scale [min, max]. */
export const FLARE_FX = {
  pool: 96,
  rate: 16,
  volley: 6,
  height: [14, 20],
  speed: 30,
  slant: 0.45,
  len: 4,
  w: 0.55,
  head: [5, 3.2, 1.4],
  tail: [1.6, 0.25, 0.04],
  sparks: [7, 5],
  embers: 3,
  dust: [2, 1.2, 0.5, 0.8],
  flashOdds: 0.18,
  flash: [0.8, 9],
  ring: 1.2,
  /** camera shake per impact in view (they overlap into a rumble) */
  shake: 0.035,
  ground: { pool: 6, y: 0.12, hot: [2.0, 0.55, 0.08], deep: [0.5, 0.07, 0.01], fadeIn: 0.08, fadeOut: 0.82 },
  flames: 9,
  flameS: [0.9, 1.8],
  emberJet: { speed: [1.5, 3.5], jitter: 0.8, life: [1.2, 2.6], size: [0.04, 0.09] },
  emberOdds: 0.35,
} as const;

/** Dawn: a light pillar (radius r0 → r1, `h` tall, rising in `rise` of its life) with a thin bright core, a sun
 *  disc racing out to the skill radius in `grow` of its life with rays and a rune ring, motes rising over it. */
export const DAWN_FX = {
  pillar: { life: 1.8, h: 40, r0: 1.6, r1: 4.5, rise: 0.12, color: [3.2, 2.5, 1.3] },
  core: { r0: 0.4, r1: 1.1 },
  disc: { life: 2.4, grow: 0.22, y: 0.15, color: [2.2, 1.5, 0.55], rays: 28 },
  motes: 90,
  moteJet: { speed: [2.5, 6], jitter: 1.2, life: [1.2, 2.4], size: [0.06, 0.14] },
  flash: [4, 90],
} as const;

/** Iron guard: while 盾墙 holds, a ward dome (`r` wide, `h` tall) round the hero with a bright rim and rising bands;
 *  while 不屈 holds, a golden ring `r` wide on the ground turning at `spin` rad/s; both ease in and out over `ease` s.
 *  修补光环: every `every` s, `n` sparks `y` m above each damaged building it reaches. */
export const GUARD_FX = {
  ward: { r: 1.25, h: 1.25, color: [0.45, 0.85, 1.7], bands: 14, ease: 0.3 },
  aura: { r: 2.4, y: 0.12, color: [2.2, 1.5, 0.45], rays: 16, spin: 0.8, ease: 0.3 },
  mend: { every: 0.6, y: 1.2, n: 3, spd: 1.4 },
} as const;
