// The game's baked texture set: which patterns, at what size and normal strength (baking: @wc3dev/render).
import { type Baked, bakeLayers, bakeTexture } from '@wc3dev/render';
import { ALPHA_PATTERNS } from './bake-alpha.ts';
import { BUILD_PATTERNS } from './bake-build.ts';
import { GROUND_PATTERNS } from './bake-ground.ts';
import { renderer } from './render.ts';

const PATTERNS = { ...BUILD_PATTERNS, ...GROUND_PATTERNS, ...ALPHA_PATTERNS };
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
type TexName = Exclude<keyof typeof PATTERNS, SurfName>;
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
  dirt: [1024, 3],
  grass: [1024, 2.5],
  mud: [512, 2],
  cobble: [512, 4],
  forest: [512, 2.5],
  needles: [512, 1],
  blades: [256, 1],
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
