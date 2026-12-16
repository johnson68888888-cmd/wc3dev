// Bake local Mixamo and Quaternius reference clips onto packed humanoids for review outside the game.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationMixer, LoopOnce, Quaternion, Vector3 } from 'three/webgpu';
import { req } from './deps.mjs';

const { NodeIO } = req('@gltf-transform/core');
const { EXTTextureWebP } = req('@gltf-transform/extensions');
const io = new NodeIO().registerExtensions([EXTTextureWebP]);
const [bank, packed, output, ...actors] = process.argv.slice(2);
if (!output || !actors.length) throw Error('Pass a bank, packed directory, review directory and actor names');
fs.mkdirSync(output, { recursive: true });
const names = [
  ['Pelvis', 'Hips', 'pelvis', null],
  ['Spine', 'Spine', 'spine_01', 'Pelvis'],
  ['Chest', 'Spine2', 'spine_03', 'Spine'],
  ['Neck', 'Neck', 'neck_01', 'Chest'],
  ['Head', 'Head', 'Head', 'Neck'],
];
for (const [s, side] of [
  ['L', 'Left'],
  ['R', 'Right'],
]) {
  const suffix = `_${s.toLowerCase()}`;
  for (const [joint, mix, ual, parent] of [
    ['Clavicle', 'Shoulder', 'clavicle', 'Chest'],
    ['UpperArm', 'Arm', 'upperarm', `Clavicle${s}`],
    ['Forearm', 'ForeArm', 'lowerarm', `UpperArm${s}`],
    ['Wrist', 'Hand', 'hand', `Forearm${s}`],
    ['Thigh', 'UpLeg', 'thigh', 'Pelvis'],
    ['Shin', 'Leg', 'calf', `Thigh${s}`],
    ['Foot', 'Foot', 'foot', `Shin${s}`],
    ['Toe', 'ToeBase', 'ball', `Foot${s}`],
  ])
    names.push([joint + s, side + mix, ual + suffix, parent]);
}
function joints(scene, mixamo) {
  scene.updateMatrixWorld(true);
  return names.map(([name, mix, ual, parent]) => {
    const node = scene.getObjectByName(mixamo ? `mixamorig${mix}` : ual);
    if (!node) throw Error(`Missing source bone ${name}`);
    const inverse = node.getWorldQuaternion(new Quaternion()).invert();
    // The sources bind arms horizontally, the packed rigs bind arms down.
    if (/^(UpperArm|Forearm|Wrist)/.test(name)) {
      const angle = ((name.endsWith('L') ? 1 : -1) * Math.PI) / 2;
      inverse.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle));
    }
    return { node, inverse, name, parent };
  });
}
function pose(bones, frames) {
  const world = new Map();
  for (const { node, inverse, name, parent } of bones) {
    const q = node.getWorldQuaternion(new Quaternion()).multiply(inverse).normalize();
    world.set(name, q);
    const local = parent ? world.get(parent).clone().invert().multiply(q) : q;
    const values = frames.get(name);
    if (values.length && local.dot(new Quaternion().fromArray(values, values.length - 4)) < 0) {
      local.set(-local.x, -local.y, -local.z, -local.w);
    }
    values.push(...local.toArray());
  }
}
function sample(scene, clip, id, mixamo) {
  const bones = joints(scene, mixamo);
  const hip = bones[0].node;
  const h = hip.getWorldPosition(new Vector3()).y;
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const frames = new Map(names.map(([name]) => [name, []]));
  const offsets = [];
  const count = Math.ceil(clip.duration * 30);
  const times = Array.from({ length: count + 1 }, (_, i) => (clip.duration * i) / count);
  for (const t of times) {
    mixer.setTime(t);
    scene.updateMatrixWorld(true);
    pose(bones, frames);
    offsets.push(hip.getWorldPosition(new Vector3()).divideScalar(h));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  const start = offsets[0].clone();
  const end = offsets.at(-1).clone();
  // Strip net travel, keep lateral weight shifts, crouches and jumps.
  for (const [i, v] of offsets.entries()) {
    const path = start.clone().lerp(end, i / count);
    v.x -= path.x;
    v.z -= path.z;
  }
  return { id, frames, offsets, times };
}
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}
async function library() {
  const list = [];
  const dir = path.join(bank, 'Mixamo');
  const seen = new Set();
  for (const file of fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.fbx'))
    .sort((a, b) => a.length - b.length)) {
    const data = fs.readFileSync(path.join(dir, file));
    const scene = new FBXLoader().parse(Uint8Array.from(data).buffer, '');
    const clip = scene.animations[0];
    const hash = digest(JSON.stringify(clip.tracks.map((t) => [t.name, t.times, t.values])));
    if (seen.has(hash)) continue;
    seen.add(hash);
    list.push({ ...sample(scene, clip, `M/${path.basename(file, '.fbx')}`, true), file, sha256: digest(data) });
  }
  const file = 'universal-animation-library.glb';
  const data = fs.readFileSync(path.join(bank, 'Quaternius', file));
  const model = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '');
  for (const clip of model.animations) {
    if (clip.name === 'A_TPose') continue;
    list.push({ ...sample(model.scene, clip, `Q/${clip.name}`, false), file, sha256: digest(data) });
  }
  return list;
}
// Keep the contact foot on the floor without flattening airborne or prone motion.
function translation(nodes, { id, offsets, frames }) {
  const h = nodes.get('Pelvis').getTranslation()[1];
  const free = /Dying|Death|Run|Jump|Sprint|Jog|Swim|Roll|Driving|Sitting/.test(id);
  return offsets.flatMap((v, i) => {
    const p = v.clone().multiplyScalar(h);
    if (free) return p.toArray();
    let floor = Number.POSITIVE_INFINITY;
    const rotations = new Map();
    const positions = new Map();
    rotations.set('Pelvis', new Quaternion().fromArray(frames.get('Pelvis'), 4 * i));
    positions.set('Pelvis', p);
    for (const side of ['L', 'R']) {
      let parent = 'Pelvis';
      for (const part of ['Thigh', 'Shin', 'Foot', 'Toe']) {
        const name = part + side;
        const bone = nodes.get(name);
        const point = new Vector3(...bone.getTranslation())
          .applyQuaternion(rotations.get(parent))
          .add(positions.get(parent));
        positions.set(name, point);
        rotations.set(
          name,
          rotations
            .get(parent)
            .clone()
            .multiply(new Quaternion().fromArray(frames.get(name), 4 * i)),
        );
        if (part === 'Foot' || part === 'Toe') floor = Math.min(floor, point.y - bone.getWorldTranslation()[1]);
        parent = name;
      }
    }
    p.y -= floor;
    return p.toArray();
  });
}
function append(doc, nodes, clip) {
  const { id, frames, times } = clip;
  const anim = doc.createAnimation(id);
  function access(type, values) {
    if (!values.every(Number.isFinite)) throw Error(`Invalid sample ${id}`);
    return doc
      .createAccessor()
      .setType(type)
      .setArray(new Float32Array(values))
      .setBuffer(doc.getRoot().listBuffers()[0]);
  }
  const time = access('SCALAR', times);
  function track(node, key, values) {
    const out = access(key === 'rotation' ? 'VEC4' : 'VEC3', values);
    const sampler = doc.createAnimationSampler().setInput(time).setOutput(out);
    anim.addSampler(sampler);
    anim.addChannel(doc.createAnimationChannel().setSampler(sampler).setTargetNode(node).setTargetPath(key));
  }
  for (const [name, values] of frames) track(nodes.get(name), 'rotation', values);
  track(nodes.get('Pelvis'), 'translation', translation(nodes, clip));
}
async function retarget(actor, clips) {
  const src = path.join(packed, `${actor}.glb`);
  const dest = path.join(output, `${actor}.glb`);
  if (path.resolve(src).toLowerCase() === path.resolve(dest).toLowerCase())
    throw Error('Use a separate review directory');
  const doc = await io.read(src);
  const nodes = new Map(
    doc
      .getRoot()
      .listNodes()
      .map((n) => [n.getName(), n]),
  );
  for (const [name] of names) {
    if (!nodes.has(name)) throw Error(`${actor} missing ${name}`);
  }
  const count = doc.getRoot().listAnimations().length;
  for (const clip of clips) append(doc, nodes, clip);
  await io.write(dest, doc);
  const saved = (await io.read(dest)).getRoot().listAnimations();
  if (saved.length !== count + clips.length) throw Error(`Lost clips ${actor}`);
  console.log(actor, saved.length, 'clips');
}
const clips = await library();
for (const actor of actors) await retarget(actor, clips);
const catalog = clips.map(({ id, file, times, sha256 }) => ({
  id,
  file,
  seconds: times.at(-1),
  samples: times.length,
  sha256,
}));
fs.writeFileSync(path.join(output, 'index.json'), `${JSON.stringify(catalog, null, 2)}\n`);
