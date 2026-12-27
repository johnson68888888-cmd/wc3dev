// Coarse twins of the Iron Canyon's heavy Tripo meshes (tools/characters/canyon-indices.mjs). The full mesh always
// draws; its twin on SHADOW_LAYER casts the shadow. The wolves, the
// horde's helpers, the sunken court, the sky forge and the arcane court also draw a visible twin beyond the crowd LOD
// radius.
import { SHADOW_LAYER } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { loadLod } from '../render/figure-lod.ts';

const lods = import.meta.glob<string>('../assets/canyon/*.lod', { eager: true, query: '?url', import: 'default' });
/** The `.lod` file of canyon model `key`, if it has one. */
const lodUrl = (key: string): string | undefined => lods[`../assets/canyon/${key}.lod`];

/** Names of the twins, so a cloned root finds its own. */
export const FAR_BODY = 'coarse-body';
export const CASTER = 'coarse-shadow';
/** The models whose twin also draws at a distance. Not the dragon emperor's: his coarse wings melt into one sheet. */
const FAR_KEYS: ReadonlySet<string> = new Set([
  'wolf',
  'H01',
  'H02',
  'H03',
  'H04',
  'QE',
  'T1',
  'PB',
  'HB',
  'C2',
  'JA',
  'V2',
  'U01',
  'U02',
  'U03',
  'U04',
  'U05',
  'U06',
  'U07',
  'U08',
  'E01S',
  'E02R',
  'E03R',
  'E04R',
  'E05R',
]);

const triangles = (m: T.Mesh): number => m.geometry.index?.count ?? 0;

/** The meshes drawing the heaviest geometry under `root`: the one the tool simplified (a clone shares it). */
export function heavyMeshes(root: T.Object3D): T.Mesh[] {
  let top: T.Mesh | undefined;
  root.traverse((o) => {
    if (o instanceof T.Mesh && (!top || triangles(o) > triangles(top))) top = o;
  });
  const meshes: T.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh && o.geometry === top?.geometry) meshes.push(o);
  });
  return meshes;
}

const reduced = new WeakMap<T.BufferGeometry, T.BufferAttribute>();
/** Distant rigid copies use the same reduced index as their shadow. */
export const coarseIndex = (g: T.BufferGeometry): T.BufferAttribute | undefined => reduced.get(g);

/** The same vertices and skin as `geo`, drawn with the coarse `index`. */
function coarseGeometry(geo: T.BufferGeometry, index: T.BufferAttribute): T.BufferGeometry {
  const out = new T.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) out.setAttribute(name, a);
  out.setIndex(index);
  out.boundingBox = geo.boundingBox;
  out.boundingSphere = geo.boundingSphere;
  return out;
}

/** A sibling of `body` drawing `geo` on the same bones, material and transform. */
function twin(body: T.Mesh, geo: T.BufferGeometry, name: string): T.Mesh {
  const m = body instanceof T.SkinnedMesh ? new T.SkinnedMesh(geo, body.material) : new T.Mesh(geo, body.material);
  if (m instanceof T.SkinnedMesh && body instanceof T.SkinnedMesh) {
    m.bind(body.skeleton, body.bindMatrix);
    m.frustumCulled = false;
  }
  m.name = name;
  m.position.copy(body.position);
  m.quaternion.copy(body.quaternion);
  m.scale.copy(body.scale);
  body.parent?.add(m);
  return m;
}

/** The model's own catalogue can opt in when ids overlap across factions. */
export async function coarseTwins(
  root: T.Group,
  key: string,
  url = lodUrl(key),
  distant = FAR_KEYS.has(key),
): Promise<void> {
  if (!url) return;
  const bodies = heavyMeshes(root);
  const source = bodies[0]?.geometry;
  if (!source) return;
  const index = await loadLod(url, source.attributes.position.count);
  reduced.set(source, index);
  const geo = coarseGeometry(source, index);
  for (const body of bodies) {
    const caster = twin(body, geo, CASTER);
    caster.layers.set(SHADOW_LAYER);
    caster.castShadow = true;
    caster.receiveShadow = false;
    body.castShadow = false;
    if (!distant) continue;
    const far = twin(body, geo, FAR_BODY);
    far.castShadow = false;
    far.receiveShadow = body.receiveShadow;
    far.visible = false;
  }
}

/** Shows the distant bodies when `away`, else the whole ones. A model without a distant body is always drawn whole. */
export function swapBodies(near: readonly T.Mesh[], far: readonly T.Mesh[], away: boolean): void {
  const on = away && far.length > 0;
  for (const m of near) m.visible = !on;
  for (const m of far) m.visible = on;
}
