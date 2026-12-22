// Rebuild a runtime asset from its portable glTF and matching PBR tiles. See art/README.md.
import fs from 'node:fs';
import path from 'node:path';
import { req } from './characters/deps.mjs';
import { neutralIndex } from './characters/neutral-index.mjs';
import { prepareNeutral } from './characters/prepare-neutral.mjs';
import { toKtx2 } from './ktx2.mjs';

const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = req('meshoptimizer');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTTextureWebP } = req('@gltf-transform/extensions');
const { meshopt } = req('@gltf-transform/functions');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});
function elements(attr) {
  const stride = attr.getElementSize();
  const data = new Float32Array(stride * attr.getCount());
  const v = [];
  for (let i = 0; i < attr.getCount(); i++) data.set(attr.getElement(i, v), i * stride);
  return data;
}
function levels(mesh) {
  const p = mesh.listPrimitives()[0];
  const pos = elements(p.getAttribute('POSITION'));
  const uv = elements(p.getAttribute('TEXCOORD_0'));
  const ix = Uint32Array.from(p.getIndices().getArray());
  const flags = ['Permissive', 'Prune'];
  const [lo] = MeshoptSimplifier.simplifyWithAttributes(
    ix,
    pos,
    3,
    uv,
    2,
    [3, 3],
    null,
    3 * Math.floor((ix.length * 0.3) / 3),
    0.13,
    flags,
  );
  const [sh] = MeshoptSimplifier.simplify(ix, pos, 3, 3 * Math.floor((ix.length * 0.045) / 3), 0.07, flags);
  const a = MeshoptEncoder.encodeIndexBuffer(lo, lo.length, 4);
  const b = MeshoptEncoder.encodeIndexBuffer(sh, sh.length, 4);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(lo.length);
  header.writeUInt32LE(a.length, 4);
  header.writeUInt32LE(sh.length, 8);
  return Buffer.concat([header, a, b]);
}
function quantizeWeights(doc) {
  for (const m of doc.getRoot().listMeshes())
    for (const p of m.listPrimitives()) {
      const weights = p.getAttribute('WEIGHTS_0');
      if (weights)
        weights.setArray(Uint16Array.from(weights.getArray(), (v) => Math.round(v * 65535))).setNormalized(true);
    }
}

function woodSize(row) {
  return !row.clips.length || row.name === 'crown-stag' ? 2048 : 1536;
}
async function pack(row, out) {
  const doc = await io.read(path.join(row.dir, 'source.glb'));
  for (const [i, t] of doc.getRoot().listTextures().entries()) {
    const file = row.maps[i];
    t.setImage(fs.readFileSync(path.join(row.dir, file))).setMimeType(`image/${file.split('.').at(-1)}`);
  }
  if (row.maps.some((file) => file.endsWith('.webp'))) doc.createExtension(EXTTextureWebP).setRequired(true);
  const wood = /^thornwood\/[^/]+\.glb$/.test(row.game);
  const key = wood || row.game.startsWith('canyon/') ? path.basename(row.game, '.glb') : undefined;
  const { quantizeNormal } = key
    ? await prepareNeutral(doc, key, wood ? woodSize(row) : undefined)
    : { quantizeNormal: 12 };
  if (row.format.includes('EXT_meshopt_compression')) {
    await doc.transform(
      meshopt({
        encoder: MeshoptEncoder,
        level: 'medium',
        quantizeTexcoord: 14,
        quantizePosition: 16,
        quantizeNormal,
      }),
    );
  } else quantizeWeights(doc);
  const packed = await io.writeBinary(doc);
  const packedDoc = await io.readBinary(packed);
  const result = packedDoc.getRoot();
  const triangles = result
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  if (triangles !== (row.gameTriangles ?? row.triangles)) throw Error(`Topology changed: ${row.name}`);
  const bytes = await toKtx2(Buffer.from(packed));
  const file = path.join(out, row.game);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
  if (row.lodBytes) {
    const lod = key ? neutralIndex(packedDoc, key) : levels(result.listMeshes()[0]);
    fs.writeFileSync(file.replace(/\.glb$/, '.lod'), lod);
  }
  console.log(row.game, triangles, bytes.length);
}
const [out, ...names] = process.argv.slice(2);
if (!out) throw Error('Provide the output directory, then optional asset names');
const { assets } = JSON.parse(fs.readFileSync('art/manifest.json'));
const selected = assets.filter((a) => a.game && !a.attachment && (!names.length || names.includes(a.name)));
if (names.some((n) => !selected.some((a) => a.name === n)))
  throw Error(`Unknown asset or embedded prop: ${names.join(', ')}`);
for (const row of selected) await pack(row, out);
