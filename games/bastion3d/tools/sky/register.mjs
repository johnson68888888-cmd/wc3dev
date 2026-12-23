// Files the sky forge under art/: every model as plain glTF 2.0 with its maps and reference, and its manifest entry.
// Usage (GLTF_TOOLS set, after pack.mjs / dress.mjs): node tools/sky/register.mjs <delivery> <plain> <rigged> [id...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sharp } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { CAST, highMesh } from './cast.mjs';

const [delivery, plain, rigged, ...only] = process.argv.slice(2);
const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const ART = at('../../art/');
const GAME = at('src/assets/sky/');

/** The Tripo task a model came from, by the list beside its delivery folder. */
function taskOf(id) {
  const home = path.join(delivery, path.dirname(highMesh(id)), '../..');
  const list = JSON.parse(fs.readFileSync(path.join(home, id.startsWith('J') ? 'dual-models.json' : 'tasks.json')));
  const own = Array.isArray(list) ? list.find((m) => m.id === id) : (list[id] ?? list.models?.find((m) => m.id === id));
  const task = own?.generate?.task_id ?? own?.task_id ?? own?.task ?? own?.taskId;
  if (typeof task !== 'string') throw Error(`${id}: no task in ${home}`);
  return task;
}
/** Colour and surface as fine JPEG, the normals as they are; returns the file names in the order of the material. */
async function writeMaps(root, dir) {
  const material = root.listMaterials()[0];
  const slots = {
    baseColor: material.getBaseColorTexture(),
    metallicRoughness: material.getMetallicRoughnessTexture(),
    normal: material.getNormalTexture(),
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
async function register(id) {
  const dir = path.join(ART, 'sky', id);
  fs.mkdirSync(dir, { recursive: true });
  const moving = path.join(rigged, `${id}.glb`);
  const doc = await io.readBinary(fs.readFileSync(fs.existsSync(moving) ? moving : path.join(plain, `${id}.glb`)));
  const root = doc.getRoot();
  const maps = await writeMaps(root, dir);
  const source = Buffer.from(await io.writeBinary(doc));
  fs.writeFileSync(path.join(dir, 'source.glb'), source);
  const from = path.join(delivery, path.dirname(highMesh(id)));
  const reference = fs.readdirSync(from).find((f) => f.startsWith('reference.'));
  fs.copyFileSync(path.join(from, reference), path.join(dir, reference));
  const game = fs.readFileSync(path.join(GAME, `${id}.glb`));
  const { extensionsUsed } = JSON.parse(game.toString('utf8', 20, 20 + game.readUInt32LE(12)));
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  return {
    name: `sky-${id}`,
    reference,
    task: taskOf(id),
    raw: null,
    settings: 'B8',
    game: `sky/${id}.glb`,
    dir: `art/sky/${id}`,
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
const ids = Object.keys(CAST).filter((id) => !only.length || only.includes(id));
const rows = [];
for (let k = 0; k < ids.length; k += 6) rows.push(...(await Promise.all(ids.slice(k, k + 6).map(register))));
const file = path.join(ART, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
const fresh = new Set(rows.map((r) => r.name));
manifest.assets = [...manifest.assets.filter((a) => !fresh.has(a.name)), ...rows];
fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(rows.length, 'models,', (rows.reduce((n, r) => n + r.bytes, 0) / 1e6).toFixed(0), 'MB of glTF');
