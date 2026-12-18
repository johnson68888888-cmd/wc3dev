// Author standard glTF skins and uniformly sampled animation tracks for both DCC tools and GPU playback.
import { Euler, Matrix4, Quaternion } from 'three/webgpu';
import { ZOMBIE } from '../../src/data/zombies.ts';
import { body } from './anatomy.mjs';
import { dragon, flight, scaleWeights } from './dragon.mjs';
import { support } from './ground.mjs';
import { performanceFor } from './performance.mjs';
import { siegeGrip } from './siege-grip.mjs';

function vertices(prim, data, indices, access, weight) {
  const joints = new Uint8Array(data._PART.length * 4);
  const weights = new Uint16Array(joints.length);
  for (const [i, a] of data._PART.entries()) {
    const pool = new Map();
    const give = (name, w) => {
      if (w <= 0) return;
      if (!indices.has(name) || !Number.isFinite(w)) throw Error(`Invalid joint ${name}`);
      pool.set(name, (pool.get(name) ?? 0) + w);
    };
    weight(data.POSITION.slice(i * 3, i * 3 + 3), a, data._BLEND[i * 2], data._BLEND[i * 2 + 1], give);
    const top = [...pool].sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!top.length) throw Error(`Unweighted vertex ${i}`);
    const sum = top.reduce((a, b) => a + b[1], 0);
    let total = 0;
    for (const [j, [name, w]] of top.entries()) {
      joints[i * 4 + j] = indices.get(name);
      weights[i * 4 + j] = Math.round((65535 * w) / sum);
      total += weights[i * 4 + j];
    }
    weights[i * 4] += 65535 - total;
  }
  const used = new Set();
  for (const [k, w] of weights.entries()) if (w > 0) used.add(joints[k]);
  for (const [key, index] of indices) {
    if (!used.has(index) && !['Root', 'Spine1', 'Mouth', 'GripL', 'GripR'].includes(key))
      throw Error(`Unweighted joint ${key}`);
  }
  prim.setAttribute('JOINTS_0', access('VEC4', joints));
  prim.setAttribute('WEIGHTS_0', access('VEC4', weights).setNormalized(true));
}
function animation(doc, access, bones, name, seconds, sample, locked = false) {
  const clip = doc.createAnimation(name);
  const times = Float32Array.from({ length: 41 }, (_, i) => (i * seconds) / 40);
  const frames = Array.from(times, (_, i) => sample(i / 40));
  const input = access('SCALAR', times);
  for (const [key, bone] of bones) {
    for (const path of ['rotation', 'translation']) {
      const values = track(
        bone,
        path,
        frames.map((frame) => frame[key]),
        locked ? null : name,
      );
      if (!values) continue;
      const output = access(path === 'rotation' ? 'VEC4' : 'VEC3', new Float32Array(values));
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
      clip
        .addSampler(sampler)
        .addChannel(doc.createAnimationChannel().setTargetNode(bone).setTargetPath(path).setSampler(sampler));
    }
  }
}
// Smooth retargeted arm arcs on either side of the contact sample. Keep both loop ends exact.
function arms(values, clip) {
  const contact = clip === 'Attack' ? Math.round((values.length / 4 - 1) * ZOMBIE.hitAt) : -1;
  let frames = Array.from({ length: values.length / 4 }, (_, i) => new Quaternion().fromArray(values, i * 4));
  for (let pass = 0; pass < 2; pass++) {
    frames = frames.map((q, i) => {
      if (i === 0 || i === frames.length - 1 || i === contact) return q;
      return q.clone().slerp(frames[i - 1].clone().slerp(frames[i + 1], 0.5), 0.49);
    });
  }
  return frames.flatMap((q) => q.toArray());
}
function track(bone, path, poses, clip) {
  const translate = path === 'translation';
  if (!poses.some((p) => p && (translate ? p[4] : p.slice(0, 3).some(Boolean)))) return;
  const q = new Quaternion();
  const last = new Quaternion();
  const rest = bone.getTranslation();
  const values = poses.flatMap(([x = 0, y = 0, z = 0, order = 'YXZ', move = [0, 0, 0]] = []) => {
    if (translate) return rest.map((n, i) => n + move[i]);
    q.setFromEuler(new Euler(x, y, z, order));
    if (q.dot(last) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    last.copy(q);
    return q.toArray();
  });
  return clip && !translate && /^(UpperArm|Forearm)[LR]$/.test(bone.getName()) ? arms(values, clip) : values;
}
export function skin(doc, buf, scene, node, prim, id, data, bank) {
  const access = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const bones = new Map();
  const indices = new Map();
  const rest = new Map();
  const inv = [];
  const rig = doc.createSkin(id);
  node.setSkin(rig);
  function add(name, parent, at) {
    const origin = rest.get(parent) ?? [0, 0, 0];
    const bone = doc.createNode(name).setTranslation(at.map((v, i) => v - origin[i]));
    (parent ? bones.get(parent) : scene).addChild(bone);
    if (!parent) rig.setSkeleton(bone);
    indices.set(name, bones.size);
    bones.set(name, bone);
    rest.set(name, at);
    rig.addJoint(bone);
    inv.push(...new Matrix4().makeTranslation(...at.map((v) => -v)).elements);
  }
  if (id === '09B') {
    dragon(add);
    vertices(prim, data, indices, access, scaleWeights);
    for (const clip of flight) animation(doc, access, bones, ...clip);
  } else {
    const weights = body(add, id, data);
    vertices(prim, data, indices, access, weights);
    const plant = support(data, bones, inv, prim);
    const locked = id === 'mortar' || id === 'witch';
    for (const [key, sec, sample] of performanceFor(id, bank)) {
      animation(
        doc,
        access,
        bones,
        key,
        sec,
        (u) => {
          const frame = sample(u);
          if (locked) siegeGrip(id, rest, frame, key, u);
          return key === 'Die' ? frame : plant(frame);
        },
        locked,
      );
    }
  }
  if (['priest', 'breaker', 'spitter', 'mortar', 'witch'].includes(id)) {
    while (bones.size < 65) add(`Pad${bones.size}`, 'Root', [0, 0, 0]);
  }
  rig.setInverseBindMatrices(access('MAT4', new Float32Array(inv)));
}
