// Brings a five million triangle Tripo mesh down to its game budget with every texture seam kept. A reduction that
// lets seams go smears neighbouring tiles of the atlas over the armour as torn dark patches.
import { req } from '../characters/deps.mjs';

const { MeshoptSimplifier } = req('meshoptimizer');
await MeshoptSimplifier.ready;

/** { position, normal, uv, index } with `triangles` triangles, facing +X. */
export function reduce(prim, triangles, turn) {
  const flat = (name) => prim.getAttribute(name).getArray();
  const [P, N, U] = [flat('POSITION'), flat('NORMAL'), flat('TEXCOORD_0')];
  const count = P.length / 3;
  const extra = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) extra.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5);
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(prim.getIndices().getArray()),
    Float32Array.from(P),
    3,
    extra,
    5,
    [0.3, 0.3, 0.3, 1, 1],
    null,
    triangles * 3,
    0.05,
    [],
  );
  if (kept.length > triangles * 3.1) throw Error(`Stuck at ${kept.length / 3} triangles`);
  const slot = new Map();
  const mesh = { position: [], normal: [], uv: [], index: [] };
  const face = (a, v) => (turn ? [a[v * 3 + 2], a[v * 3 + 1], -a[v * 3]] : [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]]);
  for (const v of kept) {
    if (!slot.has(v)) {
      slot.set(v, slot.size);
      mesh.position.push(...face(P, v));
      mesh.normal.push(...face(N, v));
      mesh.uv.push(U[v * 2], U[v * 2 + 1]);
    }
    mesh.index.push(slot.get(v));
  }
  return mesh;
}
