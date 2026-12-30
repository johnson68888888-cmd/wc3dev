// Thin a Tripo original in its own UV islands and never across a seam: a face that spans two islands shows strips of
// foreign colour. Shared by the companions and the factions.
import { req } from '../../../../games/bastion3d/tools/characters/deps.mjs';

const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { dequantize } = req('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptSimplifier: S } = req('meshoptimizer');
await Promise.all([MeshoptDecoder.ready, S.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
export const plain = new NodeIO();

/** The one surface of an original, as plain numbers. */
export async function open(path) {
  const doc = await io.read(path);
  const root = doc.getRoot();
  await doc.transform(dequantize());
  for (const ext of root.listExtensionsUsed()) ext.dispose();
  const [mesh, ...more] = root.listMeshes();
  if (more.length || mesh.listPrimitives().length !== 1) throw Error(`Review ${path}`);
  return { doc, p: mesh.listPrimitives()[0] };
}

/** `slack`: how far the surface may move, as a share of the body. */
export function reduce(p, limit, slack = 0.012) {
  const pos = p.getAttribute('POSITION').getArray();
  const uv = p.getAttribute('TEXCOORD_0').getArray();
  const normal = p.getAttribute('NORMAL').getArray();
  const attr = new Float32Array((5 * pos.length) / 3);
  for (let v = 0; v < pos.length / 3; v++) {
    for (let i = 0; i < 3; i++) attr[5 * v + i] = normal[3 * v + i];
    for (let i = 0; i < 2; i++) attr[5 * v + 3 + i] = uv[2 * v + i];
  }
  const input = Uint32Array.from(p.getIndices().getArray());
  const [indices, error] = S.simplifyWithAttributes(
    input,
    pos,
    3,
    attr,
    5,
    [0.001, 0.001, 0.001, 0.15, 0.15],
    null,
    limit * 3,
    slack,
    ['Prune'],
  );
  const [map, n] = S.compactMesh(indices);
  for (const a of p.listAttributes()) {
    const raw = a.getArray();
    const stride = a.getElementSize();
    const tile = new Float32Array(n * stride);
    for (let i = 0; i < map.length; i++) {
      if (map[i] >= n) continue;
      for (let j = 0; j < stride; j++) tile[map[i] * stride + j] = raw[i * stride + j];
    }
    a.setArray(tile).setNormalized(false);
  }
  p.getIndices().setArray(indices);
  return { source: input.length / 3, reduced: indices.length / 3, error, n };
}
