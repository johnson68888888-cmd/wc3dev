// Bake the four crowd motions and 19C's three additional casts into 41-sample palettes.

import path from 'node:path';
import { Matrix4, Quaternion } from 'three/webgpu';
import { LAMENTS } from '../../src/data/father.ts';
import { ZOMBIE } from '../../src/data/zombies.ts';
import { req } from './deps.mjs';
import { groundStrikes } from './ground-strikes.mjs';
import { apply, plantRanger, reach, seat, steps } from './mixamo-fit.mjs';
import { grips } from './mixamo-grip.mjs';
import { buildRig } from './mixamo-mesh.mjs';
import { dir, io, loadTake, output, rot } from './mixamo-source.mjs';
import { actors, animate } from './mixamo-takes.mjs';
import { figures } from './profiles.mjs';
import { regalia } from './regalia.mjs';

const { prune } = req('@gltf-transform/functions');
function floor(rig, frame, fall) {
  apply(rig, frame);
  const { bones, inv, J, W, pr } = rig;
  const rows = bones.map((b, i) => new Matrix4().fromArray(b.getWorldMatrix()).multiply(inv[i]).elements);
  const p = pr.getAttribute('POSITION').getArray();
  const part = pr.getAttribute('_PART').getArray();
  let low = Number.POSITIVE_INFINITY;
  for (let k = 0; k < part.length; k++) {
    if (part[k] === 6 || part[k] === 7 || (!fall && p[3 * k + 1] > 0.42)) continue;
    let y = 0;
    for (let i = k * 4; i < k * 4 + 4 && W[i]; i++) {
      const m = rows[J[i]];
      y += ((m[1] * p[k * 3] + m[5] * p[k * 3 + 1] + m[9] * p[k * 3 + 2] + m[13]) * W[i]) / 65535;
    }
    low = Math.min(low, y);
  }
  frame.at.y -= low;
}
function smooth(frames, k, clip) {
  const keys = frames.map((f) => f.pose.get(k));
  const pin = clip === 'Attack' ? Math.round(40 * ZOMBIE.hitAt) : -2;
  const max = 0.724;
  for (let pass = 0; pass < 48; pass++)
    for (let i = 1; i <= 40; i++) {
      const p = keys[i - 1];
      const q = keys[i];
      const over = 1 - max / q.angleTo(p);
      if (over <= 0) continue;
      const t = pinned(i, pin);
      const old = p.clone();
      p.slerp(q, t * over);
      q.slerp(old, (1 - t) * over);
    }
}
function track(rig, a, input, n, prop, values) {
  const output = rig.acc(prop === 'rotation' ? 'VEC4' : 'VEC3', new Float32Array(values));
  const sampler = rig.doc.createAnimationSampler().setInput(input).setOutput(output);
  a.addSampler(sampler).addChannel(
    rig.doc.createAnimationChannel().setTargetNode(n).setTargetPath(prop).setSampler(sampler),
  );
}
function write(rig, { clip, duration, frames }) {
  const a = rig.doc.createAnimation(clip);
  const input = rig.acc(
    'SCALAR',
    Float32Array.from({ length: 41 }, (_, i) => (duration * i) / 40),
  );
  if (clip === 'Walk' && rig.id !== '19C') steps(rig, frames);
  for (const [i, f] of frames.entries()) reach(rig, f, clip, i);
  if (clip !== 'Die') {
    frames[40].at.copy(frames[0].at);
    for (const [k, q] of frames[0].pose) frames[40].pose.get(k).copy(q);
  }
  for (const [k, n] of rig.byName) {
    smooth(frames, k, clip);
    const last = new Quaternion();
    const values = frames.flatMap((f) => {
      const q = f.pose.get(k).normalize();
      if (q.dot(last) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      last.copy(q);
      return q.toArray();
    });
    if (clip !== 'Die' && last.dot(frames[0].pose.get(k)) < 0) throw Error(`Full turn ${rig.id} ${clip} ${k}`);
    track(rig, a, input, n, 'rotation', values);
  }
  settle(rig, frames, clip);
  track(
    rig,
    a,
    input,
    rig.byName.get('Hips'),
    'translation',
    frames.flatMap((f) => f.at.toArray()),
  );
  for (const [n, m] of rig.rest) n.setMatrix(m);
}
const crest = { Attack: 0.15, Ribs: 0.23, Harvest: 0.33, Knell: 0.76 };
function settle(rig, frames, clip) {
  for (const f of frames) floor(rig, f, clip === 'Die');
  if (rig.id === '19C' && clip !== 'Die')
    for (const [i, f] of frames.entries())
      f.at.y += 0.09 + 0.049 * Math.sin((i * Math.PI) / 20) + (crest[clip] ?? 0) * Math.sin((i * Math.PI) / 40) ** 2;
}
async function build(id) {
  const name = figures[id][0];
  if (id === '10A') {
    const doc = await io.read(path.join(dir, 'TripoRig', '10A-Crowd.glb'));
    await groundStrikes(doc, name);
    await io.write(output(name), doc);
    return;
  }
  const doc = await io.read(path.join(dir, 'packed', `${name}.glb`));
  const rig = buildRig(doc, (await loadTake(id)).root, id);
  rig.grip = grips(rig);
  if (['15B', '16C', '17B', '18C'].includes(id))
    rig.bindHands = new Map(['Left', 'Right'].map((s) => [s, rot(rig.byName.get(`${s}Hand`))]));
  const takes = [];
  for (const clip of ['Idle', 'Walk', 'Attack', 'Die']) takes.push(await animate(rig, clip));
  if (id === '19C') for (const v of LAMENTS.slice(1)) takes.push(await animate(rig, v.clip));
  if (id === '00C') plantRanger(rig, takes[0], takes[2]);
  for (const take of takes) write(rig, take);
  seat(rig, takes[2]);
  await regalia(rig);
  if (id !== '19C' && id !== '00C') await groundStrikes(doc, name);
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true }));
  await io.write(output(name), doc);
  console.log(id, name, rig.bones.length);
}
for (const id of process.argv.length > 3 ? process.argv.slice(3) : actors) await build(id);

function pinned(i, pin) {
  return i === 1 || i === pin + 1 ? 0 : i === 40 || i === pin ? 1 : 0.5;
}
