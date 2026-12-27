// Single-index layout for the shadow caster and the distant wolf. No extra vertices.
import { req } from './deps.mjs';
import { canyonLod, thornwoodLod } from './profiles.mjs';

const { MeshoptEncoder, MeshoptSimplifier } = req('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

/** An accessor as plain floats (the pack quantizes positions and texture coordinates). */
function floats(a) {
  const n = a.getElementSize();
  const out = new Float32Array(a.getCount() * n);
  const el = [];
  for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, el), i * n);
  return out;
}

export function neutralIndex(doc, key) {
  const [[full], target] = canyonLod[key] ?? thornwoodLod[key];
  // the game picks the same primitive: the one with the most indices
  const p = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((a, b) => (b.getIndices().getCount() > a.getIndices().getCount() ? b : a));
  const count = p.getIndices().getCount();
  if (count > 3 * full) throw Error(`${key}: ${count / 3} triangles, limit ${full}`);
  return primitiveIndex(p, target, key);
}

export function primitiveIndex(p, target, key, tolerance = 0.05) {
  const indices = Uint32Array.from(p.getIndices().getArray());
  const [low] = MeshoptSimplifier.simplifyWithAttributes(
    indices,
    floats(p.getAttribute('POSITION')),
    3,
    floats(p.getAttribute('TEXCOORD_0')),
    2,
    [0.08, 0.08],
    null,
    3 * target,
    tolerance,
    ['Permissive', 'Prune'],
  );
  if (low.length > 3 * target || low.length < 3) throw Error(`Missed shadow budget: ${key}`);
  const count = Buffer.alloc(4);
  count.writeUInt32LE(low.length);
  return Buffer.concat([count, MeshoptEncoder.encodeIndexBuffer(low, low.length, low.BYTES_PER_ELEMENT)]);
}
