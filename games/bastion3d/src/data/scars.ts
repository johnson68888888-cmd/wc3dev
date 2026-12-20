// What the Plague King's and the Mourning Father's blows leave in the ground and the air: colours, lives and caps.
type Rgb = readonly [number, number, number];

/** A kind of broken ground: `fade` s for glow, scar and liquid to fall to a third; colours are linear light;
 *  `warn` is the light of ground about to break, bright enough to read at battle zoom; `flare` the light that bursts
 *  from the freshest cracks at the moment of a great blow. */
export type SoilDef = { fade: Rgb; earth: Rgb; glow: Rgb; wet: Rgb; warn: Rgb; flare: Rgb };
export const SOILS = {
  /** rotten earth with bile standing in its cracks */
  bile: {
    fade: [1.5, 7.5, 5],
    earth: [0.058, 0.05, 0.032],
    glow: [0.088, 0.096, 0.012],
    wet: [0.036, 0.042, 0.009],
    warn: [0.3, 0.205, 0.014],
    flare: [1.02, 1.22, 0.09],
  },
  /** ground the soul has been torn out of: grey, cold, cracked */
  barren: {
    fade: [1.2, 8.5, 1],
    earth: [0.052, 0.047, 0.056],
    glow: [0.17, 0.045, 0.48],
    wet: [0.03, 0.01, 0.06],
    warn: [0.26, 0.075, 0.68],
    flare: [0.95, 0.3, 2.6],
  },
  /** blood soaking in and drying brown */
  gore: {
    fade: [0.9, 7.5, 6],
    earth: [0.05, 0.024, 0.018],
    glow: [0.5, 0.016, 0.014],
    wet: [0.06, 0.003, 0.004],
    warn: [0.6, 0.022, 0.016],
    flare: [1.6, 0.06, 0.04],
  },
} as const satisfies Record<string, SoilDef>;

/** Colours of things in the air, as they look in daylight. */
export const AIR = {
  earth: [0.2, 0.158, 0.112],
  ash: [0.15, 0.14, 0.155],
  fume: [0.115, 0.14, 0.052],
  bile: [0.06, 0.063, 0.018],
  blood: [0.07, 0.004, 0.005],
  gore: [0.13, 0.03, 0.026],
  soul: [0.105, 0.08, 0.215],
  shade: [0.12, 0.085, 0.19],
} as const satisfies Record<string, Rgb>;

/** Most pieces of each kind on screen at once. */
export const SCAR_CAP = {
  dust: 260,
  mist: 130,
  wisp: 130,
  drop: 620,
  splash: 130,
  halo: 64,
  rock: 460,
  bone: 120,
} as const;

/** The jolt of each of the king's blows: seconds of hitstop, camera shake, light thrown on everything near. */
export const KING_JOLT = {
  slam: { stop: 0.06, shake: 0, power: 55, high: 1.8, color: 0xc4e03c },
  echo: { stop: 0.035, shake: 0.5, power: 42, high: 1.6, color: 0xc4e03c },
  nova: { stop: 0.08, shake: 1, power: 90, high: 3, color: 0xab4dff },
} as const;

/** Breath rolling out of the roaring king: a puff every `gap` s lives `life` s; `max` are remembered. */
export const REEK = { gap: 0.055, life: 1.5, max: 30 } as const;

/** Seconds a blow's pieces stay; the ground keeps its own time (`SOILS.fade`). */
export const SCAR_LIFE = { slam: 3.3, echo: 2.9, nova: 3.4, verse: 2.9 } as const;
/** The charging king tears the ground every `gap` m; `max` places are remembered for `life` s. */
export const FURROW = { gap: 0.62, max: 28, life: 1.9 } as const;
