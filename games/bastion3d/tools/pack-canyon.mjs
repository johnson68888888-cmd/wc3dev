// Build the Iron Canyon field pack or the lab-only Thornwood pack from approved portable GLBs.
// After repacking Iron Canyon, refresh its coarse indices with characters/canyon-indices.mjs.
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
if (!root) throw Error('Pass the portable directory for the selected collection');
const forest = process.argv.includes('--thornwood');
const folder = fileURLToPath(new URL(forest ? '../src/dev/thornwood/' : '../src/assets/canyon/', import.meta.url));
fs.mkdirSync(folder, { recursive: true });
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, ''));
function thornwood({ id, actor, cat }) {
  const m = read(`stats/${id}-file.json`);
  const motion = actor ? `motion/${id}.glb` : undefined;
  return {
    key: id,
    taskId: m.taskId,
    motion,
    preview: `prepared/${id}/source.glb`,
    previewGlbSha256: m.portableHash,
    animatedSha256: motion ? read(`motion/${id}.json`).sha256 : undefined,
    resolution: id === 'crown-stag' || cat === '中立建筑' ? 2048 : actor ? 1536 : 1024,
  };
}
const rows = forest ? read('catalog.json').map(thornwood) : read('manifest.json');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

const guardian = (key) => ['caldera', 'magma-colossus'].includes(key);

// Keep all animation nodes. Only weighted joints need a shader matrix, so both Tripo rigs fit the hero palette.
function compactPalette(doc) {
  const root = doc.getRoot();
  const [skin] = root.listSkins();
  const [mesh] = root.listMeshes();
  if (root.listSkins().length !== 1 || root.listMeshes().length !== 1 || mesh.listPrimitives().length !== 1)
    throw Error('Expected a single guardian skin and mesh');
  const [part] = mesh.listPrimitives();
  const ids = part.getAttribute('JOINTS_0').getArray();
  const weights = part.getAttribute('WEIGHTS_0').getArray();
  const used = new Set(ids.filter((_, i) => weights[i] > 0));
  const bind = skin.getInverseBindMatrices();
  const matrices = bind.getArray();
  const remap = new Map();
  for (const [i, joint] of skin.listJoints().entries()) {
    if (!used.has(i)) skin.removeJoint(joint);
    else {
      matrices.copyWithin(remap.size * 16, i * 16, i * 16 + 16);
      remap.set(i, remap.size);
    }
  }
  bind.setArray(matrices.slice(0, remap.size * 16));
  for (let i = 0; i < ids.length; i++) ids[i] = remap.get(ids[i]) ?? 0;
}

async function pack(row, source) {
  const doc = await io.readBinary(source);
  if (guardian(row.key)) compactPalette(doc);
  for (const t of doc.getRoot().listTextures()) {
    const size = row.resolution ?? (row.key === 'caldera' ? 2048 : row.motion ? 1536 : 1024);
    const tex = await sharp(t.getImage()).resize(size, size, { withoutEnlargement: true }).png().toBuffer();
    t.setImage(tex).setMimeType('image/png');
  }
  await doc.transform(
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      quantizeTexcoord: 14,
      quantizePosition: 16,
      quantizeNormal: guardian(row.key) ? 8 : 12,
    }),
  );
  return toKtx2(Buffer.from(await io.writeBinary(doc)));
}

const records = [];
const manifest = path.join(folder, 'sources.json');
// Only opt in for an asset-only change. A full repack also picks up encoder and texture budget changes.
const prior =
  process.argv.includes('--changed') && fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, 'utf8')) : [];
const cached = new Map(prior.map((row) => [row.key, row]));
for (const row of rows) {
  const input = row.motion || row.preview;
  const bytes = fs.readFileSync(path.join(root, forest ? '' : row.key, input));
  const source = sha(bytes);
  const expected = row.motion ? row.animatedSha256 : row.previewGlbSha256;
  if (source !== expected) throw Error(`Unexpected source for ${row.key}`);
  const target = path.join(folder, `${row.key}.glb`);
  const last = cached.get(row.key);
  if (last?.source === source && fs.existsSync(target) && sha(fs.readFileSync(target)) === last.packed) {
    records.push({ key: row.key, tripo: row.taskId, input, source, packed: last.packed });
    continue;
  }
  fs.writeFileSync(target, await pack(row, bytes));
  const packed = fs.readFileSync(target);
  records.push({ key: row.key, tripo: row.taskId, input, source, packed: sha(packed) });
  console.log(row.key, packed.length);
}
fs.writeFileSync(manifest, `${JSON.stringify(records, null, 2)}\n`);
