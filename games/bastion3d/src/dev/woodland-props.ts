// The solid pieces of the other Thornwood effects, all Tripo models from thornwood/props/: how each is painted. Every
// model stands on y = 0, is one unit long and grows up +Y (the bolt points along +Z). The two woven sheets (net, web)
// are textures. Loaded only by the shared model lab.
import { fbm, sstep } from '@wc3dev/render';
import {
  float,
  materialColor,
  materialMetalness,
  materialRoughness,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import type { HotRock, RockPiece } from '../fx/hot-rock.ts';
import { modelFiles } from '../render/gltf.ts';
import { GU } from '../render/uniforms.ts';
import {
  type Dress,
  openPiece,
  own,
  type PieceTable,
  piecePools,
  type ThornPiece,
  thornPools,
} from '../thornwood/woodland-props.ts';
import netUrl from './thornwood/props/hunter-net.webp?url';
import webUrl from './thornwood/props/spider-web.webp?url';
import { propFile } from './woodland-files.ts';

/** Roots come up with the soil still clinging to their feet. */
const root: Dress = (mat, _, src) => {
  own(mat, src);
  const p = positionGeometry;
  const soil = sstep(0.4, 0.02, p.y.add(fbm(p.mul(6)).mul(0.25)));
  mat.colorNode = mix(materialColor.rgb.mul(vec3(0.5, 0.47, 0.42)), vec3(0.05, 0.035, 0.024), soil.mul(0.85));
  mat.roughnessNode = mix(materialRoughness, 1, soil);
};

const bark: Dress = (mat, _, src) => own(mat, src);

const edgeOn = () => normalView.dot(positionViewDirection).abs().oneMinus();
const dusk = () => mix(float(1), float(0.35), GU.uNight);

/** Thick venom: glossy while `wet`, light let through its thin edges; it dulls and darkens as it dries. */
const venom: Dress = (mat, wet, src) => {
  own(mat, src);
  mat.colorNode = materialColor.rgb.mul(vec3(0.42, 0.5, 0.2)).mul(mix(0.35, 0.8, wet));
  mat.roughnessNode = mix(0.75, 0.1, wet);
  mat.metalnessNode = float(0);
  mat.emissiveNode = vec3(0.09, 0.012, 0.11).mul(edgeOn().pow(2)).mul(wet).mul(dusk());
};

/** Resin with light in it: `glow` is the light inside, strongest through the thick middle and in the rim. */
const amber: Dress = (mat, glow, src) => {
  own(mat, src);
  mat.roughnessNode = materialRoughness.mul(0.5);
  mat.metalnessNode = materialMetalness.mul(0);
  const through = edgeOn().pow(2).mul(0.8).add(0.35);
  mat.emissiveNode = materialColor.rgb
    .mul(vec3(1.25, 0.8, 0.4))
    .mul(through)
    .mul(glow);
};

/** A flower that opens lit from its heart and browns from the petal tips as `life` runs out. */
const bloom: Dress = (mat, life, src) => {
  own(mat, src);
  const p = positionGeometry;
  const dry = smoothstep(
    0,
    0.35,
    p.xz
      .length()
      .add(fbm(p.mul(5)).mul(0.2))
      .sub(life.mul(0.75)),
  );
  mat.colorNode = mix(materialColor.rgb, vec3(0.1, 0.055, 0.025), dry);
  mat.emissiveNode = materialColor.rgb
    .mul(sstep(0.45, 0, p.xz.length()))
    .mul(life)
    .mul(dry.oneMinus())
    .mul(0.45);
};

const PIECES = {
  burst: ['oak-root-burst', 4, root],
  ridge: ['oak-root-ridge', 20, root],
  bark: ['oak-bark-splinter', 40, bark],
  venom: ['venom-clot', 6, venom],
  gob: ['venom-clot', 48, venom],
  seed: ['amber-seed', 2, amber],
  shard: ['amber-shard', 40, amber],
  bloom: ['amber-bloom', 24, bloom],
} as const satisfies PieceTable<string>;
type LabPiece = keyof typeof PIECES;
export type WoodPiece = LabPiece | ThornPiece;

/** A gob in the air is a rounded lump: the flat clot, this many times thicker. */
const GOB = 3.6;

async function sheet(url: string): Promise<T.Texture> {
  const t = BUILDING_ASSETS ? await new T.TextureLoader().loadAsync(url) : new T.Texture();
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const names = Object.keys(PIECES) as LabPiece[];
const [opened, thorns, bolt, net, web] = await Promise.all([
  Promise.all(names.map((k) => openPiece(PIECES[k][0], propFile))),
  thornPools(modelFiles),
  openPiece('hunter-bolt', propFile),
  sheet(netUrl),
  sheet(webUrl),
]);

opened[names.indexOf('gob')].geo.scale(1, GOB, 1);

/** The hunter's bolt, one unit long, and the two woven sheets. */
export { bolt as boltPiece, net as netSheet, web as webSheet };

export const propPools = (): Record<WoodPiece, HotRock> => ({
  ...thorns,
  ...piecePools(PIECES, Object.fromEntries(names.map((k, i) => [k, opened[i]])) as Record<LabPiece, RockPiece>),
});
