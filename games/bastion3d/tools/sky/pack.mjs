// Makes the game's models of the sky forge from the Tripo deliveries: reduced with their texture seams kept, cut into
// moving parts, in metres on their own ground, with KTX2 textures and a coarse index for the shadow.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/sky/pack.mjs <delivery folder> <plain glTF folder> [id...]
// The plain folder gets the same model as ordinary glTF 2.0 (<id>.glb) for other tools and engines.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req, sharp } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { CAST, highMesh } from './cast.mjs';
import { cutParts } from './cut.mjs';
import { PARTS } from './parts.mjs';
import { reduce } from './reduce.mjs';

const { Document } = req('@gltf-transform/core');
const { dequantize, meshopt } = req('@gltf-transform/functions');
const [delivery, plain, ...only] = process.argv.slice(2);
const GAME = fileURLToPath(new URL('../../src/assets/sky/', import.meta.url));

/** Texture coordinates of the darkest plain metal on the model: the colour that closes a cut. */
async function darkSpot(image, uv) {
  const { data, info } = await sharp(Buffer.from(image)).resize(512, 512).raw().toBuffer({ resolveWithObject: true });
  let best = [0, 0];
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0; i < uv.length; i += 2) {
    const [x, y] = [uv[i], uv[i + 1]].map((v) => Math.min(511, Math.floor((v - Math.floor(v)) * 512)));
    const at = (y * 512 + x) * info.channels;
    const [r, g, b] = [data[at], data[at + 1], data[at + 2]];
    // black holes of the atlas are no metal, and a tint would show
    const cost = Math.abs(r + g + b - 96) + 4 * (Math.max(r, g, b) - Math.min(r, g, b));
    if (cost < least) [least, best] = [cost, [uv[i], uv[i + 1]]];
  }
  return best;
}
/** Where the model stands: the middle of its lowest part, on the ground. */
function footing(p) {
  const [lo, hi] = [
    [9, 9, 9],
    [-9, -9, -9],
  ];
  let [low, high] = [9, -9];
  for (let i = 1; i < p.length; i += 3) [low, high] = [Math.min(low, p[i]), Math.max(high, p[i])];
  for (let i = 0; i < p.length; i += 3) {
    if (p[i + 1] > low + (high - low) * 0.09) continue;
    for (const k of [0, 2]) {
      lo[k] = Math.min(lo[k], p[i + k]);
      hi[k] = Math.max(hi[k], p[i + k]);
    }
  }
  return [(lo[0] + hi[0]) / 2, low, (lo[2] + hi[2]) / 2];
}
async function maps(material, { tile, rough = 1 }) {
  const at = (t) => sharp(Buffer.from(t.getImage())).removeAlpha().resize(tile, tile, { kernel: 'lanczos3' });
  const orm = at(material.getMetallicRoughnessTexture());
  // a scan that came out too glossy: its roughness (green) is raised
  if (rough !== 1) orm.linear([1, rough, 1], [0, 0, 0]);
  return {
    color: await at(material.getBaseColorTexture()).png().toBuffer(),
    orm: await orm.png().toBuffer(),
    normal: await at(material.getNormalTexture()).png().toBuffer(),
  };
}
/** The cut model as a glTF document: a node per part, turning about its pivot, each with its mesh in a child. */
function assemble(parts, tiles, { m, relief = 1 }, foot) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const add = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const tile = (name) => doc.createTexture(name).setImage(tiles[name]).setMimeType('image/png');
  const material = doc.createMaterial('body').setRoughnessFactor(1).setMetallicFactor(1);
  material.setBaseColorTexture(tile('color')).setMetallicRoughnessTexture(tile('orm'));
  material.setNormalTexture(tile('normal')).setNormalScale(relief);
  const nodes = new Map();
  const scene = doc.createScene();
  scene.setExtras({ foot, m });
  doc.getRoot().setDefaultScene(scene);
  for (const { name, at, mesh } of parts) {
    const prim = doc.createPrimitive().setMaterial(material);
    const wide = mesh.position.length / 3 > 65535;
    prim.setIndices(add('SCALAR', wide ? Uint32Array.from(mesh.index) : Uint16Array.from(mesh.index)));
    const pivot = name === 'body' ? foot : at;
    prim.setAttribute(
      'POSITION',
      add(
        'VEC3',
        Float32Array.from(mesh.position, (x, i) => (x - pivot[i % 3]) * m),
      ),
    );
    prim.setAttribute('NORMAL', add('VEC3', Float32Array.from(mesh.normal)));
    prim.setAttribute('TEXCOORD_0', add('VEC2', Float32Array.from(mesh.uv)));
    layout(doc, prim);
    const skin = doc.createNode(`${name}-mesh`).setMesh(doc.createMesh(name).addPrimitive(prim));
    nodes.set(name, { node: doc.createNode(name).addChild(skin), pivot });
  }
  for (const { name, parent } of parts) {
    const { node, pivot } = nodes.get(name);
    const host = nodes.get(parent);
    if (!host) scene.addChild(node);
    else host.node.addChild(node.setTranslation(pivot.map((x, k) => (x - host.pivot[k]) * m)));
  }
  return doc;
}
const largest = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .map((x) => x.listPrimitives()[0])
    .sort((a, b) => b.getIndices().getCount() - a.getIndices().getCount())[0];

async function install(id) {
  const spec = CAST[id];
  const source = await io.readBinary(fs.readFileSync(path.join(delivery, highMesh(id))));
  const prim = source.getRoot().listMeshes()[0].listPrimitives()[0];
  const mesh = reduce(prim, spec.tris, spec.turn);
  const dark = await darkSpot(prim.getMaterial().getBaseColorTexture().getImage(), mesh.uv);
  const parts = cutParts(mesh, PARTS[id] ?? [], dark);
  const doc = assemble(parts, await maps(prim.getMaterial(), spec), spec, footing(mesh.position));
  fs.writeFileSync(path.join(plain, `${id}.glb`), await io.writeBinary(doc));
  // what moves on a skeleton goes on to bake.mjs and dress.mjs from here
  if (/^[UJ]/.test(id)) return;
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const packed = await io.writeBinary(doc);
  // the encoder reorders vertices: simplify in the order that ships
  const decoded = await io.readBinary(packed);
  await decoded.transform(dequantize());
  const heavy = largest(decoded);
  const share = heavy.getIndices().getCount() / 3 / spec.tris;
  fs.writeFileSync(path.join(GAME, `${id}.lod`), coarse(heavy, Math.round(spec.lod * share)));
  const glb = await toKtx2(Buffer.from(packed));
  fs.writeFileSync(path.join(GAME, `${id}.glb`), glb);
  const count = parts.reduce((n, p) => n + p.mesh.index.length / 3, 0);
  console.log(id, count, 'triangles', parts.length, 'parts', (glb.length / 1e6).toFixed(1), 'MB');
}

fs.mkdirSync(GAME, { recursive: true });
fs.mkdirSync(plain, { recursive: true });
for (const id of Object.keys(CAST)) if (!only.length || only.includes(id)) await install(id);
