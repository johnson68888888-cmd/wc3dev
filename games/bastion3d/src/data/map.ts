// Map layout numbers: map sizes and terrain choices, the default map, the forest (density, the camp clearing, lone
// trees, groves), highland relief and water.
// Any change here moves trees, so saves and replays of an older layout no longer match.

/** Map edge in cells (1 m each); divisible by 4 and 16 (vision, threat grid, 2 m zombie hash). */
import { t } from '../i18n/t.ts';

export const MAP_SIZES = {
  small: 144,
  medium: 192,
  large: 256,
  huge: 320,
  giant: 384,
  vast: 512,
} as const satisfies Record<string, number>;
export const MAX_MAP_EDGE = Math.max(...Object.values(MAP_SIZES));
export type MapSize = keyof typeof MAP_SIZES;
type Choices<K extends string> = { label: string; options: Record<K, string> };
/** Lobby choices per map setting: label and option names (the option keys are the spec values). Spawn: random
 *  off-centre, defensive edge/corner, or classic centre. Trees: forest density. Water: none, lakes or a sea along one
 *  side. Relief: flat, or highland plateaus (two cliff levels) reached by ramps. Biome: temperate or snow and weather
 *  (look: data/weather.ts; speed and sight: data/weather-sim.ts). Fog of war: vision.ts (off: all in sight). */
export const MAP_CHOICES = {
  size: {
    label: t`大小`,
    options: { small: t`小`, medium: t`中`, large: t`大`, huge: t`超大`, giant: t`巨型`, vast: t`辽阔` },
  },
  spawn: { label: t`出生`, options: { pick: t`开局自选`, random: t`随机`, edge: t`边角`, center: t`中央` } },
  trees: { label: t`森林`, options: { sparse: t`稀疏`, normal: t`标准`, dense: t`茂密`, lush: t`密林` } },
  water: { label: t`水域`, options: { none: t`无`, lakes: t`湖泊`, sea: t`海` } },
  relief: {
    label: t`地势`,
    options: { flat: t`平原`, highland: t`环谷高地`, citadel: t`中央孤城`, ridge: t`峡谷山脊` },
  },
  biome: { label: t`环境`, options: { temperate: t`温带`, snow: t`雪原` } },
  weather: { label: t`天气`, options: { clear: t`晴`, rain: t`雨`, snow: t`雪`, fog: t`雾` } },
  fog: { label: t`战争迷雾`, options: { on: t`开`, off: t`关` } },
} as const satisfies { size: Choices<MapSize> } & Record<string, Choices<string>>;
export type MapField = keyof typeof MAP_CHOICES;
type Option<K extends MapField> = keyof (typeof MAP_CHOICES)[K]['options'];
/** What the player picks for a game: the map seed (forest, relief, water, sleeping groups, rocks) and the settings
 *  above. */
export type MapSpec = { readonly seed: number; readonly start?: number } & { readonly [K in MapField]: Option<K> };
/** Sim / test default map (keeps camp at centre for deterministic test baselines). */
export const DEFAULT_MAP: MapSpec = {
  seed: 2026,
  size: 'medium',
  spawn: 'center',
  trees: 'normal',
  water: 'none',
  relief: 'flat',
  biome: 'temperate',
  weather: 'clear',
  fog: 'on',
};
/** Launcher default map: large 256×256 ring-valley highland with lakes and player-chosen starting base location. */
export const LOBBY_DEFAULT_MAP: MapSpec = {
  ...DEFAULT_MAP,
  size: 'large',
  spawn: 'pick',
  water: 'lakes',
  relief: 'highland',
};
/** Forest density multipliers applied by forest-gen.ts for each `MAP_CHOICES.trees` setting. */
export const TREE_DENSITY = {
  sparse: { thShift: 0.14, loneMul: 0.45, groves: 3, r2Mul: 0.75 },
  normal: { thShift: 0, loneMul: 1, groves: 4, r2Mul: 1 },
  dense: { thShift: -0.1, loneMul: 2.2, groves: 6, r2Mul: 1.35 },
  lush: { thShift: -0.2, loneMul: 3.8, groves: 8, r2Mul: 1.7 },
} as const satisfies Record<MapSpec['trees'], { thShift: number; loneMul: number; groves: number; r2Mul: number }>;
/** Spawn margin from map edge & sea shore when placing the camp off-centre (map-gen.ts). */
export const SPAWN_ZONE = {
  edgeMargin: 38,
  seaMargin: 24,
  randomMin: 0.18,
  randomMax: 0.56,
  edgeMin: 0.52,
  edgeMax: 0.76,
} as const satisfies Record<string, number>;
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
  /** open ground cut off by trees and larger than `pocket` cells gets a trail (fewest trees felled) to the camp */
  pocket: 30,
  /** a tree is a pine at these odds (else bare and dead), scaled minScale + 0..scaleRange */
  pineOdds: 0.82,
  fringeScale: 0.66,
  groveShift: 0.15,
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

/** Highland relief; distances are metres. Structured RTS mesas (highland ring, central citadel, or twin canyon
 *  ridges) get gentle low-frequency contour warp (`warpFreq`, `warpAmp`), morphological cleaning (`openR` eliminates
 *  skinny ridges, `closeR` seals narrow slits, `l2Inset` keeps Level-1 aprons wide around Level-2 keeps), and flat
 *  border/sea corridors (`edgePad`, `seaPad`). A cell above a lower neighbour is a cliff, `step` m high. Valley-facing
 *  ramps (`rampHalf` × 2 + 1 cells wide, `rampLen` cells up/down) link every plateau with `rampGap` m spacing. */
export const RELIEF = {
  step: 2.4,
  warpFreq: 0.024,
  warpAmp: 2.1,
  campR: 44,
  campFade: 16,
  openR: 4,
  closeR: 3,
  l2Inset: 9,
  edgePad: 15,
  seaPad: 15,
  minArea: 140,
  rampHalf: 2,
  rampLen: 2,
  rampPer: 1200,
  rampGap: 20,
} as const satisfies Record<string, number>;

/** Water layout; distances are metres. Lakes: where the lake noise exceeds `lakeT`, beyond `lakeClear` m from the
 *  camp; lakes under `minLake` cells dry up. Sea: along one side (seeded), its shore `seaFrom` × map edge in from
 *  that edge ± `seaWobble` m. The bed sinks `depthPer` m per cell from the shore, down to `maxDepth`. */
export const WATER_GEN = {
  lakeFreq: 0.03,
  lakeOctaves: 3,
  lakeT: 0.26,
  lakeClear: 36,
  minLake: 30,
  seaFrom: 0.11,
  seaWobble: 5,
  seaFreq: 0.035,
  depthPer: 0.45,
  maxDepth: 1.8,
} as const satisfies Record<string, number>;

/** Wide passages (wide-paths.ts): a felled tree weighs `treeCost` steps when choosing where to cut one. */
export const WIDE = { treeCost: 4 } as const satisfies Record<string, number>;
