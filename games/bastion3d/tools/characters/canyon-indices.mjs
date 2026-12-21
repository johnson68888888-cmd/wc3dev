// After packing either neutral batch, write each main mesh's coarse index (`.lod`): the shadow
// caster of every field actor and building, and the wolves' distant body. All vertex channels stay in the GLB.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { req } from './deps.mjs';
import { neutralIndex } from './neutral-index.mjs';
import { canyonLod, thornwoodLod } from './profiles.mjs';

const { MeshoptDecoder } = req('meshoptimizer');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const forest = process.argv.includes('--thornwood');
const folder = (key) =>
  forest && fs.existsSync(new URL(`../../src/assets/thornwood/${key}.glb`, import.meta.url))
    ? 'assets/thornwood'
    : forest
      ? 'dev/thornwood'
      : 'assets/canyon';
for (const key of Object.keys(forest ? thornwoodLod : canyonLod)) {
  const base = fileURLToPath(new URL(`../../src/${folder(key)}/${key}`, import.meta.url));
  const doc = await io.read(`${base}.glb`);
  const index = neutralIndex(doc, key);
  fs.writeFileSync(`${base}.lod`, index);
  console.log(key, index.readUInt32LE(0) / 3);
}
