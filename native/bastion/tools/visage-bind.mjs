// Puts parts that were cut anew from a sculpture on the joints of the reduced body they replace.
import { req } from '../../../games/bastion3d/tools/characters/deps.mjs';
import { holder, laid } from './visage-mesh.mjs';

const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { MeshoptDecoder } = req('meshoptimizer');
/** Weights are looked up in the metres of the field, where a body of the sculptor is so many times as large. */
const TALL = 20;
const WIDE = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2, JOINTS_0: 4, WEIGHTS_0: 4 };

/** The body in `from` as rows, and what lays the sculpture on it. */
function worn(part, raw) {
  const flat = (name, k) => {
    const list = part.getAttribute(name);
    const wide = WIDE[name];
    const all = Float32Array.from({ length: wide * list.getCount() }, () => 0);
    const row = [];
    for (let i = 0; i < list.getCount(); i++) all.set(list.getElement(i, row), wide * i);
    return k === undefined ? all : Float32Array.from({ length: list.getCount() }, (_, i) => all[wide * i + k]);
  };
  const [x, y, z] = [0, 1, 2].map((k) => flat('POSITION', k));
  const [u, v] = [0, 1].map((k) => flat('TEXCOORD_0', k));
  const lay = laid(raw, { x, y, z, u, v });
  const size = lay.map(([s]) => TALL / s);
  const [bx, by, bz] = [x, y, z].map((row, k) => row.map((t) => t * size[k]));
  const index = part.getIndices().getArray();
  const held = holder({ x: bx, y: by, z: bz, u, v, index, joint: flat('JOINTS_0'), weight: flat('WEIGHTS_0') });
  return {
    lay,
    held: (p, a, b) =>
      held(
        p.map((t, k) => t * size[k]),
        a,
        b,
      ),
  };
}
/** All parts as the lists of one mesh. */
function joined(parts, raw, { lay, held }) {
  const count = parts.reduce((n, m) => n + m.x.length, 0);
  const out = {};
  for (const [name, wide] of Object.entries(WIDE))
    out[name] = new (name === 'JOINTS_0' ? Uint16Array : Float32Array)(wide * count);
  // Points at one place move as one, whatever part or chart they belong to.
  const pulls = new Map();
  function put(at, m, i) {
    const p = [m.x[i], m.y[i], m.z[i]].map((t, k) => t * lay[k][0] + lay[k][1]);
    out.POSITION.set(p, 3 * at);
    out.NORMAL.set([m.nx[i], m.ny[i], m.nz[i]], 3 * at);
    out.TEXCOORD_0.set([m.u[i], m.v[i]], 2 * at);
    const spot = p.join();
    if (!pulls.has(spot)) pulls.set(spot, held(p, raw.u[m.ids[i]], raw.v[m.ids[i]]));
    for (const [k, [joint, share]] of pulls.get(spot).entries()) {
      out.JOINTS_0[4 * at + k] = joint;
      out.WEIGHTS_0[4 * at + k] = share;
    }
  }
  const index = [];
  let at = 0;
  for (const m of parts) {
    for (const i of m.index) index.push(i + at);
    for (let i = 0; i < m.x.length; i++) put(at++, m, i);
  }
  return { out, index };
}
/**
 * Writes `to`: the rig of `from` with `parts` as its one mesh. A part has x, y, z, nx, ny, nz, u, v and index, and in
 * `ids` which points of the sculpture `raw` they were.
 */
export async function bound(from, to, raw, parts) {
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(from);
  const root = doc.getRoot();
  for (const packing of root.listExtensionsUsed()) packing.dispose();
  const part = root.listMeshes()[0].listPrimitives()[0];
  const { out, index } = joined(parts, raw, worn(part, raw));
  const buffer = root.listBuffers()[0];
  const list = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  for (const [name, wide] of Object.entries(WIDE)) part.setAttribute(name, list(`VEC${wide}`, out[name]));
  part.setIndices(list('SCALAR', Uint32Array.from(index)));
  for (const clip of root.listAnimations()) clip.dispose();
  await doc.transform(req('@gltf-transform/functions').prune());
  await io.write(to, doc);
}
