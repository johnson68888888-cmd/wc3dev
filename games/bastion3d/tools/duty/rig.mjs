// A duty actor on the bench: the delivered Tripo mesh in metres facing +X, on a clean skeleton whose bones all rest
// unrotated, so that every key in the motion files is simply a turn about the actor's own axes (+X ahead, +Z right).
import { Vector3 } from 'three';
import { req } from '../characters/deps.mjs';

const { NodeIO } = req('@gltf-transform/core');
const io = new NodeIO();

/** World position of a node: the delivered files carry no scale below the root. */
const heads = (nodes) => new Map(nodes.map((n) => [n.getName().replace('tripo::', ''), n.getWorldTranslation()]));

/** Turns +Z-facing art to +X. */
const turned = ([x, y, z]) => [z, y, -x];

export async function readBody(file) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  const prim = root.listMeshes()[0].listPrimitives()[0];
  const get = (name) => prim.getAttribute(name)?.getArray().slice();
  const material = prim.getMaterial();
  const skin = root.listSkins()[0];
  const nodes = skin?.listJoints() ?? [];
  return {
    position: get('POSITION'),
    normal: get('NORMAL'),
    uv: get('TEXCOORD_0'),
    index: Uint32Array.from(prim.getIndices().getArray()),
    joints: get('JOINTS_0'),
    weights: skin && Float32Array.from({ length: prim.getAttribute('WEIGHTS_0').getCount() * 4 }, weightOf(prim)),
    names: nodes.map((n) => n.getName().replace('tripo::', '')),
    heads: heads(nodes),
    maps: {
      color: material.getBaseColorTexture(),
      rough: material.getMetallicRoughnessTexture(),
      normal: material.getNormalTexture(),
    },
  };
}
function weightOf(prim) {
  const w = prim.getAttribute('WEIGHTS_0');
  const four = [];
  return (_, i) => {
    if (i % 4 === 0) w.getElement(i / 4, four);
    return four[i % 4];
  };
}

/** Metres, feet on the ground, facing +X. `ahead`: the axis the art faces. */
export function settle(body, height, ahead = 'x') {
  const p = body.position;
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < p.length; i += 3) {
    low = Math.min(low, p[i]);
    high = Math.max(high, p[i]);
  }
  const s = height / (high - low);
  const face = ahead === 'z' ? turned : (v) => v;
  const place = ([x, y, z]) => face([x, y - low, z]).map((v) => v * s);
  for (let i = 0; i < p.length; i += 3) {
    p.set(place(p.slice(i, i + 3)), i);
    body.normal.set(face([...body.normal.slice(i, i + 3)]), i);
  }
  for (const [k, v] of body.heads) body.heads.set(k, place(v));
  body.scale = s;
  body.low = low;
  return body;
}

/** `bones`: [name, parent, art joint (or a position), other art joints whose weight it takes]. */
export function rebone(body, bones) {
  const at = new Map(bones.map(([name], i) => [name, i]));
  const owner = new Map();
  const rig = bones.map(([name, parent, seat, ...also]) => {
    const head = Array.isArray(seat) ? seat : body.heads.get(seat);
    if (!head) throw Error(`No joint ${seat}`);
    for (const j of Array.isArray(seat) ? [name, ...also] : [seat, ...also]) owner.set(j, at.get(name));
    return { name, parent: parent ? at.get(parent) : -1, head: new Vector3(...head) };
  });
  for (let i = 0; i < body.joints.length; i++) {
    if (!body.weights[i]) {
      body.joints[i] = 0;
      continue;
    }
    const to = owner.get(body.names[body.joints[i]]);
    if (to === undefined) throw Error(`Nobody carries ${body.names[body.joints[i]]}`);
    body.joints[i] = to;
  }
  body.bones = rig;
  body.at = at;
  return body;
}

/** Calls `edit(point, weights by bone index)` for every vertex; the four largest are kept and made to add up to 1. */
export function reweigh(body, edit) {
  const { position, joints, weights } = body;
  const p = new Vector3();
  for (let v = 0; v < position.length / 3; v++) {
    p.fromArray(position, v * 3);
    const w = new Map();
    for (let k = v * 4; k < v * 4 + 4; k++) if (weights[k]) w.set(joints[k], (w.get(joints[k]) ?? 0) + weights[k]);
    const next = [...(edit(p, w, v) ?? w)].filter(([, x]) => x > 0.004).sort((a, b) => b[1] - a[1]);
    const four = next.slice(0, 4);
    const sum = four.reduce((s, [, x]) => s + x, 0);
    for (let k = 0; k < 4; k++) {
      joints[v * 4 + k] = four[k]?.[0] ?? 0;
      weights[v * 4 + k] = (four[k]?.[1] ?? 0) / sum;
    }
  }
}

/** Averages weights over neighbouring vertices `times` times, where `mask(v)` says how much (0..1). */
export function relax(body, mask, times) {
  const { index, position } = body;
  const n = position.length / 3;
  // vertices split along UV seams move together
  const weld = new Map();
  const id = Array.from({ length: n }, (_, v) => {
    const key = [0, 1, 2].map((k) => Math.round(position[v * 3 + k] * 5000)).join();
    if (!weld.has(key)) weld.set(key, weld.size);
    return weld.get(key);
  });
  const near = Array.from({ length: weld.size }, () => new Set());
  for (let i = 0; i < index.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = id[index[i + k]];
      const b = id[index[i + ((k + 1) % 3)]];
      near[a].add(b);
      near[b].add(a);
    }
  for (let t = 0; t < times; t++) {
    const old = Array.from({ length: weld.size });
    reweigh(body, (_, w, v) => {
      old[id[v]] = w;
    });
    reweigh(body, (_, w, v) => {
      const m = mask(v);
      if (!m) return w;
      const sum = new Map();
      const add = (from, k) => {
        for (const [j, x] of from) sum.set(j, (sum.get(j) ?? 0) + x * k);
      };
      add(old[id[v]], 1 - m * 0.6);
      for (const u of near[id[v]]) add(old[u], (m * 0.6) / near[id[v]].size);
      return sum;
    });
  }
}
