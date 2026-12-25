// Installs the things that dress the domains and camps: plain glTF sources under art/dress, the game's files with KTX2
// textures and a coarse index under src/assets/dress, and the rows of art/manifest.json.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/dress/pack.mjs <folder with raw/, tasks.json and the images> [name...]
import fs from 'node:fs';
import path from 'node:path';
import { at, reduce } from '../calamity/kit.mjs';
import { req, sharp } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { PIECES } from './pieces.mjs';

const { dequantize, flatten, prune, reorder } = req('@gltf-transform/functions');
const [delivery, ...only] = process.argv.slice(2);
const tasks = JSON.parse(fs.readFileSync(path.join(delivery, 'tasks.json'), 'utf8'));
const SOLID = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
const EDGE = { baseColor: 1024, normal: 1024, metallicRoughness: 512 };

/** Stands it on its own ground, its middle at the origin, `high` metres tall. */
function stand(prim, high) {
  const P = prim.getAttribute('POSITION');
  const p = Float32Array.from(P.getArray());
  const [lo, hi] = [P.getMin([]), P.getMax([])];
  const size = high / (hi[1] - lo[1]);
  const zero = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  for (let i = 0; i < p.length; i++) p[i] = (p[i] - zero[i % 3]) * size;
  P.setArray(p);
  return [0, 2].map((k) => (hi[k] - lo[k]) * size);
}
/** Writes the material's maps beside the source as fine JPEG and puts the same into the model; returns its slots. */
async function writeMaps(mat, dir) {
  const slots = {
    baseColor: mat.getBaseColorTexture(),
    normal: mat.getNormalTexture(),
    metallicRoughness: mat.getMetallicRoughnessTexture(),
  };
  for (const [slot, t] of Object.entries(slots)) {
    const data = await sharp(Buffer.from(t.getImage())).removeAlpha().jpeg({ quality: 93 }).toBuffer();
    fs.writeFileSync(path.join(dir, `${slot}.jpeg`), data);
    t.setImage(data).setMimeType('image/jpeg');
  }
  return slots;
}
/** The game's file and its coarse index; returns their sizes. */
async function writeGame(doc, prim, slots, name) {
  for (const [slot, t] of Object.entries(slots)) {
    const small = sharp(Buffer.from(t.getImage())).resize(EDGE[slot], EDGE[slot], { kernel: 'lanczos3' });
    t.setImage(await small.png().toBuffer()).setMimeType('image/png');
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }));
  layout(doc, prim);
  const lod = coarse(prim, PIECES[name].far);
  fs.writeFileSync(at(`src/assets/dress/${name}.lod`), lod);
  const glb = await toKtx2(Buffer.from(await io.writeBinary(doc)));
  fs.writeFileSync(at(`src/assets/dress/${name}.glb`), glb);
  return { gameBytes: glb.length, lodBytes: lod.length };
}
async function install(name) {
  const raw = fs.readFileSync(path.join(delivery, 'raw', `${name}.glb`));
  const doc = await io.readBinary(raw);
  await doc.transform(dequantize(), flatten());
  const parts = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
  if (parts.length !== 1) throw Error(`${name}: ${parts.length} parts`);
  const [prim] = parts;
  const rawTriangles = prim.getIndices().getCount() / 3;
  reduce(doc, prim, PIECES[name].near, SOLID);
  const spread = stand(prim, PIECES[name].high);
  for (const n of doc.getRoot().listNodes()) n.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  await doc.transform(prune());
  for (const e of doc.getRoot().listExtensionsUsed()) e.dispose();
  const dir = path.join(at('../../art/'), 'dress', name);
  fs.mkdirSync(dir, { recursive: true });
  const slots = await writeMaps(prim.getMaterial(), dir);
  fs.copyFileSync(path.join(delivery, `${name}.webp`), path.join(dir, 'reference.webp'));
  const source = await io.writeBinary(doc);
  fs.writeFileSync(path.join(dir, 'source.glb'), source);
  const triangles = prim.getIndices().getCount() / 3;
  const sizes = await writeGame(doc, prim, slots, name);
  const file = `${name}.glb`;
  console.error(name, triangles, 'triangles', spread.map((v) => v.toFixed(1)).join(' x '), 'm');
  return {
    name: `dress-${name}`,
    reference: 'reference.webp',
    task: tasks[name],
    raw: { path: `tripo/${tasks[name]}/${file}`, file, bytes: raw.length, triangles: rawTriangles },
    settings: 'dress',
    game: `dress/${file}`,
    dir: `art/dress/${name}`,
    maps: Object.keys(slots).map((slot) => `${slot}.jpeg`),
    clips: [],
    joints: [],
    format: ['KHR_texture_basisu'],
    triangles,
    bytes: source.length,
    ...sizes,
    attachment: false,
  };
}
const rows = [];
for (const name of only.length ? only : Object.keys(PIECES)) rows.push(await install(name));
const file = at('../../art/manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
const fresh = new Set(rows.map((r) => r.name));
manifest.assets = [...manifest.assets.filter((r) => !fresh.has(r.name)), ...rows];
fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
