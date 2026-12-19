// Assemble a shared colour and material atlas per actor, retaining the rigid attachment ids.
import fs from 'node:fs';
import { atlas, file, read } from './atlas.mjs';
import { req } from './deps.mjs';
import { priestRig } from './priest-rig.mjs';
import { figures, props, triangles } from './profiles.mjs';
import { bind } from './rig.mjs';
import { skin } from './skeleton.mjs';
import { readTakes } from './takes.mjs';

const { Document, NodeIO } = req('@gltf-transform/core');
const { EXTTextureWebP, KHRTextureBasisu } = req('@gltf-transform/extensions');
const bank = process.env.MOTION_REFERENCE ? await readTakes(process.env.MOTION_REFERENCE) : null;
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
  mat.setMetallicRoughnessTexture(texture(at.mr));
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
  const io = new NodeIO().registerExtensions([EXTTextureWebP, KHRTextureBasisu]);
  if (id === 'priest') await priestRig(io, doc);
  await io.write(target, doc);
  console.log(keys.join('+'), name, indices.length / 3, data._PART.length, fs.statSync(target).size);
}
fs.mkdirSync(file('packed', ''), { recursive: true });
const ids = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(figures);
for (const id of ids) if (!props[id]) await pack(id);
