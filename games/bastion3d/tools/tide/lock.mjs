// Cuts the front compass out of the vault (B4) as a node of its own, turning about its boss, and closes the hole behind
// it with a dark plate. The model faces +X. The back compass stays part of the wall.
const [CZ, CY, R] = [0, -0.142, 0.172];

/** The dark disc behind the lock, all of it in the colour found at `uv`. */
function backing(deep, uv) {
  const N = 48;
  const plate = { POSITION: [deep, CY, CZ], NORMAL: [1, 0, 0], TANGENT: [0, 0, 1, 1], TEXCOORD_0: [], index: [] };
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    plate.POSITION.push(deep, CY + Math.cos(a) * (R + 0.012), CZ + Math.sin(a) * (R + 0.012));
    plate.NORMAL.push(1, 0, 0);
    plate.TANGENT.push(0, 0, 1, 1);
    plate.index.push(0, k + 1, ((k + 1) % N) + 1);
  }
  for (let k = 0; k <= N; k++) plate.TEXCOORD_0.push(...uv);
  return plate;
}
/** The triangles `ids` of a primitive as one of their own, with `extra` geometry sewn in. */
function part(doc, prim, ids, extra) {
  const buffer = doc.getRoot().listBuffers()[0];
  const make = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const slot = new Map();
  const order = [];
  const list = ids.map((v) => {
    if (!slot.has(v)) {
      slot.set(v, order.length);
      order.push(v);
    }
    return slot.get(v);
  });
  const p = doc.createPrimitive().setMaterial(prim.getMaterial());
  const base = order.length;
  for (const s of prim.listSemantics()) {
    const a = prim.getAttribute(s);
    const size = a.getElementSize();
    const src = a.getArray();
    const add = extra?.[s] ?? [];
    const out = new Float32Array(base * size + add.length);
    order.forEach((v, k) => {
      for (let c = 0; c < size; c++) out[k * size + c] = src[v * size + c];
    });
    out.set(add, base * size);
    p.setAttribute(s, make(a.getType(), out));
  }
  for (const i of extra?.index ?? []) list.push(base + i);
  return p.setIndices(make('SCALAR', Uint32Array.from(list)));
}

export function cutLock(doc) {
  const root = doc.getRoot();
  const mesh = root.listMeshes()[0];
  const prim = mesh.listPrimitives()[0];
  const get = (s) => prim.getAttribute(s);
  const P = get('POSITION').getArray();
  const U = get('TEXCOORD_0').getArray();
  const index = prim.getIndices().getArray();
  const [wall, disc, rim] = [[], [], []];
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]];
    const mid = [0, 1, 2].map((k) => (P[tri[0] * 3 + k] + P[tri[1] * 3 + k] + P[tri[2] * 3 + k]) / 3);
    const r = Math.hypot(mid[2] - CZ, mid[1] - CY);
    const front = mid[0] > 0.05 && r < R;
    (front ? disc : wall).push(...tri);
    if (front && r > R * 0.93) rim.push(mid[0]);
  }
  rim.sort((a, b) => a - b);
  const deep = rim[Math.floor(rim.length * 0.1)] - 0.004;
  // the plate takes its colour from the darkest recess: the lowest vertex of the disc
  let low = disc[0];
  for (const v of disc) if (P[v * 3] < P[low * 3]) low = v;
  const build = (ids, extra) => part(doc, prim, ids, extra);
  const plate = backing(deep, [U[low * 2], U[low * 2 + 1]]);
  const lock = build(disc);
  const at = lock.getAttribute('POSITION');
  const own = at.getArray().map((v, i) => v - (i % 3 === 2 ? CZ : i % 3 === 1 ? CY : 0));
  at.setArray(own);
  const hull = build(wall, plate);
  mesh.removePrimitive(prim).addPrimitive(hull);
  const holder = root.listNodes().find((n) => n.getMesh() === mesh);
  holder.addChild(
    doc.createNode('lock').setTranslation([0, CY, CZ]).setMesh(doc.createMesh('lock').addPrimitive(lock)),
  );
  return { hull: wall.length / 3, lock: disc.length / 3, deep };
}
