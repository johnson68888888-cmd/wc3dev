// Terrain look (view only): ground grid, hills, ground shading, forest cells, wind, grass, roads, decorative rocks.
import type { FieldGrid, Hills } from '@wc3dev/procgeo';

/** Terrain grid (procgeo heightField), m: one vertex per cell corner over the map and `inner` m past its edge
 *  (cliffs are one cell wide), coarsening over the hills out to `out` m past it; the hills sink into the sea over
 *  `seaFade` m past its shore. */
export const GROUND = { out: 144, inner: 4, step: 1, outerStep: 4, seaFade: 24 } as const;
/** The terrain grid around a map of half-size `half`. */
export const groundGrid = (half: number): FieldGrid => ({
  half: half + GROUND.out,
  inner: half + GROUND.inner,
  step: GROUND.step,
  outerStep: GROUND.outerStep,
});
/** Terrain relief (procgeo hillsH, square edge distance), m: hills rise from `from` m past the map edge, full
 *  height `full` m past it. */
const HILLS = { bump: 0.06, bumpK: 0.4, bumpOct: 2, from: 4, full: 74, hillK: 0.02, amp: 14, base: 7 } as const;
/** The relief around a map of half-size `half`. */
export const hillsFor = (half: number): Hills => ({ ...HILLS, from: half + HILLS.from, full: half + HILLS.full });
/** Ground shading: territory tint (× `tint` + `lift`) and border line colour; colour × `wet` from `wetFrom` m down to
 *  `wetTo`. */
export const GROUND_LOOK = {
  tint: [0.75, 1, 1.45],
  lift: [0, 0.012, 0.03],
  line: [0.25, 0.6, 1.4],
  wet: 0.5,
  wetFrom: -0.15,
  wetTo: -0.6,
} as const;

/** Rock on the cliffs, from faces whose normal's y is under `steep[0]` (fully under `steep[1]`); ramps and river
 *  banks stay ground. `length`: metres of wall one tile covers (tools/cliff-tile.mjs prints it per metre of height);
 *  `edge`: metres at the lip and foot over which the ground gives way to rock; `lean`: up part of the wall's normal
 *  per part outward; `facet`: share of the true face in it, `flatten` in the choice of the side the tile is laid from;
 *  `tall`: a smoothed normal whose y is under `tall[1]` belongs to a wall two steps high; `bump`: relief strength;
 *  `gain`: brightness (of sqrt(albedo)). */
export const CLIFF_LOOK = {
  steep: [0.55, 0.5],
  length: 13.4,
  edge: 0.3,
  lean: 0.42,
  facet: 0.4,
  flatten: 2,
  tall: [0.56, 0.44],
  bump: 1.1,
  gain: 1.15,
  rough: 0.7,
} as const;

/** Terrain brightness by minimap FOG_SHADE: in sight, explored but out of sight, never seen. */
export const FOG_LIGHT = { none: 1, dim: 0.5, dark: 0.04 } as const;

export const FOREST_CELLS = {
  /** Cell edge, m: each cell is culled on its own in the main and shadow passes. */
  cell: 26,
  /** Cells beyond farthestAt are drawn together in squares of this edge, m (a multiple of `cell`). */
  farCell: 104,
  /** Cell edge for the coarse shadow-only casters, m: small, as trees whose shadow misses the view fill the shadow map
   *  for nothing (opening view: 80 m 3.8 ms a frame, 27 m 2.9 ms; 16 m no faster, more draws). */
  shadowCell: 80 / 3,
  /** The same for the sparse dead trees (a few per cell would cost a shadow draw call each), m. */
  deadShadowCell: 60,
  /** They pick their level in whole squares of this edge, m. */
  shadowLevel: 80,
  deadShadowLevel: 120,
  /** Cell edge for the distant ring outside the map (always coarse and unshadowed), m. */
  ringCell: 60,
  /** Eye distance (to the cell's bounds), m, beyond which trees use the coarse LOD. */
  farAt: 45,
  /** Beyond this eye distance, m, visible pines and dead trees use the flat proxy (the shadow geometry). */
  farthestAt: 80,
  /** Eye distance, m, beyond which the shadow-only casters are dropped. */
  shadowFarAt: 90,
  /** Distant ring outside the map: tries per m of map half-size, radius band from ringMin m past the map edge,
   *  ringSpan m wide, stretched × ringStretch (corners fill), trees kept ringMargin m past the map edge and
   *  ringShore m from the sea, scale ringScale + [0, ringScaleRange). */
  ringTries: 27,
  ringMin: 4,
  ringSpan: 70,
  ringStretch: 1.15,
  ringMargin: 3,
  ringShore: 6,
  ringScale: 0.8,
  ringScaleRange: 0.7,
} as const satisfies Record<string, number>;

/** Wind sway, m per unit of height factor: along the wind sin(t × rateX + x × xByX + z × xByZ) × ampX, across it
 *  cos(t × rateZ + x × zByX) × ampZ, both × (WIND.calm + WIND.gain × strength); plus a steady lean of `lean` ×
 *  strength along the wind. Trees sway above `treeFrom` m. */
export interface WindLook {
  readonly rateX: number;
  readonly rateZ: number;
  readonly xByX: number;
  readonly xByZ: number;
  readonly zByX: number;
  readonly ampX: number;
  readonly ampZ: number;
  readonly lean: number;
}
export const WIND = {
  tree: { rateX: 1.1, rateZ: 0.9, xByX: 0.21, xByZ: 0.17, zByX: 0.13, ampX: 0.025, ampZ: 0.018, lean: 0.05 },
  treeFrom: 1,
  grass: { rateX: 1.7, rateZ: 1.3, xByX: 0.3, xByZ: 0.2, zByX: 0.2, ampX: 0.09, ampZ: 0.06, lean: 0.2 },
  calm: 0.5,
  gain: 2,
} as const satisfies { tree: WindLook; treeFrom: number; grass: WindLook; calm: number; gain: number };

/** Coherent pockets of taller grass, sampled once during map generation. */
export function meadowCover(x: number, z: number): number {
  const drift = 1.5 * Math.sin(z * 0.43);
  return 0.5 + 0.31 * Math.sin(x * 0.64 + z * 0.25 + drift) + 0.19 * Math.cos(z * 1.24 - x * 0.52);
}

/** Grass patches (Tripo sedge strips and occasional larger plants): up to `max` per map from `tries`
 *  spots per 100 m² inside the map (`edge` m in from its edge), kept where the splat's grass exceeds `minGrass` +
 *  [0, grassRange) and its cobble stays under `maxCobble`; scale `scale` + [0, scaleRange) × grass. Building sites
 *  flatten them between `trample` (site texture red). */
export const GRASS = {
  max: 60_000,
  tries: 443,
  edge: 1,
  minGrass: 0.3,
  grassRange: 0.5,
  maxCobble: 0.2,
  scale: 0.86,
  scaleRange: 0.4,
  cardW: 0.178,
  cardH: 0.32,
  radius: 0.369,
  near: 14,
  strips: 13,
  trample: [0.25, 0.55],
  /** Cell edge, m: each cell is culled on its own. */
  cell: 40,
  /** Cells at the last level are drawn together in squares of this edge, m (a multiple of `cell`). */
  farCell: 120,
  /** Per cell, by eye distance to it: tufts drawn (share of the cell's tufts) until the distance, m. */
  levels: [
    { until: 43, share: 1, strips: 7 },
    { until: 82, share: 0.58, strips: 4 },
    { until: 1e9, share: 0.26, strips: 2 },
  ],
} as const;

/** Splat map layout, m. `n` roads leave the camp at `angle` + k × 90° (rad), winding ± `wobble` m with spatial
 *  frequency `wobbleK`; half-width `width` (± `widthNoise`) with an `edge` m soft border; they start `from` m out and
 *  fade from `fadeTo` m inside the map edge to `end` m past it; the map seed turns them by up to 90°. Cobbles: the
 *  plaza within `plaza` m (`plazaEdge` soft, ± `plazaNoise`), and the roads up to `cobbleTo` m (soft from
 *  `cobbleFrom`, ± `cobbleNoise`). */
export const ROADS = {
  n: 4,
  angle: 1.385,
  wobble: 3,
  wobbleK: 0.055,
  width: 1,
  widthNoise: 0.4,
  edge: 1.4,
  from: 4,
  fadeTo: 16,
  end: 2,
  plaza: 5,
  plazaEdge: 2,
  plazaNoise: 1.5,
  cobbleFrom: 9,
  cobbleTo: 20,
  cobbleNoise: 4,
} as const satisfies Record<string, number>;
/** Decorative rocks: up to `max` from `tries` spots more than `edge` m inside the map, none within `campR` m of the
 * camp or on road weight above `road`; size minSize + 0..sizeRange (squared odds), sunk by `sink` × size. */
export const ROCKS = {
  max: 320,
  tries: 3000,
  edge: 3,
  campR: 12,
  road: 0.3,
  minSize: 0.12,
  sizeRange: 0.9,
  sink: 0.3,
} as const satisfies Record<string, number>;
/** Per-cell ground maps (site.ts): building cells wear 1, a `ring` cells wide band around non-wall buildings
 * `ringWear`; box-blur radii in cells; byte value per unit of each blurred map (r wear, g contact, b forest). */
export const SITE = {
  ring: 2,
  ringWear: 0.75,
  blur: { wear: 1, contact: 1, forest: 2 },
  gain: { wear: 255, contact: 300, forest: 300 },
} as const;

/** Water surface at `y` m: `shallow` to `deep` colour as the depth goes 0 → `deepAt` m, opacity `alpha[0]` → `alpha[1]`
 *  by `clearAt` m, a light rim within `foamAt` m of the shore; ripples of `ripple` slope at spatial frequencies
 *  `rippleK` (per m) moving at `rippleRate` (rad / s), each gone `rippleFar` / k m from the eye (no shimmer far off);
 *  roughness `rough`. Wind (uWindAmp 0..1) scales every ripple's slope by 1 + `windGain` × amp and its travel rate by
 *  1 + `windRate` × amp, and fades in one short steep chop wave (`chop` slope, `chopK` per m, at the fastest
 *  ripple rate) with amp alone. */
export const WATER_LOOK = {
  y: -0.3,
  shallow: [0.05, 0.11, 0.1],
  deep: [0.01, 0.03, 0.05],
  deepAt: 1.3,
  alpha: [0.25, 0.92],
  clearAt: 0.7,
  foam: [0.16, 0.2, 0.2],
  foamAt: 0.12,
  ripple: 0.06,
  rippleK: [0.9, 1.7, 2.9],
  rippleRate: [1.1, 1.6, 2.3],
  rippleFar: 60,
  windGain: 1.5,
  windRate: 0.8,
  chopK: 5.2,
  chop: 0.14,
  rough: 0.07,
} as const;
