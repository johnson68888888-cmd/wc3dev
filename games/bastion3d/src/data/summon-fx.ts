// Looks of the frost knight's summons and aura (view only): rune circle, sky gate, rising ghouls, the blood round the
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

/** Full-growth metres sampled from the skinned Hover, Fly and Breath clips. The low wing is
 *  4.94 m below the pivot level, 5.50 m at maximum bank. The last 13.3 m of tail is narrow. */
export const WYRM_FLIGHT = {
  body: 5,
  roll: 0.18,
  rollLift: 3.4,
  margin: 0.45,
  wingX: 5.4,
  wingZ: 3.1,
  shoulder: 1.4,
  tailX: 1.9,
  tailZ: 13.4,
  tailLift: 4.25,
  pad: 0.8,
  blend: 4.5,
  descend: 3.6,
  gateGap: 1.25,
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

/** Blood light of Death Aura: deep, lit and hot colours. */
export const BLOOD_LIGHT = { deep: [0.1, 0, 0.003], lit: [0.46, 0.002, 0.008], hot: [1.25, 0.04, 0.04] } as const;

/** Death Aura, shown on the knight only: a blood sigil `r` wide under the feet with flames standing in it, dark blood
 *  left on the ground (one stain every `step` m walked), red mist, and `n` blood wisps circling the knight, whose
 *  trails keep `carry` of the knight's speed. */
export const AURA_FX = {
  fade: 0.5,
  r: 2,
  y: 0.07,
  /** flame rings [radius × r, height m] */
  flames: [
    [0.8, 1.2],
    [0.36, 0.9],
  ],
  /** the runes show while the knight is slower than this, m/s */
  still: 0.6,
  stain: { step: 0.55, r: [0.5, 0.85], off: 0.3, life: 2.4, y: 0.05, slope: 0.4 },
  mist: {
    rate: 14,
    high: 0.2,
    highY: [0.4, 1.1],
    ring: [0.4, 1.5],
    y: 0.12,
    out: 0.12,
    up: [0.15, 0.5],
    life: [0.9, 1.6],
    size: [0.4, 0.8],
  },
  wisps: {
    n: 4,
    carry: 0.88,
    r: 0.95,
    rBob: 0.1,
    lo: 0.2,
    hi: 1,
    turn: 2.8,
    bob: 1.1,
    rate: 110,
    life: 0.6,
    size: [0.06, 0.13],
    wave: [9, 0.07],
  },
  /** sparks of blood rising off the rim, per s */
  sparks: 12,
} as const;
