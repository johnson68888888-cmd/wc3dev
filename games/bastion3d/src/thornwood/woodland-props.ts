// The crowned stag's thorns: four Tripo pieces from assets/thornwood/props/, how each is painted, and one instanced
// pool per piece. Every model stands on y = 0, is one unit long and grows up +Y.
import { fbm, type ModelLoader, perMaterial, shareGraph, sstep, worldGeometry } from '@wc3dev/render';
import {
  attribute,
  materialColor,
  materialRoughness,
  mix,
  positionGeometry,
  positionLocal,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { HotRock, type RockPiece } from '../fx/hot-rock.ts';
import { thornFile } from './files.ts';

type F = T.Node<'float'>;
export type Dress = (mat: T.MeshStandardNodeMaterial, k: F, src: T.MeshStandardMaterial) => void;
/** Name, most drawn at once, and paint of each piece. */
export type PieceTable<K extends string> = Record<K, readonly [file: string, max: number, dress: Dress]>;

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
export function own(mat: T.MeshStandardNodeMaterial, src: T.MeshStandardMaterial): void {
  mat.flatShading = false;
  mat.roughnessMap = src.roughnessMap;
  mat.metalnessMap = src.metalnessMap;
  mat.roughness = src.roughness;
  mat.metalness = src.metalness;
}

/** Black wood and pale bone. Above 0, `k` is the blood that runs down them in streaks, never one red mass; below 0 it
 *  is how far the thorn has withered: the wood greys from the tip, then frays and crumbles away. `span` weighs height,
 *  hook (+Z) and spread into the way from root to tip, and gives its length at the tip. `aTint` is how far the tip has
 *  drooped, in world metres. */
function thornGraph(k: F): T.MeshStandardNodeMaterial {
  const mat = new T.MeshStandardNodeMaterial();
  const p = positionGeometry;
  const wet = k.max(0);
  const dry = k.negate().max(0);
  const w = perMaterial(uniform(new T.Vector4()), (m) => m.userData.span as T.Vector4);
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
  return mat;
}
let graph: T.MeshStandardNodeMaterial | undefined;
const thorn =
  (...span: [up: number, hook: number, wide: number, tip: number]): Dress =>
  (mat, k, src) => {
    own(mat, src);
    mat.userData.span = new T.Vector4(...span);
    graph ??= thornGraph(k);
    shareGraph(graph, mat);
  };

const THORNS = {
  spire: ['stag-thorn-spire', 230, thorn(1, 0, 0, 1)],
  arch: ['stag-thorn-arch', 50, thorn(1, 0.8, 0, 1.3)],
  creeper: ['stag-thorn-creeper', 80, thorn(0.3, 0, 1, 0.6)],
  crown: ['stag-thorn-crown', 4, thorn(1, 0, 0, 0.95)],
} as const satisfies PieceTable<string>;
export type ThornPiece = keyof typeof THORNS;

/** The mesh of a prop file, ready for a pool; empty where nothing is drawn. */
export async function openPiece(
  file: string,
  load: (key: string) => ReturnType<ModelLoader['load']>,
): Promise<RockPiece> {
  if (!BUILDING_ASSETS) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute([], 3));
    return { geo, mat: new T.MeshStandardMaterial() };
  }
  const { scene } = await load(file);
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof T.Mesh)) throw Error(`No mesh in ${file}`);
  return { geo: worldGeometry(mesh, { position: 3, normal: 3, uv: 2 }), mat: mesh.material };
}

/** One pool per row of `table`. */
export function piecePools<K extends string>(table: PieceTable<K>, opened: Record<K, RockPiece>): Record<K, HotRock> {
  const pool = (k: K) =>
    new HotRock({
      max: table[k][1],
      shade: 1,
      tinted: table[k][0].startsWith('stag'),
      piece: opened[k],
      dress: table[k][2],
    });
  return Object.fromEntries((Object.keys(table) as K[]).map((k) => [k, pool(k)])) as Record<K, HotRock>;
}

export async function thornPools(loader: ModelLoader): Promise<Record<ThornPiece, HotRock>> {
  const names = Object.keys(THORNS) as ThornPiece[];
  const opened = await Promise.all(
    names.map(async (k) => [k, await openPiece(THORNS[k][0], (key) => thornFile(loader, key))]),
  );
  return piecePools(THORNS, Object.fromEntries(opened) as Record<ThornPiece, RockPiece>);
}
