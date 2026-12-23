// Shared by the packers of the horde's helpers and the sunken court: tangents, vertex order and coarse indices.
import { req } from './characters/deps.mjs';

const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = req('meshoptimizer');

export { MeshoptEncoder };

const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
export const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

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
export function coarse(prim, target) {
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
  // as loadLod in src/render/figure-lod.ts reads it
  const index = prim.getAttribute('POSITION').getCount() > 0x10000 ? low : Uint16Array.from(low);
  const count = Buffer.alloc(4);
  count.writeUInt32LE(index.length);
  const bytes = new Uint8Array(index.buffer, index.byteOffset, index.byteLength);
  return Buffer.concat([count, MeshoptEncoder.encodeIndexBuffer(bytes, index.length, index.BYTES_PER_ELEMENT)]);
}

/** Writes the vertex data anew in the legion's order: the file interleaves accessors in the order they were made. */
export function layout(doc, prim) {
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
