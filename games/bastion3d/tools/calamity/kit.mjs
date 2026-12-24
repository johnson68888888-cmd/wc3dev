// Shared by the calamities' bakes: fewer triangles with the surface kept, and where the game keeps its files.
import { fileURLToPath } from 'node:url';
import { req } from '../characters/deps.mjs';

const { MeshoptSimplifier } = req('meshoptimizer');
export const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));

/** Simplifies `prim` to `triangles`; `attrs` names what each vertex keeps, with its number of components. */
export function reduce(doc, prim, triangles, attrs) {
  const get = (n) => prim.getAttribute(n).getArray();
  const [P, N, U] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map(get);
  const count = P.length / 3;
  const extra = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) extra.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5);
  const index = Uint32Array.from(prim.getIndices().getArray());
  const how = [0.3, 0.3, 0.3, 1, 1];
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(
    index,
    Float32Array.from(P),
    3,
    extra,
    5,
    how,
    null,
    triangles * 3,
    0.05,
    [],
  );
  const slot = new Map();
  for (const v of kept) if (!slot.has(v)) slot.set(v, slot.size);
  for (const [name, n] of Object.entries(attrs)) {
    const old = prim.getAttribute(name);
    const from = old.getArray();
    const to = new from.constructor(slot.size * n);
    for (const [v, i] of slot) to.set(from.subarray(v * n, v * n + n), i * n);
    prim.setAttribute(name, doc.createAccessor().setType(old.getType()).setArray(to).setBuffer(old.getBuffer()));
  }
  prim.setAttribute('TANGENT', null);
  const out = Uint32Array.from(kept, (v) => slot.get(v));
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(out).setBuffer(doc.getRoot().listBuffers()[0]));
}

/** Keeps the triangles that lie wholly in `part`, or all but those. */
export function keep(doc, prim, part, all) {
  const P = prim.getAttribute('POSITION').getArray();
  const inside = Array.from({ length: P.length / 3 }, (_, v) => part(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]));
  const old = prim.getIndices().getArray();
  const kept = [];
  for (let i = 0; i < old.length; i += 3)
    if ((inside[old[i]] && inside[old[i + 1]] && inside[old[i + 2]]) === all) kept.push(old[i], old[i + 1], old[i + 2]);
  const buffer = doc.getRoot().listBuffers()[0];
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(kept)).setBuffer(buffer));
}
