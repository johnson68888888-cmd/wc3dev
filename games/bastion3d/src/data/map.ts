// Map layout numbers: map sizes, the default map, and the forest (density, the camp clearing, lone trees, groves).
// Any change here moves trees, so saves and replays of an older layout no longer match.

/** Map edge in cells (1 m each), camp in the middle; even, so the 2 m zombie hash tiles it. */
export const MAP_SIZES = { small: 144, medium: 192, large: 256 } as const satisfies Record<string, number>;
export type MapSize = keyof typeof MAP_SIZES;
/** What the player picks for a game: the map seed (forest, sleeping groups, rocks) and the size. */
export interface MapSpec {
  readonly seed: number;
  readonly size: MapSize;
}
export const DEFAULT_MAP: MapSpec = { seed: 2026, size: 'medium' };
/** The map size every distance in data/game.ts was tuned on: counts that fill the map scale with its area. */
export const BASE_SIZE = MAP_SIZES.medium;

/** Forest layout; distances are metres from the camp centre. */
export const FOREST = {
  /** frequency and octaves of the layout noise, and the frequency of the finer detail noise added with weight
   *  `detail` */
  freq: 0.042,
  octaves: 4,
  detailFreq: 0.15,
  detail: 0.12,
  /** a tree where the noise exceeds `threshold`, which falls by `denser` from `denseFrom` to `denseTo` m */
  threshold: 0.16,
  denser: 0.1,
  denseFrom: 30,
  denseTo: 60,
  /** no trees within `clearR`; the threshold rises by `edgeRamp` per metre inside `edgeR` */
  clearR: 21,
  edgeR: 32,
  edgeRamp: 0.02,
  /** odds of a lone tree on an open cell beyond `loneFrom` m */
  loneFrom: 24,
  loneOdds: 0.012,
  /** solid forest within `border` m of the map edge */
  border: 3.5,
  /** a tree stands within ± jitter / 2 m of its cell centre */
  jitter: 0.5,
  /** a tree is a pine at these odds (else bare and dead), scaled minScale + 0..scaleRange */
  pineOdds: 0.82,
  minScale: 0.62,
  scaleRange: 0.48,
} as const satisfies Record<string, number>;

/** Guaranteed wood: `count` round groves `r` m from the camp, the first at `angle` rad; a cell is in a grove within
 *  √(r2 + 0..r2Vary) cells of its centre. */
export const GROVES = {
  count: 4,
  r: 25,
  angle: 0.6,
  r2: 14,
  r2Vary: 6,
  pineOdds: 0.85,
  scaleRange: 0.45,
} as const satisfies Record<string, number>;
