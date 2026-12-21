// After repacking the Iron Canyon (tools/pack-canyon.mjs), write each heavy mesh's coarse index (`.lod`): the shadow
// caster of every field actor and building, and the wolves' distant body. All vertex channels stay in the GLB.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { req } from './deps.mjs';
import { canyonLod } from './profiles.mjs';

const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = req('meshoptimizer');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

/** An accessor as plain floats (the pack quantizes positions and texture coordinates). */
function floats(a) {
  const n = a.getElementSize();
  const out = new Float32Array(a.getCount() * n);
  const el = [];
  for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, el), i * n);
  return out;
}

for (const [key, [full, target]] of Object.entries(canyonLod)) {
  const base = fileURLToPath(new URL(`../../src/assets/canyon/${key}`, import.meta.url));
  const doc = await io.read(`${base}.glb`);
  // the game picks the same primitive: the one with the most indices
  const p = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((a, b) => (b.getIndices().getCount() > a.getIndices().getCount() ? b : a));
  const indices = Uint32Array.from(p.getIndices().getArray());
  if (indices.length !== 3 * full) throw Error(`${key}: ${indices.length / 3} triangles, profile says ${full}`);
  const [low, error] = MeshoptSimplifier.simplifyWithAttributes(
    indices,
    floats(p.getAttribute('POSITION')),
    3,
    floats(p.getAttribute('TEXCOORD_0')),
    2,
    [0.08, 0.08],
    null,
    3 * target,
    0.05,
    ['Permissive', 'Prune'],
  );
  const count = Buffer.alloc(4);
  count.writeUInt32LE(low.length);
  fs.writeFileSync(`${base}.lod`, Buffer.concat([count, MeshoptEncoder.encodeIndexBuffer(low, low.length, 4)]));
  console.log(key, low.length / 3, error);
}
