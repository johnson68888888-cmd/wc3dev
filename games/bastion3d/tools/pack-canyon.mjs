// Build the Iron Canyon field pack or the Thornwood pack from approved portable GLBs.
// Refresh the corresponding coarse indices with characters/canyon-indices.mjs after either batch.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req } from './characters/deps.mjs';
import { prepareNeutral } from './characters/prepare-neutral.mjs';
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
/** Shipped models are shared with the lab. */
const manifestFile = new URL('../../../art/manifest.json', import.meta.url);
const shipped = new Set(JSON.parse(fs.readFileSync(manifestFile, 'utf8')).assets.map((a) => a.game));
const home = (key) =>
  shipped.has(`thornwood/${key}.glb`) ? fileURLToPath(new URL('../src/assets/thornwood/', import.meta.url)) : folder;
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

// Optional uncompressed handoff, kept outside the repository and independent of the authored masters.
async function portable(doc, key) {
  const dest = process.env.NEUTRAL_EXPORT;
  if (!dest) return;
  const dir = path.join(dest, key);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${key}.glb`), await io.writeBinary(doc));
  for (const [i, t] of doc.getRoot().listTextures().entries())
    fs.writeFileSync(path.join(dir, `${i}.png`), t.getImage());
}

async function pack(row, source) {
  const doc = await io.readBinary(source);
  const { triangles, quantizeNormal } = await prepareNeutral(doc, row.key, row.resolution);
  await portable(doc, row.key);
  await doc.transform(
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      quantizeTexcoord: 14,
      quantizePosition: 16,
      quantizeNormal,
    }),
  );
  return { triangles, glb: await toKtx2(Buffer.from(await io.writeBinary(doc))) };
}

const records = [];
const manifest = path.join(folder, 'sources.json');
// Only opt in for an asset-only change. A full repack also picks up encoder and texture budget changes.
const only = process.argv
  .find((a) => a.startsWith('--only='))
  ?.slice(7)
  .split(',');
for (const key of only ?? []) if (!rows.some((r) => r.key === key)) throw Error(`Unknown model: ${key}`);
const prior =
  (only || process.argv.includes('--changed')) && fs.existsSync(manifest)
    ? JSON.parse(fs.readFileSync(manifest, 'utf8'))
    : [];
const cached = new Map(prior.map((row) => [row.key, row]));
for (const row of rows) {
  const input = row.motion || row.preview;
  const bytes = fs.readFileSync(path.join(root, forest ? '' : row.key, input));
  const source = sha(bytes);
  const expected = row.motion ? row.animatedSha256 : row.previewGlbSha256;
  if (source !== expected) throw Error(`Unexpected source for ${row.key}`);
  const target = path.join(home(row.key), `${row.key}.glb`);
  const original = fs.readFileSync(new URL(`../src/dev/neutral-originals/${row.key}.glb`, import.meta.url));
  const last = cached.get(row.key);
  if (
    !only?.includes(row.key) &&
    last?.source === source &&
    last.original === sha(original) &&
    last.triangles &&
    fs.existsSync(target) &&
    sha(fs.readFileSync(target)) === last.packed
  ) {
    records.push(last);
    continue;
  }
  const { glb, triangles } = await pack(row, bytes);
  fs.writeFileSync(target, glb);
  records.push({
    key: row.key,
    tripo: row.taskId,
    input,
    source,
    original: sha(original),
    packed: sha(glb),
    triangles,
  });
  console.log(row.key, triangles, glb.length);
}
fs.writeFileSync(manifest, `${JSON.stringify(records, null, 2)}\n`);
