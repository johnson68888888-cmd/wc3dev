// Sample the actual downloaded Mixamo takes offline, in the same Y-up space as the game.
import fs from 'node:fs';
import path from 'node:path';
import { Euler as E, Matrix4 as M, Quaternion as Q, Vector3 as V } from 'three/webgpu';
import { req } from './deps.mjs';

const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { MeshoptDecoder, MeshoptEncoder } = req('meshoptimizer');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
export const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
export const dir = path.resolve(process.argv[2]);
export const file = (n) => path.resolve(dir, 'Mixamo', n);
export const read = (n) => JSON.parse(fs.readFileSync(path.resolve(dir, n), 'utf8'));
export const output = (n) => file(`ready/${n}.glb`);
fs.mkdirSync(file('ready'), { recursive: true });
export const mq = (x = 0, y = 0, z = 0) => new Q().setFromEuler(new E(x, y, z, 'YXZ'));
export const pos = (n) => new V(...n.getWorldTranslation());
export const rot = (n) => new Q(...n.getWorldRotation()).normalize();
export const short = (n) => n.getName().replace(/^mixamorig\d*:/, '');
function sample(s, u) {
  const p = s.getInput().getArray();
  const o = s.getOutput();
  const i = Math.min(p.length - 1, Math.max(0, u * (p.length - 1)));
  const j = Math.floor(i);
  const a = o.getElement(j, []);
  const b = o.getElement(Math.ceil(i), []);
  return a.length === 4 ? new Q(...a).slerp(new Q(...b), i - j).normalize() : new V(...a).lerp(new V(...b), i - j);
}
function take(root) {
  const a = root.listAnimations()[0];
  const tracks = new Map();
  const ch = a.listChannels();
  for (const c of ch) if (c.getTargetPath() === 'rotation') tracks.set(short(c.getTargetNode()), c.getSampler());
  const tr = ch.find((c) => c.getTargetPath() === 'translation' && short(c.getTargetNode()) === 'Hips');
  const hip = tr.getTargetNode();
  const arm = hip.getParentNode();
  const turn = rot(arm);
  const ratio = 1 / Math.abs(hip.getTranslation()[2]);
  const v = (u) => sample(tr.getSampler(), u).applyQuaternion(turn).multiplyScalar(ratio);
  const origin = v(0);
  const end = v(1);
  const q = (name, u) => {
    const track = tracks.get(name);
    if (!track) return null;
    const val = sample(track, u);
    return name === 'Hips' ? val.premultiply(turn) : val;
  };
  return { q, move: (u, loop) => v(u).sub(origin.clone().lerp(end, loop ? u : 0)), root };
}
const bank = new Map();
export async function loadTake(id) {
  if (!bank.has(id)) bank.set(id, take((await io.read(file(`${id}-skin.glb`))).getRoot()));
  return bank.get(id);
}
export function lookup(root, scale) {
  const p = root.listMeshes()[0].listPrimitives()[0];
  const sk = root.listSkins()[0];
  const names = sk.listJoints().map(short);
  const attr = (n) => p.getAttribute(n);
  const points = attr('POSITION');
  const table = new Map();
  const token = (v) => v.map((x) => Math.round(x * 10000)).join(',');
  const rows = Array.from({ length: points.getCount() }, (_, i) => {
    const pt = points.getElement(i, []).map((v) => v * scale);
    const ws = attr('WEIGHTS_0').getElement(i, []);
    const slots = attr('JOINTS_0')
      .getElement(i, [])
      .flatMap((j, k) => (ws[k] > 0 ? [[names[j], ws[k]]] : []));
    table.set(token(pt), slots);
    return { pt, slots };
  });
  return (v, max = 0.001) => {
    const matched = table.get(token(v));
    if (matched) return matched;
    let dist = max * max;
    let found;
    for (const { pt, slots } of rows) {
      const x = v[0] - pt[0];
      const y = v[1] - pt[1];
      const z = v[2] - pt[2];
      const d = x * x + y * y + z * z;
      if (d < dist) {
        dist = d;
        found = slots;
      }
    }
    return found;
  };
}
export function weights(list) {
  const sum = new Map();
  for (const [j, v] of list) if (v > 0) sum.set(j, (sum.get(j) ?? 0) + v);
  const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = top.reduce((n, [, v]) => n + v, 0);
  if (!(total > 0)) throw Error('Empty weights');
  return top.map(([j, v]) => [j, v / total]);
}
export function bindMatrix(b) {
  return new M().fromArray(b.getWorldMatrix()).invert();
}
