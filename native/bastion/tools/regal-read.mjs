// Reads the one mesh of a packed glb: rows of points, its picture's places and the pictures themselves.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

await MeshoptDecoder.ready;
const TYPES = {
  5120: ['getInt8', 1, 127],
  5121: ['getUint8', 1, 255],
  5122: ['getInt16', 2, 32767],
  5123: ['getUint16', 2, 65535],
  5125: ['getUint32', 4, 1],
  5126: ['getFloat32', 4, 1],
};
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3 };

export function read(file) {
  const b = readFileSync(file);
  const length = b.readUInt32LE(12);
  const doc = JSON.parse(b.subarray(20, 20 + length));
  const data = (from = 0, size) => b.subarray(28 + length + from, 28 + length + from + size);
  function view(i) {
    const v = doc.bufferViews[i];
    const e = v.extensions?.EXT_meshopt_compression;
    if (!e) return { bytes: data(v.byteOffset, v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, data(e.byteOffset, e.byteLength), e.mode, e.filter);
    return { bytes: out, stride: e.byteStride };
  }
  function column(i, whole) {
    const a = doc.accessors[i];
    const { bytes, stride } = view(a.bufferView);
    const [get, size, top] = TYPES[a.componentType];
    const wide = WIDTH[a.type];
    const from = new DataView(bytes.buffer, bytes.byteOffset + (a.byteOffset ?? 0));
    const rows = Array.from({ length: wide }, () => new (whole ? Uint32Array : Float32Array)(a.count));
    const step = stride ?? wide * size;
    const scale = a.normalized ? 1 / top : 1;
    for (let r = 0; r < wide; r++)
      for (let k = 0; k < a.count; k++) rows[r][k] = from[get](k * step + r * size, true) * scale;
    return rows;
  }
  const { attributes: at, indices, material } = doc.meshes[0].primitives[0];
  const m = doc.materials?.[material];
  const slots = {
    baseColor: m?.pbrMetallicRoughness.baseColorTexture,
    orm: m?.pbrMetallicRoughness.metallicRoughnessTexture,
    normal: m?.normalTexture,
  };
  const [x, y, z] = column(at.POSITION);
  const [u, v] = column(at.TEXCOORD_0);
  const body = { x, y, z, u, v, index: column(indices, true)[0], values: {} };
  body.ownNormals = () => {
    [body.nx, body.ny, body.nz] = column(at.NORMAL);
  };
  body.picture = (kind) => {
    const v = doc.bufferViews[doc.images[doc.textures[slots[kind].index].source].bufferView];
    return data(v.byteOffset, v.byteLength);
  };
  return body;
}
