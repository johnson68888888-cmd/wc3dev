// Installs the baked duty actors: the portable source under art/legion, the game's file with KTX2 textures and its
// coarse index under src/assets/legion, and their manifest entries.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/duty/pack.mjs <delivery folder> <baked folder> [id...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req, sharp } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';

const { dequantize, meshopt, resample, reorder } = req('@gltf-transform/functions');

const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const [delivery, baked, ...only] = process.argv.slice(2);
const ART = at('../../art/');
const GAME = at('src/assets/legion/');
/** Triangles of the distant body and shadow caster; loose equipment has none. */
const COARSE = { H01: 4500, H02: 4000, H03: 4200, H04: 6500 };
const IDS = ['H01', 'H01T', 'H02', 'H02L', 'H03', 'H04', 'H04W', 'H04B'];
// Pass "-" as the baked folder for the four static hatchery attachments.
const RELICS = { A01: 8500, A02: 6000, A04: 11000 };
const MAPS = ['color-0.jpeg', 'metalrough-1.jpeg', 'normal-2.png'];
const TILE = 1024;

async function gameFile(source, id) {
  const doc = await io.readBinary(source);
  const root = doc.getRoot();
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }), resample({ tolerance: 2e-4 }));
  const prim = root.listMeshes()[0].listPrimitives()[0];
  layout(doc, prim);
  for (const t of root.listTextures())
    t.setImage(
      await sharp(Buffer.from(t.getImage())).resize(TILE, TILE, { kernel: 'lanczos3' }).png().toBuffer(),
    ).setMimeType('image/png');
  let lod = COARSE[id] && coarse(prim, COARSE[id]);
  if (!root.listSkins().length) await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const packed = await io.writeBinary(doc);
  if (id in RELICS) {
    // Static mesh compression reorders vertices. Simplify in the delivered vertex order.
    const decoded = await io.readBinary(packed);
    await decoded.transform(dequantize());
    lod = coarse(decoded.getRoot().listMeshes()[0].listPrimitives()[0], RELICS[id]);
  }
  return { glb: await toKtx2(Buffer.from(packed)), lod };
}

async function install(id) {
  const from = path.join(delivery, 'models', id);
  const dir = path.join(ART, 'legion', id);
  fs.mkdirSync(dir, { recursive: true });
  const source = fs.readFileSync(id in RELICS ? path.join(from, 'source.glb') : path.join(baked, `${id}.glb`));
  fs.writeFileSync(path.join(dir, 'source.glb'), source);
  for (const f of [...MAPS, 'reference.jpeg']) fs.copyFileSync(path.join(from, f), path.join(dir, f));
  const { glb, lod } = await gameFile(source, id);
  fs.writeFileSync(path.join(GAME, `${id}.glb`), glb);
  if (lod) fs.writeFileSync(path.join(GAME, `${id}.lod`), lod);
  const doc = await io.readBinary(source);
  const root = doc.getRoot();
  const row = {
    name: `legion-${id}`,
    reference: 'reference.jpeg',
    task: JSON.parse(fs.readFileSync(path.join(from, 'manifest.json'), 'utf8')).taskId,
    raw: null,
    settings: 'B8',
    game: `legion/${id}.glb`,
    dir: `art/legion/${id}`,
    maps: MAPS,
    clips: root.listAnimations().map((a) => a.getName()),
    joints: root.listSkins().map((s) => s.listJoints().length),
    format: [
      ...(id in COARSE || id === 'H04B' ? [] : ['EXT_meshopt_compression', 'KHR_mesh_quantization']),
      'KHR_texture_basisu',
    ],
    triangles: root.listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3,
    bytes: source.length,
    gameBytes: glb.length,
    lodBytes: lod?.length ?? 0,
    attachment: false,
  };
  console.log(id, row.triangles, 'triangles', row.gameBytes, 'bytes', lod ? `coarse ${lod.readUInt32LE(0) / 3}` : '');
  return row;
}

const batch = baked === '-' ? Object.keys(RELICS) : IDS;
const rows = await Promise.all(batch.filter((id) => !only.length || only.includes(id)).map(install));
const file = path.join(ART, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
const fresh = new Set(rows.map((r) => r.name));
manifest.assets = [...manifest.assets.filter((a) => !fresh.has(a.name)), ...rows];
fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
