// Files the calamities under art/: each model as plain glTF 2.0 with its maps and reference, and its manifest entry.
// Usage (GLTF_TOOLS set, after the bakes): node tools/calamity/register.mjs <delivery> <rigged> [ID ...]
import fs from 'node:fs';
import path from 'node:path';
import { sharp } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { at } from './kit.mjs';

const [delivery, rigged, ...only] = process.argv.slice(2);
const ART = at('../../art/');
const GAME = at('src/assets/calamity/');
const listed = JSON.parse(fs.readFileSync(path.join(delivery, 'manifest.json')));
/** A delivery of many in folders of their own, or of one body that takes another's place and its name. */
const assets = listed.assets ?? [
  { id: listed.replaces, taskId: listed.tripo.taskId, portable: 'source.glb', picture: listed.reference },
];

async function writeMaps(root, dir) {
  const m = root.listMaterials()[0];
  const slots = {
    baseColor: m.getBaseColorTexture(),
    metallicRoughness: m.getMetallicRoughnessTexture(),
    normal: m.getNormalTexture(),
  };
  const names = [];
  for (const [slot, texture] of Object.entries(slots)) {
    const png = slot === 'normal';
    const image = sharp(Buffer.from(texture.getImage()));
    const data = await (png ? image.png({ compressionLevel: 9 }) : image.jpeg({ quality: 95 })).toBuffer();
    texture.setImage(data).setMimeType(png ? 'image/png' : 'image/jpeg');
    names.push(`${slot}.${png ? 'png' : 'jpeg'}`);
    fs.writeFileSync(path.join(dir, names.at(-1)), data);
  }
  return names;
}
/** Pieces cut out of another model's delivery. */
const PART_OF = { C02: 'B02', C23: 'R23' };
async function register(id) {
  const own = assets.find((a) => a.id === (PART_OF[id] ?? id));
  const from = path.join(delivery, path.dirname(own.portable));
  const dir = path.join(ART, 'calamity', id);
  fs.mkdirSync(dir, { recursive: true });
  const moving = path.join(rigged, `${id}.glb`);
  const doc = await io.readBinary(fs.readFileSync(fs.existsSync(moving) ? moving : path.join(from, 'source.glb')));
  const root = doc.getRoot();
  const maps = await writeMaps(root, dir);
  const source = Buffer.from(await io.writeBinary(doc));
  fs.writeFileSync(path.join(dir, 'source.glb'), source);
  const picture = own.picture ?? fs.readdirSync(from).find((f) => f.startsWith('reference.'));
  const reference = `reference${path.extname(picture)}`;
  for (const f of fs.readdirSync(dir)) if (f.startsWith('reference.') && f !== reference) fs.rmSync(path.join(dir, f));
  fs.copyFileSync(path.join(from, picture), path.join(dir, reference));
  const game = fs.readFileSync(path.join(GAME, `${id}.glb`));
  const { extensionsUsed } = JSON.parse(game.toString('utf8', 20, 20 + game.readUInt32LE(12)));
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  return {
    name: `calamity-${id}`,
    reference,
    task: own.taskId,
    raw: null,
    settings: own.preset ?? 'B8',
    game: `calamity/${id}.glb`,
    dir: `art/calamity/${id}`,
    maps,
    clips: root.listAnimations().map((a) => a.getName()),
    joints: root.listSkins().map((s) => s.listJoints().length),
    format: extensionsUsed,
    triangles: prims.reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
    bytes: source.length,
    gameBytes: game.length,
    lodBytes: fs.statSync(path.join(GAME, `${id}.lod`)).size,
    attachment: false,
  };
}
const ids = fs
  .readdirSync(GAME)
  .filter((f) => f.endsWith('.glb'))
  .map((f) => f.slice(0, -4));
const rows = await Promise.all(ids.filter((id) => !only.length || only.includes(id)).map(register));
const file = path.join(ART, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
const fresh = new Set(rows.map((r) => r.name));
manifest.assets = [...manifest.assets.filter((a) => !fresh.has(a.name)), ...rows];
fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
for (const r of rows) console.log(r.name, r.triangles, 'triangles', (r.bytes / 1e6).toFixed(1), 'MB');
