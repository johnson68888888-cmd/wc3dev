// The game's baked texture set: which patterns, at what size and normal strength (baking: @wc3dev/render).
import { type Baked, bakeLayers, bakeQueued, bakeTexture } from '@wc3dev/render';
import { ALPHA_PATTERNS } from './bake-alpha.ts';
import { BUILD_PATTERNS } from './bake-build.ts';
import { GROUND_PATTERNS } from './bake-ground.ts';
import { SOIL_PATTERNS, soilReady } from './bake-soil.ts';
import { renderer } from './render.ts';

const PATTERNS = { ...BUILD_PATTERNS, ...GROUND_PATTERNS, ...SOIL_PATTERNS, ...ALPHA_PATTERNS };
/** Patterns of the triplanar surface materials: one 512² array texture pair, layer = index here. */
export const SURF_NAMES = [
  'rock',
  'timber',
  'bark',
  'planks',
  'bricks',
  'plaster',
  'thatch',
  'shingles',
  'cloth',
] as const;
export type SurfName = (typeof SURF_NAMES)[number];
/**
 * Ground layers in two array texture pairs by size (1024², 512²): 4 sampled textures for the ground shader instead
 * of one pair per layer, which kept it over WebGPU's default limit of 16 sampled textures per stage.
 */
const GROUND_SETS = {
  fine: { size: 1024, layers: { dirt: 3, grass: 2.5, cinder: 4, mould: 3, seabed: 3, marble: 1.6, astral: 1.6 } },
  coarse: { size: 512, layers: { forest: 2.5, mud: 2, cobble: 4 } },
} as const;
type GroundSet = keyof typeof GROUND_SETS;
export type GroundName = { [S in GroundSet]: keyof (typeof GROUND_SETS)[S]['layers'] }[GroundSet];
type TexName = Exclude<keyof typeof PATTERNS, SurfName | GroundName>;
/** Normal strength of each surface layer. */
const SURF_NSTR: Record<SurfName, number> = {
  rock: 3,
  timber: 2.5,
  bark: 3,
  planks: 3,
  bricks: 4,
  plaster: 2.5,
  thatch: 3,
  shingles: 4,
  cloth: 1.5,
};
/** Texture size and normal strength per pattern. */
const SPEC: Record<TexName, readonly [number, number]> = {
  needles: [512, 1],
  blood: [256, 1],
};

/** The shared baked texture set (plain 2D textures). */
export const TX = Object.fromEntries(
  Object.entries(SPEC).map(([k, [s, n]]) => [k, bakeTexture(renderer, PATTERNS[k as TexName], s, n)]),
) as Record<TexName, Baked>;
/** The surface layers (array textures; sample with `.depth(layer)`). */
export const SURF = bakeLayers(
  renderer,
  SURF_NAMES.map((n) => [PATTERNS[n], SURF_NSTR[n]]),
  512,
);

const GROUND_BAKED = Object.fromEntries(
  Object.entries(GROUND_SETS).map(([k, set]) => [
    k,
    bakeLayers(
      renderer,
      Object.entries(set.layers).map(([n, nstr]) => [PATTERNS[n as GroundName], nstr]),
      set.size,
    ),
  ]),
) as Record<GroundSet, Baked>;
/** Settles once all of them are drawn; materials can be built before. */
export const baked: Promise<void> = soilReady.then(() => bakeQueued(renderer));
/** A ground layer: its array texture pair and layer index (sample with `.depth(layer)`). */
export function groundLayer(name: GroundName): { tx: Baked; layer: number } {
  for (const [k, set] of Object.entries(GROUND_SETS)) {
    const layer = Object.keys(set.layers).indexOf(name);
    if (layer >= 0) return { tx: GROUND_BAKED[k as GroundSet], layer };
  }
  throw new Error(`no ground layer ${name}`);
}
