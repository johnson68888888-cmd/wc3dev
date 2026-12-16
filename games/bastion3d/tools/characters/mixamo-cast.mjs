// Rebind downloaded body weights to the named hero joints, retaining skill tracks and sockets.
import path from 'node:path';
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { groundStrikes } from './ground-strikes.mjs';
import { dir, io, loadTake, lookup, mq, output, short, weights } from './mixamo-source.mjs';
import { kingSlam, shapeSwords } from './sword-motion.mjs';

const cast = {
  '04': ['ranger', 'Idle', 0.37, 0.1, 0.91],
  '05': ['iron-guard', 'Idle', 0.36, 0.1, 0.92],
  '06': ['blademaster', 'Idle', 0.31, 0.12, 0.88],
  '07': ['frost-knight', 'Idle', 0.2, 0.04, 0.86],
  '08': ['ghoul', 'Attack', 0.46, 0.14, 0.72],
  19: ['plague-king', 'Roar', 0.55, 0.07, 0.96],
};
const aliases = { Hips: 'pelvis', Spine1: 'spine', Spine2: 'chest', Neck: 'neck', Head: 'head' };
const limbs = { Arm: 'upperarm', ForeArm: 'forearm', Hand: 'hand', UpLeg: 'thigh', Leg: 'shin', Foot: 'foot' };
for (const side of ['Left', 'Right'])
  for (const [key, value] of Object.entries(limbs)) aliases[side + key] = `${value}_${side[0].toLowerCase()}`;
function applySkin(root, source) {
  const s = root.listSkins()[0];
  const bones = s.listJoints();
  const p = root.listMeshes()[0].listPrimitives()[0];
  const ids = new Map(bones.map((b, i) => [b.getName(), i]));
  const joint = (k) => ids.get(aliases[k] ?? `mixamorig:${k}`);
  const inv = s.getInverseBindMatrices();
  const matrix = new Matrix4()
    .fromArray(bones[0].getWorldMatrix())
    .multiply(new Matrix4().fromArray(inv.getElement(0, [])));
  const get = lookup(source, 100);
  const v = p.getAttribute('POSITION');
  const j = p.getAttribute('JOINTS_0').getArray();
  const w = p.getAttribute('WEIGHTS_0').getArray();
  let changed = 0;
  for (let i = 0; i < v.getCount(); i++) {
    const a = new Vector3(...v.getElement(i, [])).applyMatrix4(matrix).toArray();
    const slots = weights(get(a).map(([k, val]) => [joint(k), val]));
    if (slots.some(([id]) => id === undefined)) throw Error('Unmatched Mixamo joint');
    if (j[i * 4] !== slots[0][0]) changed++;
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const [bone, value] = slots[k] ?? [0, 0];
      j[4 * i + k] = bone;
      w[4 * i + k] = Math.round(255 * value);
      total += w[4 * i + k];
    }
    w[i * 4] += 255 - total;
  }
  return changed;
}
function refine(doc, source, [, name, gain, start, end]) {
  const clip = doc
    .getRoot()
    .listAnimations()
    .find((a) => a.getName() === name);
  const duration = Math.max(...clip.listSamplers().map((s) => s.getInput().getArray().at(-1)));
  const last = new Quaternion();
  for (const ch of clip.listChannels()) {
    if (ch.getTargetPath() !== 'rotation') continue;
    const label = ch.getTargetNode().getName();
    const key = Object.keys(aliases).find((k) => aliases[k] === label) ?? short(ch.getTargetNode());
    if (!/^(Spine\d?|Neck|Head|LeftShoulder|RightShoulder|LeftArm|RightArm)$/.test(key)) continue;
    const s = ch.getSampler().clone();
    const data = s.getOutput().clone();
    blendKeys(s, data, source, key, name, gain, start, end, duration, last);
    s.setOutput(data);
    const old = ch.getSampler();
    clip.addSampler(s);
    ch.setSampler(s);
    if (!clip.listChannels().some((c) => c.getSampler() === old)) {
      clip.removeSampler(old);
      old.dispose();
    }
  }
}
// Straighten the upper spine during the march. Counter-rotate the arms so they still swing below the shoulders.
function kingWalk(doc) {
  const clip = doc
    .getRoot()
    .listAnimations()
    .find((a) => a.getName() === 'Walk');
  const offsets = new Map([
    ['spine', -0.165],
    ['chest', -0.36],
    ['neck', -0.09],
    ['head', 0.19],
    ['upperarm_l', 0.39],
    ['upperarm_r', 0.39],
  ]);
  for (const ch of clip.listChannels()) {
    const pitch = offsets.get(ch.getTargetNode().getName());
    if (!pitch || ch.getTargetPath() !== 'rotation') continue;
    const s = ch.getSampler();
    const out = s.getOutput().clone();
    const turn = mq(pitch);
    for (let j = 0; j < out.getCount(); j++) {
      const q = new Quaternion(...out.getElement(j, [])).normalize();
      out.setElement(j, q.premultiply(turn).toArray());
    }
    s.setOutput(out);
  }
}
for (const [id, spec] of Object.entries(cast)) {
  const [name] = spec;
  const source = await loadTake(id);
  const doc = await io.read(path.join(dir, 'Cast', `${name}.glb`));
  const changed = applySkin(doc.getRoot(), source.root);
  refine(doc, source, spec);
  if (id === '19') {
    kingWalk(doc);
    kingSlam(doc);
  }
  if (id === '06' || id === '07') shapeSwords(doc, id);
  for (const a of doc.getRoot().listAccessors()) if (a.listParents().length === 1) a.dispose();
  await groundStrikes(doc, name);
  await io.write(output(name), doc);
  console.log(id, name, changed, 'dominant weights changed');
}

function blendKeys(s, data, source, key, name, gain, start, end, duration, last) {
  const t = s.getInput().getArray();
  const out = new Int16Array(4 * t.length);
  for (const [i, time] of t.entries()) {
    const u = time / duration;
    const phase = name === 'Idle' ? 0.5 - 0.5 * Math.cos(2 * Math.PI * u) : u;
    const target = source.q(key, start + (end - start) * phase);
    const q = new Quaternion(...s.getOutput().getElement(i, [])).normalize();
    const cap = (key.endsWith('Arm') ? 0.085 : 0.23) / Math.max(0.001, q.angleTo(target));
    const fade = name === 'Idle' ? 0.68 + 0.32 * phase : Math.sin(Math.PI * u) ** 2;
    q.slerp(target, Math.min(cap, gain) * fade).normalize();
    const scale = i && q.dot(last) < 0 ? -32767 : 32767;
    out.set(
      q.toArray().map((x) => Math.round(x * scale)),
      i * 4,
    );
    last.fromArray(out, i * 4).normalize();
  }
  data.setArray(out).setNormalized(true);
}
