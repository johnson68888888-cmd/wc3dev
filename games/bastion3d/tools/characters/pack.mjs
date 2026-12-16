// Assemble a shared colour and material atlas per actor, retaining the rigid attachment ids.
import fs from 'node:fs';
import path from 'node:path';
import { req, sharp } from './deps.mjs';
import { figures, props, sizeFor, triangles } from './profiles.mjs';
import { bind } from './rig.mjs';
import { skin } from './skeleton.mjs';
import { readTakes } from './takes.mjs';

const { Document, NodeIO } = req('@gltf-transform/core');
const { EXTTextureWebP } = req('@gltf-transform/extensions');
const bank = process.env.MOTION_REFERENCE ? await readTakes(process.env.MOTION_REFERENCE) : null;
const dir = path.resolve(process.argv[2]);
const file = (id, f) => path.join(dir, id, f);
function read(id, f) {
  return fs.readFileSync(file(id, f));
}
async function bake(id) {
  const size = sizeFor(id);
  const raw = { width: size, height: size, channels: 3 };
  const color = read(id, 'color.bin');
  const detail = read(id, 'relief.bin');
  const mr = read(id, 'mr.bin');
  if (color.length !== size * size * 3 || detail.length !== size * size || mr.length !== color.length)
    throw Error(`Wrong texture size ${id}`);
  const soft = await sharp(detail, { raw: { ...raw, channels: 1 } })
    .blur(5)
    .greyscale()
    .raw()
    .toBuffer();
  for (let i = 0; i < detail.length; i++) {
    const gain = 1 + Math.max(-0.23, Math.min(0.23, (detail[i] - soft[i]) * 0.004));
    for (let c = 0; c < 3; c++) color[3 * i + c] = Math.min(255, Math.round(color[3 * i + c] * gain));
  }
  const rgb = await sharp(color, { raw })
    .modulate({ brightness: 1.11, saturation: 1.09 })
    .sharpen({ sigma: 1, m1: 0.86, m2: 1.32 })
    .raw()
    .toBuffer();
  return { rgb, mr, raw };
}
async function atlas(id, keys) {
  const width = sizeFor(id) + (keys.length > 1 ? 768 : 0);
  const height = sizeFor(id);
  const base = [];
  const orm = [];
  const coords = [];
  for (const [i, key] of keys.entries()) {
    const { rgb, mr, raw } = await bake(key);
    const left = i === 0 ? 0 : height;
    const top = i === 2 ? 768 : 0;
    const layout = { left, top, raw };
    base.push({ ...layout, input: rgb });
    orm.push({ ...layout, input: mr });
    coords.push(([u, v]) => [(left + u * raw.width) / width, (top + (1 - v) * raw.height) / height]);
  }
  const image = (layers) =>
    sharp({ create: { width, height, channels: 3, background: '#000' } })
      .composite(layers)
      .removeAlpha();
  return { coords, rgb: await image(base).webp({ quality: 90 }).toBuffer(), mr: await image(orm).png().toBuffer() };
}
function geometry(keys, coords) {
  const data = { POSITION: [], NORMAL: [], TEXCOORD_0: [], _PART: [], _BLEND: [] };
  const indices = [];
  for (const [i, id] of keys.entries()) {
    const raw = JSON.parse(read(id, 'mesh.json'));
    if (raw.length > 3 * triangles[id] || raw.length < 2 * triangles[id]) throw Error(`Triangle count ${id}`);
    const rig = bind(id, raw);
    const unique = new Map();
    for (const [j, [p, , uv]] of raw.entries()) {
      const key = `${p.join()} ${uv.join()}`;
      if (!unique.has(key)) {
        const [v, n, a, b, w] = rig[j];
        unique.set(key, data._PART.length);
        data.POSITION.push(...v);
        data.NORMAL.push(...n);
        data.TEXCOORD_0.push(...coords[i](uv));
        data._PART.push(a);
        data._BLEND.push(b, w);
      }
      indices.push(unique.get(key));
    }
  }
  return { data, indices };
}
async function pack(id) {
  const [name, , , , , , , , , ...gear] = figures[id];
  const keys = [id, ...gear];
  const doc = new Document();
  const buf = doc.createBuffer();
  const scene = doc.createScene();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const texture = (b) => doc.createTexture().setImage(b).setMimeType('image/webp');
  const at = await atlas(id, keys);
  const mat = doc.createMaterial().setBaseColorTexture(texture(at.rgb));
  const mr = texture(
    await sharp(at.mr)
      .resize({ width: Math.floor(sizeFor(id) * 0.5), fit: 'inside' })
      .webp({ quality: 79 })
      .toBuffer(),
  );
  mat.setMetallicRoughnessTexture(mr);
  const { indices, data } = geometry(keys, at.coords);
  const Index = data._PART.length < 65536 ? Uint16Array : Uint32Array;
  const prim = doc
    .createPrimitive()
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Index(indices)).setBuffer(buf))
    .setMaterial(mat);
  for (const [attr, arr] of Object.entries(data)) {
    if (id === '09B' && attr.startsWith('_')) continue;
    const k = arr.length / data._PART.length;
    prim.setAttribute(
      attr,
      doc
        .createAccessor()
        .setArray(new Float32Array(arr))
        .setType(k === 1 ? 'SCALAR' : `VEC${k}`)
        .setBuffer(buf),
    );
  }
  const node = doc.createNode(id === '09B' ? 'lod0' : name).setMesh(doc.createMesh(name).addPrimitive(prim));
  scene.addChild(node);
  skin(doc, buf, scene, node, prim, id, data, bank);
  const target = file('packed', `${name}.glb`);
  await new NodeIO().registerExtensions([EXTTextureWebP]).write(target, doc);
  console.log(keys.join('+'), name, indices.length / 3, data._PART.length, fs.statSync(target).size);
}
fs.mkdirSync(file('packed', ''), { recursive: true });
const ids = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(figures);
for (const id of ids) if (!props[id]) await pack(id);
