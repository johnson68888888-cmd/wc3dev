// Installs the baked elders: the portable source under art/legion, the game's file under src/assets/legion, their
// named points in src/legion/sockets.json and their manifest rows.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/elders/pack.mjs <baked folder> [id...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req, sharp } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { io, layout, MeshoptEncoder } from '../pack-kit.mjs';

const { meshopt, resample, reorder } = req('@gltf-transform/functions');
const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const [baked, ...only] = process.argv.slice(2);
const SOCKETS = at('src/legion/sockets.json');
const MANIFEST = at('../../art/manifest.json');
const MAPS = ['color.jpeg', 'rough.jpeg', 'normal.png'];
/** Tripo task and file of the raw art. */
const RAW = {
  C01: ['01a27dda-ac82-7ae5-bf2b-0ba3d0a0d7cb', '17B', 'art/units/champion'],
  C02: ['01a27ddb-1f68-7e6b-9567-bb8e2b5379b2', '18C', 'art/units/camp-leader'],
  W04: ['01a27ee0-83cb-7c6b-8f3a-0bafb4fdd68c', 'E8', null],
};
/** Pixels of the colour map; the others are half as fine. */
const TILE = 2048;

async function gameFile(source) {
  const doc = await io.readBinary(source);
  const root = doc.getRoot();
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }), resample({ tolerance: 2e-4 }));
  layout(doc, root.listMeshes()[0].listPrimitives()[0]);
  for (const t of root.listTextures()) {
    const size = t.getName() === 'color' && root.listSkins().length ? TILE : TILE / 2;
    const image = sharp(Buffer.from(t.getImage())).resize(size, size, { kernel: 'lanczos3' });
    t.setImage(await image.png().toBuffer()).setMimeType('image/png');
  }
  if (!root.listSkins().length) await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  return toKtx2(Buffer.from(await io.writeBinary(doc)));
}

async function install(id) {
  const [task, file, reference] = RAW[id];
  const dir = at(`../../art/legion/${id}`);
  fs.mkdirSync(dir, { recursive: true });
  const source = fs.readFileSync(path.join(baked, `${id}.glb`));
  fs.writeFileSync(path.join(dir, 'source.glb'), source);
  const doc = await io.readBinary(source);
  const root = doc.getRoot();
  root.listTextures().forEach((t, i) => {
    fs.writeFileSync(path.join(dir, MAPS[i]), t.getImage());
  });
  const glb = await gameFile(source);
  fs.writeFileSync(at(`src/assets/legion/${id}.glb`), glb);
  const triangles = root.listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3;
  console.log(id, triangles, 'triangles', source.length, '->', glb.length, 'bytes');
  return {
    name: `legion-${id}`,
    reference: reference && `../../../${reference}/reference.webp`,
    task,
    raw: { file: `${file}.glb`, path: `tripo/${task}/${file}.glb` },
    settings: 'B8',
    game: `legion/${id}.glb`,
    dir: `art/legion/${id}`,
    maps: MAPS,
    clips: root.listAnimations().map((a) => a.getName()),
    joints: root.listSkins().map((s) => s.listJoints().length),
    format: [
      ...(root.listSkins().length ? [] : ['EXT_meshopt_compression', 'KHR_mesh_quantization']),
      'KHR_texture_basisu',
    ],
    triangles,
    bytes: source.length,
    gameBytes: glb.length,
    lodBytes: 0,
    attachment: false,
  };
}

const ids = Object.keys(RAW).filter((id) => !only.length || only.includes(id));
const rows = await Promise.all(ids.map(install));
const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
const fresh = new Set(rows.map((r) => r.name));
manifest.assets = [...manifest.assets.filter((a) => !fresh.has(a.name)), ...rows];
fs.writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
const sockets = JSON.parse(fs.readFileSync(SOCKETS, 'utf8'));
for (const id of ids) {
  const file = path.join(baked, `${id}.json`);
  if (fs.existsSync(file)) sockets[id] = JSON.parse(fs.readFileSync(file, 'utf8'));
}
fs.writeFileSync(SOCKETS, JSON.stringify(sockets));
