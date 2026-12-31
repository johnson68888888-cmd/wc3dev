// Restore continuous UV islands without changing clips, hit sockets or the mounting of separate equipment.
import { existsSync, readFileSync as read } from 'node:fs';
import * as T from 'three';
import { getModel, parse } from '../../../experiments/godot-siege/baker.mjs';
import { shod } from './shod.mjs';

const tools = {
  'thornwood/woodland-pikeman': 'braced-pike',
  'thornwood/net-hunter': 'net-crossbow',
  'thornwood/ivory-priestess': 'amber-staff',
};
export function binding(url) {
  const [family, key] = url.split('/');
  const body = ['canyon', 'thornwood'].includes(family) || url === 'models/plague-king';
  const archive = body ? 'units/' + key : url;
  // The queens were cut anew, each with a head of her own (visage.mjs).
  const own = `art/${archive}/detail/visage.glb`;
  return existsSync(own) ? own : `art/${archive}/detail/bind.glb`;
}

// Quantized rigs include the position scale and centre in the inverse bind matrices.
function frame(p) {
  if (!p.skeleton) return p.matrixWorld.clone();
  return p.skeleton.boneInverses[0].clone().multiply(p.bindMatrix);
}
function restore(url, target, part) {
  const joints = (p) => p.skeleton?.bones.map((b) => b.name).join('/');
  if (!target || joints(part) !== joints(target)) throw Error('Skin order changed for ' + url);
  const g = part.geometry;
  const transform = frame(target).invert().multiply(frame(part));
  g.applyMatrix4(transform);
  const basis = new T.Matrix3().setFromMatrix4(transform);
  for (const shift of g.morphAttributes.position ?? []) shift.applyMatrix3(basis);
  g.userData.restored = true;
  target.geometry = g;
}

// A wrist lying against a thigh in the bind pose picked up some of the leg's motion.
// Reassign those weights only where the forearm and leg are separate surfaces.
const detached = new Set(['calamity/N01', 'calamity/N02', 'calamity/R01', 'legion/S02']);

export function dominant(weight, i) {
  let lead = 0;
  for (let k = 1; k < 4; k++) if (weight.getComponent(i, k) > weight.getComponent(i, lead)) lead = k;
  return lead;
}

function unpin(url, part) {
  if (!detached.has(url)) return;
  const { skinIndex: index, skinWeight: weight } = part.geometry.attributes;
  const forearm = part.skeleton.bones.map((b) => /fore|elbow|wrist|hand/i.test(b.name));
  const leg = part.skeleton.bones.map((b) => /thigh|waist|hip|pelvis|shin|calf/i.test(b.name));
  for (let i = 0; i < index.count; i++) {
    if (!forearm[index.getComponent(i, dominant(weight, i))]) continue;
    const row = [0, 1, 2, 3].map((j) => weight.getComponent(i, j));
    let stray = false;
    for (let k = 0; k < 4; k++) {
      if (!leg[index.getComponent(i, k)]) continue;
      stray ||= row[k] > 0;
      row[k] = 0;
    }
    if (!stray) continue;
    const sum = row[0] + row[1] + row[2] + row[3];
    weight.setXYZW(i, ...row.map((v) => v / sum));
  }
}

async function dressed(url) {
  const rig = await getModel(url);
  const file = binding(url);
  if (!existsSync(file)) return rig;
  const { parts } = await parse(read(file));
  if (parts.length !== 1) throw Error('Expected one independent surface for ' + url);
  restore(url, rig.parts[0], parts[0]);
  if (url === 'canyon/hammer-guard') {
    const guard = await parse(read('art/units/hammer-guard/source.glb'));
    restore(url, rig.parts[1], guard.parts[1]);
  }
  const id = tools[url];
  if (id) {
    const item = await parse(read(binding('props/' + id)));
    // These three meshes are authored directly in the local space of their wrist socket.
    rig.parts[1].geometry = item.parts[0].geometry;
  }
  unpin(url, rig.parts[0]);
  return rig;
}
export async function dressedModel(url) {
  const rig = await dressed(url);
  shod(url, rig.parts[0]);
  return rig;
}

// Bake the planted feet of the oak guardian as well as the skeleton. Pose corrections are deltas from rest.
export function corrections(part) {
  const g = part.geometry;
  const morph = g.morphAttributes.position;
  if (!morph?.length) return (cb, i) => cb(i);
  const position = g.attributes.position;
  const rest = position.clone();
  const p = new T.Vector3();
  const shift = new T.Vector3();
  return (cb, frame) => {
    const weights = part.morphTargetInfluences;
    if (!weights.some(Boolean)) return cb(frame);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(rest, i);
      for (let j = 0; j < morph.length; j++)
        if (weights[j]) p.addScaledVector(shift.fromBufferAttribute(morph[j], i), weights[j]);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    cb(frame);
    position.copy(rest);
  };
}
