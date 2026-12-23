// The skeleton of a machine: stiff plates on the joints read off its mesh.
import { io } from '../pack-kit.mjs';
import { bind, skeleton } from '../tide/bind.mjs';
import { placer } from '../tide/figure.mjs';

/** The reduced machine in metres, with its origin where the art has it and its feet on the ground. */
export async function readMachine(bytes) {
  const doc = await io.readBinary(bytes);
  const root = doc.getRoot();
  const { foot, m } = root.listScenes()[0].getExtras();
  const prim = root.listMeshes()[0].listPrimitives()[0];
  const get = (name) => Float32Array.from(prim.getAttribute(name)?.getArray());
  const material = prim.getMaterial();
  return {
    position: get('POSITION').map((x, i) => x + (i % 3 === 1 ? 0 : foot[i % 3] * m)),
    normal: get('NORMAL'),
    uv: get('TEXCOORD_0'),
    index: Uint32Array.from(prim.getIndices().getArray()),
    scale: m,
    low: foot[1],
    maps: {
      color: material.getBaseColorTexture(),
      rough: material.getMetallicRoughnessTexture(),
      normal: material.getNormalTexture(),
    },
  };
}
/** `rows`: { bone: [parent, joint, thickness, tail] } in the art's units. A plate belongs to one bone only. */
export function plated(body, { rows, rule, fan, apart }) {
  const to = placer(body);
  const k = body.scale;
  skeleton(
    body,
    Object.entries(rows).map(([n, [parent, at]]) => [n, parent, to(at)]),
  );
  const skin = {};
  for (const [n, [, , r, tail]] of Object.entries(rows)) if (r) skin[n] = [r * k, tail && to.vector(tail)];
  const out = bind(body, skin, { soft: 0, rule: rule && ((p) => rule([p.x / k, p.y / k + body.low, p.z / k])) });
  if (fan) spread(out, (p, bone) => fan([p[0] / k, p[1] / k + body.low, p[2] / k], bone));
  if (apart) part(out, apart);
  return out;
}
/** Sheets of blades that open like a fan: `fan` tells the bones a point hangs between, with their shares. */
function spread({ position, joints, weights, at, bones }, fan) {
  for (let v = 0; v < position.length / 3; v++) {
    const own = fan([position[v * 3], position[v * 3 + 1], position[v * 3 + 2]], bones[joints[v * 4]].name);
    if (!own) continue;
    joints.set(
      [0, 1, 2, 3].map((i) => (own[i] ? at.get(own[i][0]) : 0)),
      v * 4,
    );
    weights.set(
      [0, 1, 2, 3].map((i) => own[i]?.[1] ?? 0),
      v * 4,
    );
  }
}
/** Lets go of the faces that tie a blade to a body it only touches. `apart(a, b)`: whether two bones are strangers. */
function part(body, apart) {
  const name = (v) => body.bones[body.joints[v * 4]].name;
  const kept = [];
  for (let k = 0; k < body.index.length; k += 3) {
    const [a, b, c] = body.index.subarray(k, k + 3);
    const [x, y, z] = [name(a), name(b), name(c)];
    if (!apart(x, y) && !apart(y, z) && !apart(x, z)) kept.push(a, b, c);
  }
  body.index = Uint32Array.from(kept);
}
/** The same bones on both sides: a name ends in R, and its left twin mirrors it about z = `mid`. */
export function mirrored(rows, mid = 0) {
  const flip = (p) => p && [p[0], p[1], 2 * mid - p[2]];
  const left = (n) => n?.replace(/R(\d*)$/, 'L$1');
  return Object.fromEntries(
    Object.entries(rows).flatMap(([n, [parent, at, r, tail]]) =>
      /R\d*$/.test(n)
        ? [
            [n, [parent, at, r, tail]],
            [left(n), [left(parent), flip(at), r, flip(tail)]],
          ]
        : [[n, [parent, at, r, tail]]],
    ),
  );
}
