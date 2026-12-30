// Reduce the rest mesh without moving retained vertices or changing any of their authored bone weights.
import { req } from './deps.mjs';
import { reproject } from './fur-atlas.mjs';
import { canyonLod, thornwoodLod } from './profiles.mjs';

const { MeshoptSimplifier } = req('meshoptimizer');
const { compactPrimitive } = req('@gltf-transform/functions');
await MeshoptSimplifier.ready;

/** Preserve UV islands, normal changes and skinning across joints. The eight bins track summed influence
 *  (not raw joint numbers, which have no geometric distance). The source weights remain intact. */
function features(p) {
  const joints = p.getAttribute('JOINTS_0');
  const weights = p.getAttribute('WEIGHTS_0');
  const uv = p.getAttribute('TEXCOORD_0');
  const normal = p.getAttribute('NORMAL');
  const bias = [0.18, 0.18, 0.017, 0.017, 0.017];
  if (joints) for (let i = 0; i < 8; i++) bias.push(0.025);
  const data = new Float32Array(normal.getCount() * bias.length);
  const a = [];
  const b = [];
  const tex = [];
  const n = [];
  for (let i = 0; i < normal.getCount(); i++) {
    const at = i * bias.length;
    if (uv) data.set(uv.getElement(i, tex), at);
    data.set(normal.getElement(i, n), at + 2);
    if (!joints) continue;
    joints.getElement(i, a);
    weights.getElement(i, b);
    for (let k = 0; k < 4; k++) data[at + 5 + (a[k] % 8)] += b[k];
  }
  return { data, bias };
}

function reducePart(p, budget, unwrap) {
  const indices = p.getIndices().getArray();
  if (indices.length <= 3 * budget) return indices;
  const pos = p.getAttribute('POSITION').getArray();
  const { data, bias } = features(p);
  // An entirely new atlas frees the decimator to follow the fur silhouette across old seams.
  if (unwrap) bias.splice(0, 5, 0, 0, 0.003, 0.003, 0.003);
  const reduce = (flags) =>
    MeshoptSimplifier.simplifyWithAttributes(indices, pos, 3, data, bias.length, bias, null, 3 * budget, 0.12, flags);
  // Merging the two sides of a seam smears foreign colours over the surface. Do so only for a new atlas, or for a part
  // cut into so many islands that nothing else reaches its budget. scripts/torn.test.ts measures what ships.
  let [low, error] = reduce(unwrap ? ['Permissive', 'RegularizeLight'] : []);
  if (low.length > 3 * budget && !unwrap) [low, error] = reduce(['Permissive']);
  if (low.length > 3 * budget || low.length < 3 || !Number.isFinite(error))
    throw Error(`Could not reach ${budget} triangles: got ${low.length / 3} at ${error}`);
  return low;
}

export async function reduceNeutral(doc, key, bake) {
  const [limits] = canyonLod[key] ?? thornwoodLod[key];
  const parts = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
  if (parts.length !== limits.length) throw Error(`Unexpected primitive count in ${key}`);
  for (const [i, p] of parts.entries()) {
    const indices = p.getIndices();
    const unwrap = i === 0 && ['wolf', 'bear', 'caravan-yak', 'tusk-boar'].includes(key);
    const low = reducePart(p, limits[i], unwrap);
    if (low === indices.getArray()) continue;
    if (unwrap) {
      reproject(p, low);
      continue;
    }
    if (p.getMaterial()?.getNormalTexture()) await bake(p, low);
    indices.setArray(low);
    compactPrimitive(p);
  }
  return parts.reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
}
