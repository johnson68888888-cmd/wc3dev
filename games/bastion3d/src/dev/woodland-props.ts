// The solid pieces of the Thornwood effects, all Tripo models from thornwood/props/: how each is painted, and one
// instanced pool per piece. Every model stands on y = 0, is one unit long and grows up +Y (the bolt points along +Z).
// The two woven sheets (net, web) are textures. Loaded only by the shared model lab.
import { fbm, sstep, worldGeometry } from '@wc3dev/render';
import {
  attribute,
  float,
  materialColor,
  materialMetalness,
  materialRoughness,
  mix,
  normalView,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { HotRock, type RockPiece } from '../fx/hot-rock.ts';
import { GU } from '../render/uniforms.ts';
import netUrl from './thornwood/props/hunter-net.webp?url';
import webUrl from './thornwood/props/spider-web.webp?url';
import { propFile } from './woodland-files.ts';

type F = T.Node<'float'>;
type Dress = (mat: T.MeshStandardNodeMaterial, k: F, src: T.MeshStandardMaterial) => void;

/** Blood coats the piece while `wet` is near 1, runs down it in streaks and dries off from the tip. It never glows.
 *  `soil` tints the bare piece. */
export function bloodied(mat: T.MeshStandardNodeMaterial, wet: F, soil = vec3(1)): void {
  const p = positionGeometry;
  const run = fbm(p.mul(vec3(7, 1.7, 7)));
  const coat = smoothstep(-0.1, 0.3, wet.mul(1.5).sub(p.y.abs().mul(0.8)).add(run.mul(0.55)).sub(0.35));
  mat.colorNode = mix(materialColor.rgb.mul(soil), vec3(0.075, 0.004, 0.006), coat.mul(0.85));
  mat.roughnessNode = mix(sstep(0.4, -0.4, run).mul(0.25).add(0.62), 0.2, coat);
}

/** The model's own surface maps, shaded smooth. */
function own(mat: T.MeshStandardNodeMaterial, src: T.MeshStandardMaterial) {
  mat.flatShading = false;
  mat.roughnessMap = src.roughnessMap;
  mat.metalnessMap = src.metalnessMap;
  mat.roughness = src.roughness;
  mat.metalness = src.metalness;
}

/** Black wood and pale bone. Above 0, `k` is the blood that runs down them in streaks, never one red mass; below 0 it
 *  is how far the thorn has withered: the wood greys from the tip, then frays and crumbles away. `span` weighs height,
 *  hook (+Z) and spread into the way from root to tip, and gives its length at the tip; it is a uniform, so that all
 *  thorns share one shader. `aTint` is how far the tip has drooped, in world metres. */
const thorn =
  (...span: [up: number, hook: number, wide: number, tip: number]): Dress =>
  (mat, k, src) => {
    own(mat, src);
    const p = positionGeometry;
    const wet = k.max(0);
    const dry = k.negate().max(0);
    const w = uniform(new T.Vector4(...span));
    const reach = p.y.mul(w.x).add(p.z.max(0).mul(w.y)).add(p.xz.length().mul(w.z));
    const fray = fbm(p.mul(vec3(15, 5, 15)));
    mat.positionNode = positionLocal.add(attribute<'vec3'>('aTint', 'vec3').mul(p.y.mul(p.y)));
    mat.maskNode = reach.add(fray.mul(0.3)).lessThan(mix(w.w.add(0.35), -0.35, smoothstep(0.3, 1, dry)));
    const ink = materialColor.rgb;
    const run = fbm(p.mul(vec3(9, 1.6, 9)));
    const streak = smoothstep(0.05, 0.3, run.add(wet.mul(0.4)).sub(p.y.mul(0.25)).sub(0.24)).mul(wet.min(1));
    // the model's own red is the raw wood between the strands: keep it deep down, near black outside
    const raw = smoothstep(0.02, 0.12, ink.r.sub(ink.g));
    const char = ink.dot(vec3(0.3, 0.6, 0.1)).mul(vec3(0.62, 0.5, 0.5));
    const wood = mix(ink.mul(1.1), char, raw.mul(0.9));
    const live = mix(wood, vec3(0.085, 0.004, 0.006), streak.mul(0.8));
    const grey = smoothstep(0, 0.35, dry.mul(1.7).sub(reach.div(w.w).oneMinus().mul(0.6)).add(fray.mul(0.25)));
    const husk = vec3(0.062, 0.05, 0.04).mul(fray.mul(1.3).add(0.6));
    mat.colorNode = mix(live, husk, grey.mul(0.85));
    mat.roughnessNode = mix(mix(materialRoughness.max(0.55), 0.22, streak), 0.95, grey);
  };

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
  spire: ['stag-thorn-spire', 230, thorn(1, 0, 0, 1)],
  arch: ['stag-thorn-arch', 50, thorn(1, 0.8, 0, 1.3)],
  creeper: ['stag-thorn-creeper', 80, thorn(0.3, 0, 1, 0.6)],
  crown: ['stag-thorn-crown', 2, thorn(1, 0, 0, 0.95)],
  burst: ['oak-root-burst', 4, root],
  ridge: ['oak-root-ridge', 20, root],
  bark: ['oak-bark-splinter', 40, bark],
  venom: ['venom-clot', 6, venom],
  gob: ['venom-clot', 48, venom],
  seed: ['amber-seed', 2, amber],
  shard: ['amber-shard', 40, amber],
  bloom: ['amber-bloom', 24, bloom],
} as const satisfies Record<string, readonly [file: string, max: number, dress: Dress]>;
export type WoodPiece = keyof typeof PIECES;

/** A gob in the air is a rounded lump: the flat clot, this many times thicker. */
const GOB = 3.6;

async function open(file: string): Promise<RockPiece> {
  if (!BUILDING_ASSETS) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute([], 3));
    return { geo, mat: new T.MeshStandardMaterial() };
  }
  const { scene } = await propFile(file);
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof T.Mesh)) throw Error(`No mesh in ${file}`);
  return { geo: worldGeometry(mesh, { position: 3, normal: 3, uv: 2 }), mat: mesh.material };
}

async function sheet(url: string): Promise<T.Texture> {
  const t = BUILDING_ASSETS ? await new T.TextureLoader().loadAsync(url) : new T.Texture();
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const names = Object.keys(PIECES) as WoodPiece[];
const [opened, bolt, net, web] = await Promise.all([
  Promise.all(names.map((k) => open(PIECES[k][0]))),
  open('hunter-bolt'),
  sheet(netUrl),
  sheet(webUrl),
]);

opened[names.indexOf('gob')].geo.scale(1, GOB, 1);

/** The hunter's bolt, one unit long, and the two woven sheets. */
export { bolt as boltPiece, net as netSheet, web as webSheet };

export function propPools(): Record<WoodPiece, HotRock> {
  const pool = (k: WoodPiece, i: number) =>
    new HotRock({
      max: PIECES[k][1],
      shade: 1,
      tinted: PIECES[k][0].startsWith('stag'),
      piece: opened[i],
      dress: PIECES[k][2],
    });
  return Object.fromEntries(names.map((k, i) => [k, pool(k, i)])) as Record<WoodPiece, HotRock>;
}
