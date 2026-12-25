// The Tripo models that dress domains and camps: fine and coarse shape over one set of vertices, and a surface with
// snow, the fog of war, and light in what glows on them (data/domain-dress.ts).
import { opaque, perMaterial, shareGraph, worldGeometry } from '@wc3dev/render';
import {
  dot,
  float,
  mix,
  normalMap,
  normalWorldGeometry,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { DRESS_LOOK, DRESSING, type DressId } from '../data/domain-dress.ts';
import { SNOW_LOOK } from '../data/weather.ts';
import { fogLight } from '../world/fog-tex.ts';
import { loadLod } from './figure-lod.ts';
import { modelFiles } from './gltf.ts';
import { GU } from './uniforms.ts';

/** What stands in the horde's camps, not in a domain. */
type CampThing = 'totem' | 'bones' | 'cage' | 'fungus';
export type DressName = DressId | CampThing;
export interface DressModel {
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
  mat: THREE.MeshStandardNodeMaterial;
  map: THREE.Texture | null;
}
const files = import.meta.glob<string>('../assets/dress/*.glb', { eager: true, query: '?url', import: 'default' });
const levels = import.meta.glob<string>('../assets/dress/*.lod', { eager: true, query: '?url', import: 'default' });

type V3 = THREE.Node<'vec3'>;
type Mat = THREE.MeshStandardNodeMaterial;
/** What glows on a model: the colour of its light, the colours it is richer in, and from how much of them. */
function shining(name: DressName): { tone: THREE.Vector3; rich: THREE.Vector3; from: number } {
  const def = name in DRESSING ? DRESSING[name as DressId] : undefined;
  const glow = def && 'glow' in def ? DRESS_LOOK.glow[def.glow] : undefined;
  return {
    tone: new THREE.Vector3(...(glow?.tone ?? [0, 0, 0])),
    rich: new THREE.Vector3(...(glow?.rich ?? [0, 0, 0])),
    from: glow?.from ?? 0,
  };
}
/** How far each spot shines. */
function shine(c: V3): V3 {
  const tone = perMaterial(uniform(new THREE.Vector3()), (m) => m.userData.tone as THREE.Vector3);
  const from = perMaterial(uniform(0), (m) => m.userData.from as number);
  const rich = perMaterial(uniform(new THREE.Vector3()), (m) => m.userData.rich as THREE.Vector3);
  const share = smoothstep(from, from.mul(4).add(0.05), dot(c, rich));
  const pulse = sin(GU.uTime.mul(DRESS_LOOK.rate).add(positionWorld.x.mul(0.3)).add(positionWorld.z.mul(0.2)));
  const bright = dot(c, vec3(0.4, 0.3, 0.3)).add(0.15);
  return tone.mul(share).mul(bright).mul(pulse.mul(DRESS_LOOK.breath).add(1));
}
type Slot = 'map' | 'normalMap' | 'roughnessMap';
/** The one graph of them all; `first` gives the texture types. */
function surfaceGraph(first: Mat): Mat {
  const own = (slot: Slot): THREE.TextureNode<'vec4'> =>
    perMaterial(texture(first[slot] as THREE.Texture), (m: Mat) => m[slot] as THREE.Texture);
  const m = new THREE.MeshStandardNodeMaterial();
  const c = own('map').rgb;
  const light = fogLight(positionWorld.xz);
  const snow = GU.uSnow.mul(SNOW_LOOK.trees).mul(smoothstep(0.5, 0.9, normalWorldGeometry.y));
  m.colorNode = opaque(mix(c, vec3(...SNOW_LOOK.frost), snow).mul(light));
  const rm = own('roughnessMap');
  m.roughnessNode = mix(rm.g, float(0.9), snow);
  m.metalnessNode = rm.b.mul(0.8);
  m.normalNode = normalMap(own('normalMap'));
  m.emissiveNode = shine(c).mul(light);
  return m;
}
let graph: Mat | undefined;
function surface(name: DressName, src: THREE.MeshStandardMaterial): Mat {
  if (!src.map || !src.normalMap || !src.roughnessMap) throw Error(`${name}: a map is missing`);
  const m = new THREE.MeshStandardNodeMaterial();
  Object.assign(m, { map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, userData: shining(name) });
  graph ??= surfaceGraph(m);
  shareGraph(graph, m);
  return m;
}
async function load(name: DressName, url: string): Promise<DressModel> {
  const { scene } = await modelFiles.load(url);
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial))
    throw Error(`${name}: not one mesh`);
  const near = worldGeometry(mesh, { position: 3, normal: 3, uv: 2 });
  const far = new THREE.BufferGeometry();
  for (const [key, a] of Object.entries(near.attributes)) far.setAttribute(key, a);
  far.setIndex(await loadLod(levels[`../assets/dress/${name}.lod`], near.attributes.position.count));
  return { near, far, mat: surface(name, mesh.material), map: mesh.material.map };
}
const models = new Map<string, DressModel>();
if (BUILDING_ASSETS)
  await Promise.all(
    Object.entries(files).map(async ([file, url]) => {
      const name = file.slice(file.lastIndexOf('/') + 1, -4) as DressName;
      models.set(name, await load(name, url));
    }),
  );
/** The model of that name; undefined where no files are loaded. */
export const dressModel = (name: DressName): DressModel | undefined => models.get(name);
