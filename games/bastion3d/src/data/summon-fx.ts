// Looks of the frost knight's summons and aura (view only): rune circle, sky gate, rising ghouls, the cold around the
// hero. Times in s, sizes in m, colours linear (may exceed 1: bloom).

/** Cold light of the spells: deep, lit and hot colours, and the flash light's colour. */
export const FROST_LIGHT = {
  deep: [0.04, 0.26, 0.72],
  lit: [0.16, 0.72, 1.35],
  hot: [0.75, 1.5, 1.95],
  soulful: [0.1, 0.85, 0.95],
  flash: 0x6fc4ff,
} as const;

/** Raise Ghouls. The circle under the knight is `r` wide and lives `life`; a second charge within `again` s is the
 *  same cast. `walls`: rune rings that climb from the ground at the release [radius, height, climb m/s, life]. Every
 *  ghoul has its own small circle; it climbs out from `from` s after the cast for `time` s, `depth` m deep. */
export const SUMMON_FX = {
  r: 3.3,
  y: 0.12,
  life: 2.8,
  again: 1.2,
  charge: { r: 0.85, h: 0.55, climb: 0.35, life: 0.9 },
  walls: [
    [0.9, 0.5, 1.35, 1.5],
    [1.35, 0.42, 0.8, 1.7],
  ],
  flash: [1.2, 30],
  souls: 26,
  ghoul: { r: 1.15, life: 2, beamR: 0.5, beamH: 2.4, beamLife: 1.15, dust: 9, souls: 9 },
  rise: { from: 0.3, time: 0.7, depth: 2.1 },
} as const;

/** Summon Frost Wyrm: a gate tears open in the sky behind the knight (as the camera sees it), at `h` × the camera's
 *  distance up (within `hMin`..`hMax`), `r` × that distance wide (within `rMin`..`rMax`). Bolts strike the ground
 *  around the knight: `first` at once, then `more` every `gap` s. The dragon comes out from `from` s after the cast. */
export const GATE_FX = {
  life: 3.6,
  h: 0.2,
  hMin: 4.4,
  hMax: 10,
  r: 0.155,
  rMin: 2.6,
  rMax: 6.5,
  back: 0.55,
  ground: 2.3,
  beam: { r: 0.8, life: 1.3 },
  bolts: { first: 4, more: 7, gap: 0.14, w: 1.5, ring: [1.6, 4.6], life: 0.34, frost: 0.9, shards: 5 },
  snow: 18,
  flash: [2.2, 46],
  from: 0.25,
  /** s over which the arrived dragon turns from the camera to its own heading */
  turn: 0.9,
} as const;

/** Death Aura, shown on the knight only: frost patches left on the ground (one every `step` m walked or `every` s
 *  standing), cold mist off the feet, and `n` soul lights circling a point that trails the knight (`lag` 1/s). */
export const AURA_FX = {
  fade: 0.4,
  patch: { step: 0.5, every: 0.55, r: [0.62, 0.98], off: 0.22, life: 2.6, y: 0.05 },
  mist: {
    rate: 16,
    high: 0.3,
    highY: [0.5, 1.4],
    ring: [0.2, 0.55],
    y: 0.12,
    out: 0.32,
    up: [0.12, 0.4],
    life: [1.1, 1.9],
    size: [0.5, 0.95],
  },
  souls: {
    n: 3,
    lag: 16,
    r: 0.7,
    rBob: 0.12,
    lo: 0.2,
    hi: 1.7,
    turn: 2.4,
    bob: 0.9,
    rate: 110,
    life: 0.5,
    size: [0.07, 0.17],
    wave: [9, 0.07],
  },
} as const;
