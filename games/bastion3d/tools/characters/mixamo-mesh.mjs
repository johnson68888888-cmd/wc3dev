// Restore each welded Mixamo skin on the original UV seams. Separate props follow one socket.
import { Matrix4, Vector3 } from 'three/webgpu';
import { diffuse } from './mixamo-cloth.mjs';
import { bindMatrix, lookup, pos, read, rot, short, weights } from './mixamo-source.mjs';
import { figures } from './profiles.mjs';

const names = {
  Hips: 'Pelvis',
  Spine2: 'Chest',
  LeftFoot: 'FootL',
  RightFoot: 'FootR',
  LeftHand: 'WristL',
  RightHand: 'WristR',
};
const chest = [['Spine2', 1]];
function body(id, p, lookupAt, part) {
  const [x, y, z] = p;
  if (id === '18C' && z < -0.025 && y > 1.05 && Math.abs(x) > 0.25) return chest;
  if (id === '14B' && y > 1.26 && z < -0.045 && Math.abs(x) > 0.18) return chest;
  if (id === '19C') {
    return mantle(p, lookupAt, part, x, y, z);
  }
  return lookupAt(p);
}
function remap(id, pr, src) {
  const raw = read(`${id}/mesh.json`);
  const scale = figures[id][1];
  const index = pr.getIndices().getArray();
  const pt = pr.getAttribute('POSITION');
  const normal = pr.getAttribute('NORMAL');
  const parts = pr.getAttribute('_PART').getArray();
  const slots = Array(pt.getCount());
  const lookupAt = lookup(src, id === '19C' ? 100 : 1);
  for (const [i, [p, n]] of raw.entries()) {
    const j = index[i];
    if (slots[j]) continue;
    const v = p.map((x) => x * scale);
    pt.setElement(j, v);
    normal.setElement(j, n);
    slots[j] = weights(
      body(id, v, lookupAt, parts[j]).map(([k, w]) => [
        id === '19C' && k.startsWith('RightHandThumb') ? 'RightHand' : k,
        w,
      ]),
    );
  }
  for (let i = 0; i < slots.length; i++) {
    if (slots[i]) continue;
    if (parts[i] !== 6 && parts[i] !== 7) throw Error(`Missing body weight ${i}`);
    slots[i] = [[parts[i] === 7 ? 'LeftForeArm' : 'RightHand', 1]];
  }
  diffuse(id, raw, index, slots);
  return slots;
}
function hierarchy(doc, source, id, used) {
  const scale = id === '19C' ? 100 : 1;
  const scene = doc.getRoot().listScenes()[0];
  const byName = new Map();
  const bones = [];
  function add(key, parent, world, orient) {
    const m = new Matrix4().makeRotationFromQuaternion(orient).setPosition(world);
    const rel = parent ? m.premultiply(bindMatrix(parent)) : m;
    const n = doc.createNode(names[key] ?? key).setMatrix(rel.toArray());
    (parent ?? scene).addChild(n);
    byName.set(key, n);
    bones.push(n);
  }
  for (const b of source.listSkins()[0].listJoints()) {
    const key = short(b);
    if (!used.has(key)) continue;
    let p = b.getParentNode();
    while (p && !byName.has(short(p))) p = p.getParentNode();
    add(key, p ? byName.get(short(p)) : null, pos(b).multiplyScalar(scale), rot(b));
  }
  if (id === '19C')
    for (const [s, sign] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const parent = byName.get('Spine2');
      add(`Wing${s}`, parent, new Vector3(0.39 * sign, 1.65, -0.1), rot(parent));
    }
  return { bones, byName };
}
function quantize(slots, byName, bones) {
  const J = new Uint8Array(slots.length * 4);
  const W = new Uint16Array(J.length);
  for (const [i, list] of slots.entries()) {
    let total = 0;
    for (const [j, [key, value]] of list.entries()) {
      const at = bones.indexOf(byName.get(key));
      if (at < 0) throw Error(`Missing joint ${key}`);
      const w = Math.round(value * 65535);
      J[4 * i + j] = at;
      W[4 * i + j] = w;
      total += w;
    }
    W[4 * i] += 65535 - total;
  }
  return { J, W };
}
export function buildRig(doc, source, id) {
  const root = doc.getRoot();
  const mesh = root.listNodes().find((n) => n.getSkin());
  const pr = mesh.getMesh().listPrimitives()[0];
  const buf = root.listBuffers()[0];
  const acc = (t, a) => doc.createAccessor().setBuffer(buf).setType(t).setArray(a);
  const slots = remap(id, pr, source);
  const used = new Set(slots.flatMap((row) => row.map(([j]) => j)));
  for (const a of root.listAnimations()) a.dispose();
  for (const s of root.listSkins()) s.dispose();
  for (const n of root.listNodes()) if (n !== mesh) n.dispose();
  const { bones, byName } = hierarchy(doc, source, id, used);
  const { J, W } = quantize(slots, byName, bones);
  const skin = doc.createSkin(`Mixamo ${id}`);
  mesh.setSkin(skin);
  skin.setSkeleton(bones[0]);
  for (const n of bones) skin.addJoint(n);
  const inv = bones.map(bindMatrix);
  skin.setInverseBindMatrices(acc('MAT4', new Float32Array(inv.flatMap((m) => m.elements))));
  pr.setAttribute('JOINTS_0', acc('VEC4', J)).setAttribute('WEIGHTS_0', acc('VEC4', W).setNormalized(true));
  const rest = new Map(bones.map((b) => [b, b.getMatrix().slice()]));
  return { id, doc, pr, bones, byName, J, W, inv, acc, rest };
}

function mantle(p, lookupAt, part, x, y, z) {
  if (part === 11 || Math.abs(x) > 0.61 || (z < -0.05 && Math.abs(x) > 0.34 && y > 0.86))
    return [[x > 0 ? 'WingL' : 'WingR', 1]];
  const slots = lookupAt(p);
  if (slots) return slots;
  if (y > 1.35) return chest;
  const leg = x > 0 ? 'Left' : 'Right';
  const mix = Math.min(1, Math.abs(x) * 6) * Math.min(1, Math.max(0, (1.26 - y) * 1.75));
  return [
    ['Hips', 1 - mix],
    [`${leg}UpLeg`, mix * 0.7],
    [`${leg}Leg`, mix * 0.3],
  ];
}
