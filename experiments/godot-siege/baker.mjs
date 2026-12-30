// Convert project mesh indices and real bone animation to independent GPU vertex animation textures.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const src = 'games/bastion3d/src/assets/';
let dst = 'shots/duel/data/';
export function destination(path) {
  const previous = dst;
  dst = path;
  return previous;
}

globalThis.ProgressEvent = class extends Event {};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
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
const getModel = (name) => parse(read(`${src + name}.glb`));
async function parse(buf) {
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
/** Close-up triangles. The web's own coarse lists collapse across texture seams, which breaks the paint up close. */
function fine(part, triangles) {
  const { position, uv } = part.geometry.attributes;
  const full = Uint32Array.from(part.geometry.index.array);
  if (full.length <= triangles * 3) return full;
  const flat = (attr, n) =>
    Float32Array.from({ length: attr.count * n }, (_, i) => attr.getComponent((i / n) | 0, i % n));
  return MeshoptSimplifier.simplifyWithAttributes(
    full,
    flat(position, 3),
    3,
    flat(uv, 2),
    2,
    // Any lighter, and small triangles on cloth take their colour from another island of the picture.
    [30, 30],
    null,
    triangles * 3,
    0.05,
  )[0];
}
/** A far silhouette. It may cross texture seams, which nobody sees on a tree a hundred pixels tall. */
function rough(part, triangles) {
  const { position } = part.geometry.attributes;
  const flat = Float32Array.from({ length: position.count * 3 }, (_, i) => position.getComponent((i / 3) | 0, i % 3));
  const full = Uint32Array.from(part.geometry.index.array);
  return MeshoptSimplifier.simplifySloppy(full, flat, 3, null, triangles * 3, 0.2)[0];
}
function indices(part, b) {
  if (!b) return part.geometry.index.array;
  if (b instanceof Uint32Array) return b;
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
/** Lays the dead on the ground: neither above it nor in it. Whatever hangs on the body goes with it. */
function settle(m, stand, t) {
  const u = Math.min(1, t / 0.6);
  const ease = u * u * (3 - 2 * u);
  const { position } = m.scene;
  position.copy(stand);
  m.scene.updateMatrixWorld(true);
  const part = m.parts[0];
  const p = new T.Vector3();
  part.skeleton?.update();
  const high = [];
  // Merged gear can be released. Its vertices no longer support the fallen soldier.
  const count = m.supportCount ?? part.geometry.attributes.position.count;
  for (let i = 0; i < count; i += 2) high.push(part.getVertexPosition(i, p).applyMatrix4(part.matrixWorld).y);
  high.sort((x, y) => x - y);
  if (!t) stand.tall = high.at(-1) - high[0];
  // One toe or the rim of a shield does not hold up a body: the lowest twelfth may press into the ground a little.
  const low = Math.max(high[0], high[Math.floor(high.length / 12)] - 0.03 * stand.tall);
  position.y -= low * ease;
  m.scene.updateMatrixWorld(true);
}
/** `n` poses of every clip, or as many as each entry of a list says. `dress` may change the model before a pose. */
function sample(m, clips, n, cb, dress) {
  let first = 0;
  const mixer = new T.AnimationMixer(m.scene);
  const stand = m.scene.position.clone();
  for (const [key, start] of clips.entries()) {
    const clip = m.animations.find((c) => c.name === start) || m.animations.find((c) => c.name === 'Idle');
    const action = mixer.clipAction(clip);
    action.setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();
    const poses = n[key] ?? n;
    for (let i = 0; i < poses; i++) {
      action.time = ((clip.duration * i) / (poses - 1)) * 0.999999;
      mixer.update(0);
      dress?.(start, action.time);
      m.scene.updateMatrixWorld(true);
      if (/^(Death|Die)$/.test(clip.name)) settle(m, stand, i / (poses - 1));
      cb(first + i);
    }
    first += poses;
    action.stop();
    m.scene.position.copy(stand);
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
// A normal folded onto an octahedron, 247 steps a side, kept as the bits of one ordinary half float (never zero,
// denormal, infinite or NaN, which a driver may rewrite). actor.gdshader unpacks it.
const STEPS = 247;
const SPAN = 30 * 1024;
export function foldNormal(v) {
  const sum = Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) || 1;
  let x = v.x / sum;
  let y = v.y / sum;
  if (v.z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  const step = (k) => Math.min(STEPS - 1, Math.max(0, Math.round((k * 0.5 + 0.5) * (STEPS - 1))));
  const code = step(x) * STEPS + step(y);
  return code < SPAN ? code + 1024 : (code - SPAN + 1024) | 0x8000;
}
function storeHalf(atlas, off, v) {
  if (!atlas) return;
  atlas[off] = half(v.x);
  atlas[off + 1] = half(v.y);
  atlas[off + 2] = half(v.z);
}
function storeNormal(atlas, off, v) {
  if (atlas) atlas[off] = foldNormal(v);
}
// Capes modelled in one stiff piece, and how high above the ground they may stay up when their wearer lies there.
const CAPES = { 'visitor-arc-E02R': 0.8, 'visitor-arc-U02': 0.45 };
/** While it dies the cloth above that height sags. */
function sag(key, frame, v) {
  const high = CAPES[key];
  if (!high || frame < 48 || frame > 59 || v.y < high) return;
  v.y = high + (v.y - high) * (1 - 0.78 * Math.min(1, (frame - 47) / 9));
}
function emit(key, part, idx, poses, generate) {
  const { ix, ids } = remap(indices(part, idx));
  const n = ids.length;
  const { position, normal, uv } = part.geometry.attributes;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const tex = new Float32Array(n * 2);
  const rows = Math.ceil(n / 4096);
  const width = Math.ceil(n / rows);
  const pixels = width * rows;
  const atlas = poses ? new Uint16Array(pixels * 4 * poses) : null;
  const mtx = new T.Matrix4();
  const normalM = new T.Matrix3();
  const skinned = part.isSkinnedMesh;
  // The middle of the body in the last pose of dying: there its blood runs together.
  const lies = [0, 0];
  for (let i = 0; i < n; i++) {
    const j = ids[i];
    tex[i * 2] = uv.getX(j);
    tex[i * 2 + 1] = uv.getY(j);
  }
  const rest = (frame, { x, z }) => {
    if (frame !== 59) return;
    lies[0] += x / n;
    lies[1] += z / n;
  };
  function bake(frame, worldMat = part.matrixWorld) {
    if (skinned) part.skeleton.update();
    for (let i = 0; i < n; i++) {
      const j = ids[i];
      const off = 4 * (frame * pixels + i);
      if (skinned) deform(part, j, mtx, worldMat);
      else mtx.copy(worldMat);
      a.fromBufferAttribute(position, j).applyMatrix4(mtx);
      if (!Number.isFinite(a.y)) throw Error(`${key} invalid vertex`);
      sag(key, frame, a);
      if (!frame) a.toArray(pos, i * 3);
      storeHalf(atlas, off, a);
      rest(frame, a);
      normalM.getNormalMatrix(mtx);
      a.fromBufferAttribute(normal, j).applyNormalMatrix(normalM);
      if (!frame) a.toArray(nor, i * 3);
      storeNormal(atlas, off + 3, a);
    }
  }
  if (generate) generate(bake);
  else bake(0);
  const b = new T.Box3().setFromArray(pos);
  geom[key] = { n, index: ix.length, poses, width, rows, min: b.min.toArray(), max: b.max.toArray() };
  if (poses >= 80) geom[key].lies = lies.map((v) => +v.toFixed(3));
  write(`${dst + key}.meshbin`, Buffer.concat([pos, nor, tex, ix].map((x) => Buffer.from(x.buffer))));
  if (atlas) write(`${dst + key}.vat`, atlas);
  console.log(key, n, ix.length / 3, poses, 'height', b.max.y - b.min.y);
  return ids;
}

export { emit, fine, forms, geom, getModel, parse, rough, sample, texture };
