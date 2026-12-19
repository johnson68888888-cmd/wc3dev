// After repacking a crowd or soldier GLB, refresh its coarse index buffer (distant LOD and shadow caster).
// All vertex channels stay in the GLB.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { req } from './deps.mjs';

const { MeshoptEncoder, MeshoptSimplifier } = req('meshoptimizer');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const ZOMBIES = ['walker-a', 'walker-b', 'camp-leader', 'bloat', 'ram', 'spitter', 'witch', 'runner', 'elite'];
const SOLDIERS = ['firebearer', 'guardsman', 'mortar', 'priest', 'ranger-unit', 'sniper'];
for (const name of [...ZOMBIES, 'fatty', 'champion', 'breaker', ...SOLDIERS]) {
  const base = fileURLToPath(new URL(`../../src/assets/models/${name}`, import.meta.url));
  const doc = await io.read(`${base}.glb`);
  const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const indices = Uint32Array.from(p.getIndices().getArray());
  const [low, error] = MeshoptSimplifier.simplifyWithAttributes(
    indices,
    p.getAttribute('POSITION').getArray(),
    3,
    p.getAttribute('TEXCOORD_0').getArray(),
    2,
    [0.08, 0.08],
    null,
    3 * 1250,
    0.025,
    ['Permissive', 'Prune'],
  );
  const count = Buffer.alloc(4);
  count.writeUInt32LE(low.length);
  fs.writeFileSync(`${base}.lod`, Buffer.concat([count, MeshoptEncoder.encodeIndexBuffer(low, low.length, 4)]));
  console.log(name, low.length / 3, error);
}
