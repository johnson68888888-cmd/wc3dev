// Decode a single B8 primitive into a +Z unit box and an intermediate surface for remeshing.
import fs from 'node:fs';
import { req } from './deps.mjs';

const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { MeshoptDecoder: D, MeshoptSimplifier: S } = req('meshoptimizer');
await Promise.all([D.ready, S.ready]);
const doc = await new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': D })
  .read(process.argv[2]);
const meshes = doc.getRoot().listMeshes();
if (meshes.length !== 1 || meshes[0].listPrimitives().length !== 1) throw Error('Expected one primitive');
const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const read = (key, n) => {
  const a = p.getAttribute(key);
  const r = new Float32Array(n * a.getCount());
  const tmp = [];
  for (let i = 0; i < a.getCount(); i++) r.set(a.getElement(i, tmp), i * n);
  return r;
};
const pos = read('POSITION', 3);
const norm = read('NORMAL', 3);
const uv = read('TEXCOORD_0', 2);
const idx = new Uint32Array(p.getIndices().getArray());
function turn(a, r) {
  for (let i = 0; i < a.length; i += 3) {
    const x = a[i];
    const z = a[i + 2];
    a[i] = x * Math.cos(r) + z * Math.sin(r);
    a[i + 2] = z * Math.cos(r) - x * Math.sin(r);
  }
}
for (const a of [pos, norm]) turn(a, (Number(process.argv[3]) * Math.PI) / 2);
let scale = Number.POSITIVE_INFINITY;
for (let k = 0; k < 3; k++) {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (let i = k; i < pos.length; i += 3) {
    lo = Math.min(lo, pos[i]);
    hi = Math.max(hi, pos[i]);
  }
  console.log('bounds', lo, hi);
  for (let i = k; i < pos.length; i += 3) pos[i] -= k === 1 ? lo : (lo + hi) / 2;
  scale = Math.min(scale, 1 / (hi - lo));
}
for (let i = 0; i < pos.length; i++) pos[i] *= scale;
for (const [n, a] of Object.entries({ pos, norm, uv, idx })) fs.writeFileSync(`work/${n}.bin`, a);
fs.writeFileSync('work/source.jpg', p.getMaterial().getBaseColorTexture().getImage());
fs.writeFileSync('work/mr.jpg', p.getMaterial().getMetallicRoughnessTexture().getImage());
const remap = S.generatePositionRemap(pos, 3);
for (let i = 0; i < idx.length; i++) idx[i] = remap[idx[i]];
const base = idx.length > 270000 ? S.simplifySloppy(idx, pos, 3, null, 180000 * 3, 0.008)[0] : idx;
fs.writeFileSync('work/base.bin', base);
console.log('source, intermediate', idx.length / 3, base.length / 3);
