// Installs the sunken court: portable sources under art/tide, the lab's files with KTX2 textures and coarse indices
// under src/assets/tide, their manifest entries, and the clip times the rules read (src/data/tide-clips.json).
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/tide/pack.mjs <delivery folder> <baked folder> [id...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req, sharp } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { cutLock } from './lock.mjs';

const { dequantize, meshopt, resample, reorder } = req('@gltf-transform/functions');
const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const [delivery, baked, ...only] = process.argv.slice(2);
const ART = at('../../art/');
const GAME = at('src/assets/tide/');
/** Triangles of the distant body and shadow caster. */
const BODIES = { QE: 9000, T1: 6500, PB: 4500, HB: 4500, C2: 6000, JA: 5500, V2: 9000 };
const WEAPONS = ['E7', 'W1', 'W3', 'W4'];
const HALLS = { B1: 14000, B2: 11000, B3: 9000, B4: 9000, B5: 5000 };
/** Texture edge: the empress, her leviathan and the buildings fill the picture. */
const tile = (id) => (['QE', 'V2'].includes(id) || id in HALLS ? 2048 : 1024);
const MAPS = ['baseColor.jpeg', 'metallicRoughness.jpeg', 'normal.png'];
const entries = JSON.parse(fs.readFileSync(path.join(delivery, '王庭交接清单.json'), 'utf8')).entries;

const largest = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .map((m) => m.listPrimitives()[0])
    .sort((a, b) => b.getIndices().getCount() - a.getIndices().getCount())[0];

async function gameFile(source, id) {
  const doc = await io.readBinary(source);
  const root = doc.getRoot();
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }), resample({ tolerance: 2e-4 }));
  const size = tile(id);
  for (const t of root.listTextures())
    t.setImage(
      await sharp(Buffer.from(t.getImage())).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer(),
    ).setMimeType('image/png');
  let lod;
  if (id in BODIES) {
    const prim = largest(doc);
    layout(doc, prim);
    lod = coarse(prim, BODIES[id]);
    return { glb: await toKtx2(Buffer.from(await io.writeBinary(doc))), lod };
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const packed = await io.writeBinary(doc);
  if (id in HALLS) {
    // Static mesh compression reorders vertices: simplify in the delivered order.
    const decoded = await io.readBinary(packed);
    await decoded.transform(dequantize());
    lod = coarse(largest(decoded), HALLS[id]);
  }
  return { glb: await toKtx2(Buffer.from(packed)), lod };
}

async function install(id) {
  const entry = entries.find((e) => e.id === id && e.status !== '旧版') ?? {};
  const from = path.join(delivery, path.dirname(entry.portable));
  const dir = path.join(ART, 'tide', id);
  fs.mkdirSync(dir, { recursive: true });
  let source = fs.readFileSync(id in HALLS ? path.join(delivery, entry.portable) : path.join(baked, `${id}.glb`));
  if (id === 'B4') {
    const whole = await io.readBinary(source);
    console.log('lock', cutLock(whole));
    source = Buffer.from(await io.writeBinary(whole));
  }
  fs.writeFileSync(path.join(dir, 'source.glb'), source);
  const maps = MAPS.filter((f) => fs.existsSync(path.join(from, f)));
  for (const f of maps) fs.copyFileSync(path.join(from, f), path.join(dir, f));
  const reference = `reference${path.extname(entry.reference)}`;
  fs.copyFileSync(path.join(delivery, entry.reference), path.join(dir, reference));
  const { glb, lod } = await gameFile(source, id);
  fs.writeFileSync(path.join(GAME, `${id}.glb`), glb);
  if (lod) fs.writeFileSync(path.join(GAME, `${id}.lod`), lod);
  const root = (await io.readBinary(source)).getRoot();
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  const triangles = prims.reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  console.log(id, entry.name, triangles, 'triangles', glb.length, 'bytes', maps.length, 'maps');
  return {
    name: `tide-${id}`,
    reference,
    task: entry.task ?? null,
    raw: null,
    settings: 'B8',
    game: `tide/${id}.glb`,
    dir: `art/tide/${id}`,
    maps,
    clips: root.listAnimations().map((a) => a.getName()),
    joints: root.listSkins().map((s) => s.listJoints().length),
    format: [...(id in BODIES ? [] : ['EXT_meshopt_compression', 'KHR_mesh_quantization']), 'KHR_texture_basisu'],
    triangles,
    bytes: source.length,
    gameBytes: glb.length,
    lodBytes: lod?.length ?? 0,
    attachment: false,
  };
}

/** What the rules need of each clip: length, blows, stride and where the weapon's head is at each blow. */
function times() {
  const out = {};
  for (const id of Object.keys(BODIES)) {
    const { clips } = JSON.parse(fs.readFileSync(path.join(baked, `${id}.json`), 'utf8'));
    out[id] = Object.fromEntries(
      Object.entries(clips).map(([name, { seconds, stride, hits, tip }]) => [
        name,
        { seconds, ...(stride && { stride }), ...(hits && { hits }), ...(tip && { tip }) },
      ]),
    );
  }
  fs.writeFileSync(at('src/data/tide-clips.json'), `${JSON.stringify(out, null, 2)}\n`);
}

fs.mkdirSync(GAME, { recursive: true });
times();
const ids = [...Object.keys(BODIES), ...WEAPONS, ...Object.keys(HALLS)].filter(
  (id) => !only.length || only.includes(id),
);
const rows = [];
for (let k = 0; k < ids.length; k += 4) rows.push(...(await Promise.all(ids.slice(k, k + 4).map(install))));
const file = path.join(ART, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
const fresh = new Set(rows.map((r) => r.name));
manifest.assets = [...manifest.assets.filter((a) => !fresh.has(a.name)), ...rows];
fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
