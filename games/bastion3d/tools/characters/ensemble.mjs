// Replace selected torso keys on the original Mixamo rigs without re-encoding meshes, casts or prop sockets.
import fs from 'node:fs';
import path from 'node:path';
import { Quaternion } from 'three/webgpu';
import { GLB_HEROES } from '../../src/data/hero-glb.ts';
import { BOSS_DEF } from '../../src/data/zombies.ts';
import { req } from './deps.mjs';
import { chosen, readTakes } from './takes.mjs';

const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { MeshoptDecoder } = req('meshoptimizer');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [originals, output] = process.argv.slice(2);
if (path.resolve(originals).toLowerCase() === path.resolve(output).toLowerCase())
  throw Error('Keep the original rig files');
const bank = await readTakes(process.env.MOTION_REFERENCE);
const selection = {
  '04': ['ranger', 'hero', 0.16, 0.38],
  '05': ['iron-guard', 'iron', 0.27, 0.64],
  '06': ['blademaster', 'blademaster', 0.32, 0.61],
  '07': ['frost-knight', 'lichking', 0.24, 0.48],
  '08': ['ghoul', 'ghoul', 0.43, 0.73],
  19: ['plague-king', 'king', 0.36, 0.58],
};
const joints = {
  'mixamorig:Spine': ['Spine', 0.48],
  spine: ['Spine', 0.52],
  chest: ['Chest', 1],
  neck: ['Neck', 0.74],
  head: ['Head', 0.57],
};
function rewrite(sampler, id, mode, duration, [joint, gain]) {
  const [, key, limit, strength] = selection[id];
  const src = sampler.getOutput();
  const times = sampler.getInput().getArray();
  const hit = key === 'king' ? BOSS_DEF.impactAt / BOSS_DEF.attackDur : GLB_HEROES[key].attack.hit / duration;
  const data = new Int16Array(times.length * 4);
  const last = new Quaternion();
  for (const [i, t] of times.entries()) {
    const take = chosen(bank, id, mode, t / duration, hit);
    const q = new Quaternion().fromArray(src.getElement(i, [])).normalize();
    const target = take.sample(joint);
    if (joint === 'Spine') target.slerp(new Quaternion(), 1 - gain);
    const alpha = (mode === 1 ? strength : take.torso) * take.power;
    q.slerp(target, alpha * Math.min(gain, limit / Math.max(0.001, q.angleTo(target)))).normalize();
    const sign = q.dot(last) < 0 ? -1 : 1;
    q.set(sign * q.x, sign * q.y, sign * q.z, sign * q.w);
    last.copy(q);
    data.set(
      q.toArray().map((x) => Math.round(x * 32767)),
      4 * i,
    );
  }
  return Buffer.from(data.buffer);
}
function replace(json, parts, uses, sampler, values) {
  const acc = json.accessors[sampler.output];
  const offset = json.buffers[0].byteLength;
  const view = json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: values.byteLength }) - 1;
  const next = { type: 'VEC4', componentType: 5122, normalized: true, bufferView: view, count: acc.count };
  if (uses.get(sampler.output) > 1) sampler.output = json.accessors.push(next) - 1;
  else json.accessors[sampler.output] = next;
  json.buffers[0].byteLength += values.byteLength;
  parts.push(values);
}
function encode(json, parts) {
  const header = Buffer.alloc(20);
  const bin = Buffer.alloc(8);
  const raw = Buffer.from(JSON.stringify(json));
  const meta = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4, 32)]);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + meta.length + json.buffers[0].byteLength, 8);
  header.writeUInt32LE(meta.length, 12);
  header.write('JSON', 16);
  bin.writeUInt32LE(json.buffers[0].byteLength);
  bin.write('BIN', 4);
  return Buffer.concat([header, meta, bin, ...parts]);
}
function counts(json) {
  const uses = new Map();
  for (const a of json.animations) for (const s of a.samplers) uses.set(s.output, (uses.get(s.output) ?? 0) + 1);
  return uses;
}
function edit(id, doc, json, parts) {
  const uses = counts(json);
  for (const [i, a] of json.animations.entries()) {
    const mode = { Idle: 3, Attack: 1, Walk: 0, WalkFast: 0, Charge: 0 }[a.name];
    if (mode === undefined) continue;
    const clip = doc.getRoot().listAnimations()[i];
    const dur = Math.max(...clip.listSamplers().map((s) => s.getInput().getArray().at(-1)));
    for (const [j, c] of a.channels.entries()) {
      const name = json.nodes[c.target.node].name;
      if (c.target.path !== 'rotation' || !Object.hasOwn(joints, name)) continue;
      const channel = clip.listChannels()[j];
      if (channel.getTargetNode().getName() !== name) throw Error('Channel order mismatch');
      const values = rewrite(channel.getSampler(), id, mode, dur, joints[name]);
      replace(json, parts, uses, a.samplers[c.sampler], values);
    }
  }
}
fs.mkdirSync(output, { recursive: true });
for (const [id, [file]] of Object.entries(selection)) {
  const buf = fs.readFileSync(path.join(originals, `${file}.glb`));
  const end = 20 + buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, end));
  const parts = [buf.subarray(end + 8)];
  const doc = await io.readBinary(buf);
  edit(id, doc, json, parts);
  const result = encode(json, parts);
  await io.readBinary(result);
  fs.writeFileSync(path.join(output, `${file}.glb`), result);
  console.log(id, file, result.length - buf.length);
}
