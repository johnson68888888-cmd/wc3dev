// Installs the arcane court: plain glTF sources under art/arcane, the game's files with KTX2 textures and a coarse
// index under src/assets/arcane, their manifest rows, and the clip times the rules read (src/data/arcane-clips.json).
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/arcane/pack.mjs <delivery>/portable <baked folder> [id...]
import fs from 'node:fs';
import path from 'node:path';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { at, keep, reduce } from '../calamity/kit.mjs';
import { req, sharp } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { FIGURES, HELD, STILLS } from './pieces.mjs';

const { dequantize, prune, reorder, resample } = req('@gltf-transform/functions');
const [delivery, baked, ...only] = process.argv.slice(2);
const ART = at('../../art/');
const GAME = at('src/assets/arcane/');
const SOLID = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
const SKIN = { ...SOLID, JOINTS_0: 4, WEIGHTS_0: 4 };
/** Texture edge: what fills the picture keeps the delivered 2K. */
const tile = (id) => (/^[BFSH]/.test(id) ? 2048 : 1024);
const TINT = { F1: [1.08, 1.02], S03A: [1, 1], S07: [1.16, 1.06] };

const largest = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .sort((a, b) => b.getIndices().getCount() - a.getIndices().getCount())[0];

/** Sets a still piece on its own ground, in metres, its front to +z. */
function place(prim, { size, turn, zero, ahead = 0, level }) {
  const [P, N] = ['POSITION', 'NORMAL'].map((n) => prim.getAttribute(n));
  const spin = new Matrix4().makeRotationY((-turn * Math.PI) / 180);
  if (level)
    spin.multiply(
      new Matrix4().makeRotationFromQuaternion(
        new Quaternion().setFromUnitVectors(
          new Vector3(-level.ahead, 1, -level.right).normalize(),
          new Vector3(0, 1, 0),
        ),
      ),
    );
  const [p, n] = [Float32Array.from(P.getArray()), Float32Array.from(N.getArray())];
  let floor = zero ?? 9;
  if (zero === undefined) for (let i = 1; i < p.length; i += 3) floor = Math.min(floor, p[i]);
  const v = new Vector3();
  for (let i = 0; i < p.length; i += 3) {
    v.set(p[i] - ahead, p[i + 1] - floor, p[i + 2])
      .multiplyScalar(size)
      .applyMatrix4(spin)
      .toArray(p, i);
    v.fromArray(n, i).applyMatrix4(spin).toArray(n, i);
  }
  P.setArray(p);
  N.setArray(n);
}
async function still(id) {
  const spec = STILLS[id];
  const doc = await io.readBinary(fs.readFileSync(path.join(delivery, spec.from ?? id, 'reduced.glb')));
  await doc.transform(dequantize());
  const prim = largest(doc);
  if (spec.only ?? spec.less) keep(doc, prim, spec.only ?? spec.less, !spec.less);
  const has = prim.getIndices().getCount() / 3;
  reduce(doc, prim, Math.min(spec.triangles, has), SOLID);
  place(prim, spec);
  await doc.transform(prune());
  return { doc, prim, far: spec.far };
}
async function moving(id) {
  const doc = await io.readBinary(fs.readFileSync(path.join(baked, `${id}.glb`)));
  await doc.transform(dequantize());
  const prim = largest(doc);
  const [near, far] = FIGURES[id] ?? [HELD[id], 1500];
  reduce(doc, prim, Math.min(near, prim.getIndices().getCount() / 3), id in FIGURES ? SKIN : SOLID);
  await doc.transform(prune(), resample({ tolerance: 2e-4 }));
  return { doc, prim, far };
}

/** The textures at the game's size. The boss's three forms are brought to one brightness. */
async function textures(doc, id) {
  const size = tile(id);
  const [bright, vivid] = TINT[id] ?? [1, 1];
  const mat = largest(doc).getMaterial();
  for (const t of doc.getRoot().listTextures()) {
    let img = sharp(Buffer.from(t.getImage())).removeAlpha();
    if (id in TINT && t === mat.getBaseColorTexture()) img = img.modulate({ brightness: bright, saturation: vivid });
    t.setImage(await img.resize(size, size, { kernel: 'lanczos3' }).png().toBuffer()).setMimeType('image/png');
  }
}

/** The delivery's own maps and picture, filed beside the source. */
async function originals(id, from, dir) {
  const files = fs.readdirSync(path.join(delivery, from));
  const maps = files.filter((f) => /^(baseColor|metallicRoughness|normal)\./.test(f));
  // a part cut from a whole points at the whole's maps
  if (from !== id) return maps.map((f) => `../${from}/${f}`);
  for (const f of maps) fs.copyFileSync(path.join(delivery, from, f), path.join(dir, f));
  const picture = files.find((f) => /^reference\./.test(f));
  if (from === id)
    await sharp(path.join(delivery, from, picture))
      .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toFile(path.join(dir, 'reference.jpeg'));
  return maps;
}

async function install(id) {
  const { doc, prim, far } = await (id in STILLS ? still(id) : moving(id));
  const from = STILLS[id]?.from ?? id;
  const dir = path.join(ART, 'arcane', id);
  fs.mkdirSync(dir, { recursive: true });
  const source = await io.writeBinary(doc);
  fs.writeFileSync(path.join(dir, 'source.glb'), source);
  const maps = await originals(id, from, dir);
  await textures(doc, id);
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }));
  layout(doc, prim);
  const lod = coarse(prim, far);
  fs.writeFileSync(path.join(GAME, `${id}.lod`), lod);
  const glb = await toKtx2(Buffer.from(await io.writeBinary(doc)));
  fs.writeFileSync(path.join(GAME, `${id}.glb`), glb);
  const triangles = prim.getIndices().getCount() / 3;
  console.log(
    id,
    triangles,
    'triangles',
    prim.getAttribute('POSITION').getCount(),
    'vertices',
    (glb.length / 1e6).toFixed(1),
    'MB',
  );
  const { taskId = null } = JSON.parse(fs.readFileSync(path.join(delivery, from, 'manifest.json'), 'utf8'));
  const root = doc.getRoot();
  return {
    name: `arcane-${id}`,
    reference: from === id ? 'reference.jpeg' : null,
    task: taskId,
    raw: null,
    settings: 'B8',
    game: `arcane/${id}.glb`,
    dir: `art/arcane/${id}`,
    maps,
    clips: root.listAnimations().map((a) => a.getName()),
    joints: root.listSkins().map((s) => s.listJoints().length),
    format: ['KHR_texture_basisu'],
    triangles,
    bytes: source.length,
    gameBytes: glb.length,
    lodBytes: lod.length,
    attachment: false,
  };
}

/** What the rules need of each clip: length, blows, stride and where the weapon's head is at each blow. */
function times() {
  const out = {};
  for (const id of Object.keys(FIGURES)) {
    const { clips } = JSON.parse(fs.readFileSync(path.join(baked, `${id}.json`), 'utf8'));
    out[id] = Object.fromEntries(
      Object.entries(clips).map(([name, { seconds, stride, hits, tip }]) => [
        name,
        { seconds, ...(stride && { stride }), ...(hits && { hits }), ...(tip && { tip }) },
      ]),
    );
  }
  fs.writeFileSync(at('src/data/arcane-clips.json'), `${JSON.stringify(out, null, 2)}\n`);
}

fs.mkdirSync(GAME, { recursive: true });
times();
const ids = [...Object.keys(FIGURES), ...Object.keys(HELD), ...Object.keys(STILLS)].filter(
  (id) => !only.length || only.includes(id),
);
const rows = [];
for (let k = 0; k < ids.length; k += 4) rows.push(...(await Promise.all(ids.slice(k, k + 4).map(install))));
const file = path.join(ART, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
const fresh = new Set(rows.map((r) => r.name));
manifest.assets = [...manifest.assets.filter((a) => !fresh.has(a.name)), ...rows];
fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
