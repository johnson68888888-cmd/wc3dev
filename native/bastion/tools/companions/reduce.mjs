// Reduce the B8 download in its original UV islands and never across a seam: a face that spans two islands shows
// strips of foreign colour. Save a plain intermediate for posing and skin refinement.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { req } from '../../../../games/bastion3d/tools/characters/deps.mjs';

const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { dequantize } = req('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptSimplifier: S } = req('meshoptimizer');
const work = process.env.ORIGINALS;
const budget = {
  ossuary: 72000,
  vajra: 62000,
  rider: 34000,
  charger: 70000,
  panther: 48000,
  dragon: 77000,
  swallow: 24000,
  crane: 41000,
  tiger: 53000,
  serpent: 52000,
  kun: 74000,
  elephant: 70000,
  fox: 44000,
  rhino: 64000,
  lance: 9400,
  shell: 22000,
  cleaver: 20000,
  lantern: 13500,
  siegebow: 26000,
  thunderer: 42000,
};
await Promise.all([MeshoptDecoder.ready, S.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const plain = new NodeIO();

function reduce(p, limit) {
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
    0.012,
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

for (const key of process.argv.slice(2)) {
  const path = join(work, `${key}.glb`);
  const doc = await io.read(path);
  const root = doc.getRoot();
  await doc.transform(dequantize());
  for (const ext of root.listExtensionsUsed()) ext.dispose();
  const p = root.listMeshes()[0].listPrimitives()[0];
  if (root.listMeshes().length !== 1 || root.listMeshes()[0].listPrimitives().length !== 1)
    throw Error(`Review ${key}`);
  const record = reduce(p, budget[key]);
  const a = p.getAttribute('POSITION');
  const lo = a.getMin([]);
  const hi = a.getMax([]);
  const bounds = [...lo, ...hi].map((v) => Number(v.toFixed(3)));
  console.log(key, JSON.stringify({ ...record, bounds }));
  const base = join(work, 'posed', key);
  mkdirSync(base, { recursive: true });
  writeFileSync(join(base, 'stats.json'), JSON.stringify({ ...record, bytes: readFileSync(path).length }));
  await plain.write(join(base, 'plain.glb'), doc);
}
