// The solid pieces both the horde and the Thornwood beasts throw about, all Tripo models: venom clots, amber shards and
// splinters of bark, how each is painted, and the spider's web. Every model stands on y = 0 and is one unit long.
import {
  float,
  materialColor,
  materialMetalness,
  materialRoughness,
  mix,
  normalView,
  positionViewDirection,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import webUrl from '../assets/spoils/spider-web.webp?url';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import type { HotRock, RockPiece } from '../fx/hot-rock.ts';
import { modelFiles } from '../render/gltf.ts';
import { fillPicture } from '../render/picture.ts';
import { GU } from '../render/uniforms.ts';
import { type Dress, openPiece, own, type PieceTable, piecePools } from '../thornwood/woodland-props.ts';

// the folder is part of the models the start reads first (render/gltf.ts)
const files = import.meta.glob<string>('../assets/spoils/*.glb', { eager: true, query: '?url', import: 'default' });

const bark: Dress = (mat, _, src) => own(mat, src);

const edgeOn = () => normalView.dot(positionViewDirection).abs().oneMinus();
const dusk = () => mix(float(1), float(0.35), GU.uNight);

/** Thick venom: glossy while `wet`, light let through its thin edges; it dulls and darkens as it dries. */
export const venom: Dress = (mat, wet, src) => {
  own(mat, src);
  mat.colorNode = materialColor.rgb.mul(vec3(0.42, 0.5, 0.2)).mul(mix(0.35, 0.8, wet));
  mat.roughnessNode = mix(0.75, 0.1, wet);
  mat.metalnessNode = float(0);
  mat.emissiveNode = vec3(0.09, 0.012, 0.11).mul(edgeOn().pow(2)).mul(wet).mul(dusk());
};

/** Resin with light in it: `glow` is the light inside, strongest through the thick middle and in the rim. */
export const amber: Dress = (mat, glow, src) => {
  own(mat, src);
  mat.roughnessNode = materialRoughness.mul(0.5);
  mat.metalnessNode = materialMetalness.mul(0);
  const through = edgeOn().pow(2).mul(0.8).add(0.35);
  mat.emissiveNode = materialColor.rgb
    .mul(vec3(1.25, 0.8, 0.4))
    .mul(through)
    .mul(glow);
};

export const DEBRIS = {
  bark: ['oak-bark-splinter', 40, bark],
  gob: ['venom-clot', 48, venom],
  shard: ['amber-shard', 40, amber],
} as const satisfies PieceTable<string>;
type Spoil = keyof typeof DEBRIS;

/** A gob in the air is a rounded lump: the flat clot, this many times thicker. */
const GOB = 3.6;
/** The mesh of a file of the folder. */
export const spoil = (file: string): Promise<RockPiece> =>
  openPiece(file, (key) => modelFiles.load(files[`../assets/spoils/${key}.glb`]));

const names = Object.keys(DEBRIS) as Spoil[];
const opened = await Promise.all(names.map((k) => spoil(DEBRIS[k][0])));
opened[names.indexOf('gob')].geo.scale(1, GOB, 1);

export const spoilPools = (): Record<Spoil, HotRock> =>
  piecePools(DEBRIS, Object.fromEntries(names.map((k, i) => [k, opened[i]])) as Record<Spoil, RockPiece>);

/** A woven sheet, there before its picture is. */
export function sheet(url: string): T.Texture {
  const t = new T.Texture();
  if (BUILDING_ASSETS) void fillPicture(t, url);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const webSheet = sheet(webUrl);
