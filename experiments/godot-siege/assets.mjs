// Convert project mesh indices and real bone animation to independent GPU vertex animation textures.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const src = 'games/bastion3d/src/assets/';
const dst = 'shots/duel/data/';
const world = JSON.parse(read(`${dst}scenario.json`));
globalThis.ProgressEvent = class extends Event {};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
await MeshoptDecoder.ready;
const tmp = new T.Vector3();
const rot = new T.Quaternion();
const sc = new T.Vector3();
const a = new T.Vector3();
const half = T.DataUtils.toHalfFloat;
const geom = {};
const forms = new Map();
const bytes = read(`${src}models/formations.lod`);
for (let p = 0; p < bytes.length; ) {
  const start = p + 3 + bytes[p];
  const end = start + bytes.readUInt16LE(p + 1);
  forms.set(bytes.subarray(p + 3, start).toString(), bytes.subarray(start, end));
  p = end;
}
async function getModel(name) {
  const buf = read(`${src + name}.glb`);
  const len = buf.readUInt32LE(12);
  const o = JSON.parse(buf.subarray(20, 20 + len));
  delete o.materials;
  delete o.images;
  delete o.textures;
  for (const m of o.meshes) for (const p of m.primitives) delete p.material;
  o.buffers[0].uri = `data:application/octet-stream;base64,${buf.subarray(28 + len).toString('base64')}`;
  const model = await loader.parseAsync(JSON.stringify(o), '');
  model.scene.updateMatrixWorld(true);
  const parts = [];
  model.scene.traverse((n) => {
    if (n.isMesh) parts.push(n);
  });
  return { ...model, parts };
}
function texture(file, name, w) {
  if (!existsSync(`${dst + name}.png`))
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        `art/${file}`,
        '-vf',
        `scale=${w}:-1:flags=lanczos`,
        '-frames:v',
        '1',
        `${dst + name}.png`,
      ],
      { windowsHide: true },
    );
}
function indices(part, b) {
  if (!b) return part.geometry.index.array;
  const len = b.readUInt32LE(0);
  const n = part.geometry.attributes.position.count;
  const out = n > 65536 ? new Uint32Array(len) : new Uint16Array(len);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(out.buffer), len, out.BYTES_PER_ELEMENT, b.subarray(4));
  return out;
}
function remap(list) {
  const map = new Map();
  const ix = new Uint32Array(list.length);
  for (let i = 0; i < list.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const id = list[i + j];
      if (!map.has(id)) map.set(id, map.size);
      ix[i + (j === 0 ? 0 : 3 - j)] = map.get(id);
    }
  return { ix, ids: [...map.keys()] };
}
function sample(m, clips, n, cb) {
  const mixer = new T.AnimationMixer(m.scene);
  for (const [key, start] of clips.entries()) {
    const clip = m.animations.find((c) => c.name === start) || m.animations.find((c) => c.name === 'Idle');
    const action = mixer.clipAction(clip);
    action.setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();
    for (let i = 0; i < n; i++) {
      action.time = ((clip.duration * i) / (n - 1)) * 0.999999;
      mixer.update(0);
      m.scene.updateMatrixWorld(true);
      cb(i + n * key);
    }
    action.stop();
  }
}
const boneM = new T.Matrix4();
const sumM = new T.Matrix4();

function deform(part, j, mtx, worldMat) {
  const attr = part.geometry.attributes;

  sumM.elements.fill(0);
  for (let k = 0; k < 4; k++) {
    const weight = attr.skinWeight.getComponent(j, k);
    if (!weight) continue;
    boneM.fromArray(part.skeleton.boneMatrices, 16 * attr.skinIndex.getComponent(j, k));
    for (let p = 0; p < 16; p++) sumM.elements[p] += weight * boneM.elements[p];
  }
  mtx.copy(worldMat).multiply(part.bindMatrixInverse).multiply(sumM).multiply(part.bindMatrix);
}
function storeHalf(atlas, off, v) {
  if (!atlas) return;
  atlas[off] = half(v.x);
  atlas[off + 1] = half(v.y);
  atlas[off + 2] = half(v.z);
}
function emit(key, part, idx, poses, generate) {
  const { ix, ids } = remap(indices(part, idx));
  const n = ids.length;
  const { position, normal, uv } = part.geometry.attributes;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const tex = new Float32Array(n * 2);
  const width = Math.min(4096, n);
  const rows = Math.ceil(n / width);
  const pixels = width * rows;
  const atlas = poses ? new Uint16Array(pixels * 8 * poses) : null;
  const mtx = new T.Matrix4();
  const normalM = new T.Matrix3();
  const skinned = part.isSkinnedMesh;
  for (let i = 0; i < n; i++) {
    const j = ids[i];
    tex[i * 2] = uv.getX(j);
    tex[i * 2 + 1] = uv.getY(j);
  }
  function bake(frame, worldMat = part.matrixWorld) {
    if (skinned) part.skeleton.update();
    for (let i = 0; i < n; i++) {
      const j = ids[i];
      const off = 4 * (frame * 2 * pixels + i);
      if (skinned) deform(part, j, mtx, worldMat);
      else mtx.copy(worldMat);
      a.fromBufferAttribute(position, j).applyMatrix4(mtx);
      if (!Number.isFinite(a.y)) throw Error(`${key} invalid vertex`);
      if (!frame) a.toArray(pos, i * 3);
      storeHalf(atlas, off, a);
      normalM.getNormalMatrix(mtx);
      a.fromBufferAttribute(normal, j).applyNormalMatrix(normalM);
      if (!frame) a.toArray(nor, i * 3);
      storeHalf(atlas, off + pixels * 4, a);
    }
  }
  if (generate) generate(bake);
  else bake(0);
  const b = new T.Box3().setFromArray(pos);
  geom[key] = { n, index: ix.length, poses, width, rows, min: b.min.toArray(), max: b.max.toArray() };
  write(`${dst + key}.meshbin`, Buffer.concat([pos, nor, tex, ix].map((x) => Buffer.from(x.buffer))));
  if (atlas) write(`${dst + key}.vat`, atlas);
  console.log(key, n, ix.length / 3, poses, 'height', b.max.y - b.min.y);
}
for (const id of ['walker-a', 'walker-b', 'runner', 'fatty', 'guardsman', 'hammer-guard', 'ranger-unit', 'sniper']) {
  const hammer = id === 'hammer-guard';
  const m = await getModel((hammer ? 'canyon/' : 'models/') + id);
  const bake = (cb) => sample(m, ['Walk', 'Attack', 'Die', 'Idle'], 20, cb);
  emit(id, m.parts[0], forms.get(`${id}-horizon`), 80, bake);
  emit(`${id}-mid`, m.parts[0], forms.get(`${id}-mass`), 80, bake);
  if (forms.has(`${id}-shadow`)) emit(`${id}-shade`, m.parts[0], forms.get(`${id}-shadow`), 80, bake);
  texture(
    `units/${id}/${hammer ? 'color-1.jpeg' : id === 'walker-a' ? 'BaseColor-1.webp' : 'BaseColor-0.webp'}`,
    id,
    512,
  );
  if (hammer) {
    emit('hammer', m.parts[1], forms.get(`${id}-hand`), 80, bake);
    emit('hammer-mid', m.parts[1], forms.get(`${id}-prop`), 80, bake);
    texture(`units/${id}/color-6.png`, 'hammer', 256);
  }
}
for (const [j, { id, clip, seconds }] of world.casts.entries()) {
  const m = await getModel(`calamity/${id}`);
  const n = 121;
  const bake = (cb) => {
    const mixer = new T.AnimationMixer(m.scene);
    let last;
    let action;
    for (let t = 0; t < n; t++) {
      const pose = world.poses[t][j];
      const move = pose[3];
      const animation = m.animations.find((a) => a.name === move) || m.animations.find((a) => a.name === 'Idle');
      if (last !== move) {
        if (action) action.stop();
        last = move;
        action = mixer.clipAction(animation);
        action.clampWhenFinished = true;
        action.setLoop(T.LoopOnce, 1);
        action.reset().play();
      }
      action.time =
        move === clip ? Math.min(0.999999, pose[4] / seconds) * animation.duration : pose[4] % animation.duration;
      mixer.update(0);
      m.scene.updateMatrixWorld(true);
      cb(t);
    }
  };
  emit(id, m.parts[0], read(`${src}calamity/${id}.lod`), n, bake);
  texture(`calamity/${id}/baseColor.jpeg`, id, 1024);
  if (id !== 'N01' && id !== 'V12') continue;
  const prop = id === 'N01' ? 'W03' : 'W14';
  const g = await getModel(`calamity/${prop}`);
  const socket = m.scene.getObjectByName(id === 'N01' ? 'Blade' : 'Held');
  const pose = new T.Matrix4();
  emit(prop, g.parts[0], read(`${src}calamity/${prop}.lod`), n, (cb) =>
    bake((frame) => {
      socket.matrixWorld.decompose(tmp, rot, sc);
      pose.compose(tmp, rot, sc.setScalar(1)).multiply(g.parts[0].matrixWorld);
      cb(frame, pose);
    }),
  );
  texture(`calamity/${prop}/baseColor.jpeg`, prop, 512);
}

const cc = await getModel('buildings/cc');
emit('cc', cc.parts[0], null, 0);
texture('buildings/cc/BaseColor-0.webp', 'cc', 1024);
texture('ground/graveSod/BaseColor-0.webp', 'graveSod', 512);

import { finger } from './attachment.mjs';

const hand = (await getModel('calamity/K24')).parts[0];
for (let j = 0; j < 4; j++) emit(`bone${j}`, finger(hand, j), null, 0);
for (const file of [
  'calamity/props/thornSpire',
  'calamity/props/ramSpike',
  'calamity/props/boneSlug',

  'ground/basalt',
  'ground/schist',
  'ground/iceSpire',
]) {
  const key = file.split('/').at(-1);
  const prop = await getModel(file);
  emit(key, prop.parts[0], null, 0);
  texture(`${file}/BaseColor-0.webp`, key, 256);
}
write(`${dst}geometry.json`, JSON.stringify(geom));
