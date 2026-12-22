// Installs the baked duty actors: the portable source under art/legion, the game's file with KTX2 textures and its
// coarse index under src/assets/legion, and their manifest entries.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/duty/pack.mjs <delivery folder> <baked folder> [id...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req, sharp } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';

const { MeshoptEncoder, MeshoptSimplifier } = req('meshoptimizer');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { dequantize, meshopt, resample, reorder } = req('@gltf-transform/functions');
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': req('meshoptimizer').MeshoptDecoder });

const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const [delivery, baked, ...only] = process.argv.slice(2);
const ART = at('../../art/');
const GAME = at('src/assets/legion/');
/** Triangles of the distant body and shadow caster; loose equipment has none. */
const COARSE = { H01: 4500, H02: 4000, H03: 4200, H04: 6500 };
const IDS = ['H01', 'H01T', 'H02', 'H02L', 'H03', 'H04', 'H04W', 'H04B'];
// Pass "-" as the baked folder for the four static hatchery attachments.
const RELICS = { A01: 8500, A02: 6000, A03: 12000, A04: 11000 };
const MAPS = ['color-0.jpeg', 'metalrough-1.jpeg', 'normal-2.png'];
const TILE = 1024;

const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

/** Tangents like the legion's, so that all of them share one vertex layout and its pipelines. */
function tangents(prim) {
  const [P, N, U] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((s) => prim.getAttribute(s));
  const sum = Array.from({ length: P.getCount() }, () => [0, 0, 0, 0]);
  const index = prim.getIndices().getArray();
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]];
    const [p, q, r] = tri.map((v) => P.getElement(v, []));
    const [a, b, c] = tri.map((v) => U.getElement(v, []));
    const [e, f, s, t] = [sub(q, p), sub(r, p), sub(b, a), sub(c, a)];
    const area = s[0] * t[1] - t[0] * s[1];
    if (Math.abs(area) < 1e-12) continue;
    const way = e.map((x, k) => (x * t[1] - f[k] * s[1]) * Math.sign(area));
    for (const v of tri) {
      for (let k = 0; k < 3; k++) sum[v][k] += way[k];
      sum[v][3] += area;
    }
  }
  const out = new Float32Array(sum.length * 4);
  sum.forEach((s, v) => {
    const n = N.getElement(v, []);
    const d = dot(n, s.slice(0, 3));
    let way = n.map((x, k) => s[k] - x * d);
    let size = Math.hypot(...way);
    if (size < 1e-9) {
      way = Math.abs(n[1]) < 0.9 ? [-n[2], 0, n[0]] : [1, 0, 0];
      size = Math.hypot(...way);
    }
    // glTF's bitangent follows V downwards
    out.set([...way.map((x) => x / size), s[3] < 0 ? -1 : 1], v * 4);
  });
  return out;
}

/** Coarse triangle list over the same vertices; `far` keeps skin seams apart by the texture's own. */
function coarse(prim, target) {
  const flat = (name) => prim.getAttribute(name).getArray();
  const [low] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(prim.getIndices().getArray()),
    Float32Array.from(flat('POSITION')),
    3,
    Float32Array.from(flat('TEXCOORD_0')),
    2,
    [0.1, 0.1],
    null,
    target * 3,
    0.05,
    ['Permissive', 'Prune'],
  );
  if (low.length > target * 3.3 || low.length < 3) throw Error(`Coarse mesh missed its budget: ${low.length / 3}`);
  const index = Uint16Array.from(low);
  const count = Buffer.alloc(4);
  count.writeUInt32LE(index.length);
  return Buffer.concat([count, MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 2)]);
}

/** Writes the vertex data anew in the legion's order: the file interleaves accessors in the order they were made. */
function layout(doc, prim) {
  const make = (type, array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(doc.getRoot().listBuffers()[0]);
  const along = tangents(prim);
  const old = new Map(prim.listSemantics().map((s) => [s, prim.getAttribute(s)]));
  for (const s of old.keys()) prim.setAttribute(s, null);
  for (const s of ['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0']) {
    const was = old.get(s);
    if (s === 'TANGENT') prim.setAttribute(s, make('VEC4', along));
    else if (was) {
      const array = was.getArray();
      prim.setAttribute(s, make(was.getType(), s === 'JOINTS_0' ? Uint16Array.from(array) : array));
      was.dispose();
    }
  }
}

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
    await req('meshoptimizer').MeshoptDecoder.ready;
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
