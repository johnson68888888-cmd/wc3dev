// Build the optional model-lab fixtures from the approved, portable Iron Canyon previews.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req, sharp } from './characters/deps.mjs';
import { toKtx2 } from './ktx2.mjs';

const { MeshoptDecoder, MeshoptEncoder } = req('meshoptimizer');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { meshopt } = req('@gltf-transform/functions');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});
const root = process.argv[2];
if (!root) throw Error('Pass the portable Iron Canyon directory containing manifest.json');
const folder = fileURLToPath(new URL('../src/dev/iron/', import.meta.url));
fs.mkdirSync(folder, { recursive: true });
const rows = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8').replace(/^\uFEFF/, ''));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function pack(row, source) {
  const doc = await io.readBinary(source);
  for (const t of doc.getRoot().listTextures()) {
    const size = row.motion ? 1536 : 1024;
    const tex = await sharp(t.getImage()).resize(size, size, { withoutEnlargement: true }).png().toBuffer();
    t.setImage(tex).setMimeType('image/png');
  }
  await doc.transform(
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      quantizeTexcoord: 14,
      quantizePosition: 16,
      quantizeNormal: 12,
    }),
  );
  return toKtx2(Buffer.from(await io.writeBinary(doc)));
}

const records = [];
for (const row of rows) {
  const input = row.motion || row.preview;
  const bytes = fs.readFileSync(path.join(root, row.key, input));
  const source = sha(bytes);
  const expected = row.motion ? row.animatedSha256 : row.previewGlbSha256;
  if (source !== expected) throw Error(`Unexpected source for ${row.key}`);
  const target = path.join(folder, `${row.key}.glb`);
  fs.writeFileSync(target, await pack(row, bytes));
  const packed = fs.readFileSync(target);
  records.push({ key: row.key, tripo: row.taskId, input, source, packed: sha(packed) });
  console.log(row.key, packed.length);
}
fs.writeFileSync(path.join(folder, 'sources.json'), `${JSON.stringify(records, null, 2)}\n`);
