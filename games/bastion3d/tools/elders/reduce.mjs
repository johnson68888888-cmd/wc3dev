// Cuts a raw Tripo body (some five million triangles) down to a game mesh with the maps it was delivered with.
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';

const { dequantize } = req('@gltf-transform/functions');
const { MeshoptSimplifier } = req('meshoptimizer');

/** `triangles`: the budget. Normals and texture seams weigh in, so that folds and trims keep their edges; seams are
 *  never merged ('Permissive'), which would smear the atlas across thin cloth. */
export async function reduce(file, triangles) {
  const doc = await io.read(file);
  await doc.transform(dequantize());
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const get = (name) => Float32Array.from(prim.getAttribute(name).getArray());
  const [position, normal, uv] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map(get);
  const count = position.length / 3;
  const traits = new Float32Array(count * 5);
  for (let v = 0; v < count; v++) {
    traits.set(normal.subarray(v * 3, v * 3 + 3), v * 5);
    traits.set(uv.subarray(v * 2, v * 2 + 2), v * 5 + 3);
  }
  await MeshoptSimplifier.ready;
  const [index, error] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(prim.getIndices().getArray()),
    position,
    3,
    traits,
    5,
    [0.35, 0.35, 0.35, 1, 1],
    null,
    triangles * 3,
    0.05,
    ['Prune'],
  );
  const used = new Map();
  for (const v of index) if (!used.has(v)) used.set(v, used.size);
  const keep = [...used.keys()];
  const pick = (from, n) =>
    Float32Array.from({ length: keep.length * n }, (_, i) => from[keep[(i / n) | 0] * n + (i % n)]);
  const material = prim.getMaterial();
  return {
    position: pick(position, 3),
    normal: pick(normal, 3),
    uv: pick(uv, 2),
    index: index.map((v) => used.get(v)),
    error,
    maps: {
      color: material.getBaseColorTexture(),
      rough: material.getMetallicRoughnessTexture(),
      normal: material.getNormalTexture(),
    },
  };
}
