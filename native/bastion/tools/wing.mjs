// The raven wing of the awakened watcher. `source <raw.glb>` thins the original out to the portable model in
// art/hero/raven-wing (GLTF_TOOLS as for tools/pack-art.mjs); without words it is baked for the game.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, geom, parse, texture } from '../../../experiments/godot-siege/baker.mjs';

const HOME = 'art/hero/raven-wing/';
const MAPS = ['baseColor.png', 'metallicRoughness.png', 'normal.png'];
const TRIANGLES = 90000;
/** Every feather keeps its outline, its shading and its place in the painting. */
function thin(simplifier) {
  return (doc) => {
    const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
    const [pos, nor, uv] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((k) => p.getAttribute(k));
    const n = pos.getCount();
    const side = new Float32Array(n * 5);
    for (let i = 0; i < n; i++) side.set([...nor.getElement(i, []), ...uv.getElement(i, [])], i * 5);
    const ix = Uint32Array.from(p.getIndices().getArray());
    const at = Float32Array.from(pos.getArray());
    const [out] = simplifier.simplifyWithAttributes(
      ix,
      at,
      3,
      side,
      5,
      [0.2, 0.2, 0.2, 8, 8],
      null,
      TRIANGLES * 3,
      0.05,
    );
    p.getIndices().setArray(out);
  };
}
async function source(raw) {
  const { req } = await import('../../../games/bastion3d/tools/characters/deps.mjs');
  const { NodeIO } = req('@gltf-transform/core');
  const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
  const { weld, compactPrimitive, dequantize, textureCompress, prune } = req('@gltf-transform/functions');
  const { MeshoptDecoder, MeshoptSimplifier } = req('meshoptimizer');
  await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(raw);
  const count = () => doc.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3;
  const all = count();
  await doc.transform(
    dequantize(),
    weld(),
    thin(MeshoptSimplifier),
    (d) => void compactPrimitive(d.getRoot().listMeshes()[0].listPrimitives()[0]),
    textureCompress({ encoder: req('sharp'), targetFormat: 'png', resize: [2048, 2048] }),
    prune(),
  );
  for (const e of doc.getRoot().listExtensionsUsed())
    if (/meshopt|quantization|webp/i.test(e.extensionName)) e.dispose();
  const m = doc.getRoot().listMaterials()[0];
  const maps = [m.getBaseColorTexture(), m.getMetallicRoughnessTexture(), m.getNormalTexture()];
  for (const [i, map] of maps.entries()) write(HOME + MAPS[i], map.getImage());
  const out = await io.writeBinary(doc);
  write(`${HOME}source.glb`, out);
  console.log('triangles', all, '->', count(), 'bytes', out.length);
}
/** Where the bone ends at his shoulder, and which way the wing grows from there. */
const STUMP = [0.07, 0.25, 0.26];
const OUT = [-0.43, 0, -0.9];
/** Where the bare bone leaves his back, in the wing's own axes. */
const ROOT = [0.1, -0.1, -0.04];
/**
 * The sculpture has a tuft round the stump that would hang before his chest. It is cut off along a slanted, frayed
 * line, down to the bone, and what bulges forwards is pressed flat, so that all of it stays behind him.
 */
function trim(geo) {
  const { position: at, normal } = geo.attributes;
  const own = (i) => ROOT.map((v, k) => at.getComponent(i, k) - v);
  const fray = (x, y) => 0.02 * Math.sin(y * 61 + x * 37) + 0.012 * Math.sin(y * 143);
  const kept = [];
  const ix = geo.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => (own(ix[i])[k] + own(ix[i + 1])[k] + own(ix[i + 2])[k]) / 3);
    const bone = x > 0 && y > -0.03 + 0.55 * x && z < 0.05;
    if (bone || x > 0.2 + 0.12 * Math.max(0, -y - 0.05) + fray(x, y)) kept.push(ix[i], ix[i + 1], ix[i + 2]);
  }
  geo.setIndex(kept);
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = own(i);
    at.setXYZ(i, x, y, z > 0 ? z * 0.6 : z);
  }
  normal.needsUpdate = true;
}
/**
 * One metre from tip to wrist, the root of the bone at the origin, outwards along +X, its face towards +Z like the
 * hero's.
 */
export async function wing() {
  const { parts } = await parse(read(`${HOME}source.glb`));
  const part = parts[0];
  const x = new T.Vector3(...OUT).normalize();
  const y = new T.Vector3(0, 1, 0);
  const turn = new T.Matrix4().makeBasis(x, y, x.clone().cross(y)).transpose();
  part.matrixWorld.premultiply(new T.Matrix4().makeTranslation(...STUMP.map((v) => -v))).premultiply(turn);
  const geo = part.geometry.clone().applyMatrix4(part.matrixWorld);
  trim(geo);
  emit('ravenWing', new T.Mesh(geo), null, 0);
  texture('hero/raven-wing/baseColor.png', 'ravenWing', 2048);
  texture('hero/raven-wing/normal.png', 'ravenWing-normal', 2048);
}
if (process.argv[1].endsWith('wing.mjs')) {
  if (process.argv[2] === 'source') await source(process.argv[3]);
  const dst = 'native/bastion/out/data/';
  destination(dst);
  Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
  await wing();
  write(`${dst}geometry.json`, JSON.stringify(geom));
}
