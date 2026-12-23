// Brings the rift crown matriarch into the game: fewer triangles on the delivered skeleton, and every motion anew.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/matriarch.mjs <delivery> <rigged folder>   (see README.md)
import fs from 'node:fs';
import path from 'node:path';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { at, reduce } from './kit.mjs';
import { LEAP, MOVES, SIZE } from './matriarch-moves.mjs';
import { Matriarch } from './matriarch-rig.mjs';

const { resample, reorder, dequantize, prune } = req('@gltf-transform/functions');
const [delivery, rigged] = process.argv.slice(2);
const ID = 'M33';
const TRIANGLES = 105000;
const SHADOW = 14000;
const FPS = 40;
/** The soles in the art. */
const FLOOR = -0.2;
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2, JOINTS_0: 4, WEIGHTS_0: 4 };

/** Belly plates that were nailed to the ground go to the spine above them, so that she can leave it. */
function freeBelly(prim, joints) {
  const [J, W, P] = ['JOINTS_0', 'WEIGHTS_0', 'POSITION'].map((n) => prim.getAttribute(n).getArray());
  const id = (n) => joints.findIndex((j) => j.getName() === n);
  const ground = id('Ground');
  for (let v = 0; v < P.length / 3; v++)
    for (let k = v * 4; k < v * 4 + 4; k++) {
      if (J[k] !== ground || !W[k]) continue;
      const seg = Math.min(11, Math.max(0, Math.round((240 - P[v * 3] * 1000) / 65)));
      J[k] = id(seg ? `Abdomen_${seg}` : 'Thorax');
    }
}
/** Metres, soles at 0. Returns the resting joints in the art's thousandths. */
function enlarge(doc, prim, skin) {
  const P = prim.getAttribute('POSITION');
  P.setArray(P.getArray().map((v, i) => (v - (i % 3 === 1 ? FLOOR : 0)) * SIZE));
  const heads = {};
  const walk = (node, from) => {
    const own = new Vector3(...node.getTranslation()).add(from);
    heads[node.getName()] = own.clone().multiplyScalar(1000);
    for (const c of node.listChildren()) walk(c, own);
  };
  const joints = skin.listJoints();
  walk(joints[0], new Vector3());
  const world = joints.map((j) => heads[j.getName()].clone().divideScalar(1000));
  for (const p of world) p.set(p.x, p.y - FLOOR, p.z).multiplyScalar(SIZE);
  joints.forEach((j, i) => {
    const up = joints.findIndex((o) => o.listChildren().includes(j));
    j.setTranslation(
      world[i]
        .clone()
        .sub(up < 0 ? new Vector3() : world[up])
        .toArray(),
    );
    j.setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  });
  const inverse = new Float32Array(joints.length * 16);
  for (const [i, p] of world.entries()) inverse.set(new Matrix4().makeTranslation(-p.x, -p.y, -p.z).toArray(), i * 16);
  const buffer = doc.getRoot().listBuffers()[0];
  skin.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(inverse).setBuffer(buffer));
  return heads;
}
/** Lowest vertex, every seventh looked at. */
function lowest(prim, joints, bones) {
  const [P, J, W] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((n) => prim.getAttribute(n).getArray());
  const mats = joints.map((j) => bones.get(j.getName()));
  const [p, sum] = [new Vector3(), new Vector3()];
  let low = [9, ''];
  for (let v = 0; v < P.length / 3; v += 7) {
    let y = 0;
    for (let k = v * 4; k < v * 4 + 4; k++)
      if (W[k]) y += W[k] * sum.copy(p.fromArray(P, v * 3)).applyMatrix4(mats[J[k]]).y;
    if (y < low[0]) low = [y, joints[J[v * 4]].getName()];
  }
  return [+low[0].toFixed(2), low[1]];
}
function worldOf(joints, frame) {
  const out = new Map();
  const visit = (j, up) => {
    const { t, q, s } = frame.get(j.getName());
    const m = up.clone().multiply(new Matrix4().compose(new Vector3(...t), q, new Vector3(...s)));
    out.set(j.getName(), m);
    for (const c of j.listChildren()) visit(c, m);
  };
  visit(joints[0], new Matrix4());
  return out;
}
const secondsAt = (move, f) => (move.seconds * f) / Math.round(move.seconds * FPS);
/** The clip frame by frame: for each joint where it is, turned and swollen, in metres. */
function framesOf(body, joints, move) {
  const last = Math.round(move.seconds * FPS);
  return Array.from({ length: last + 1 }, (_, f) => {
    const t = move.loop && f === last ? 0 : secondsAt(move, f);
    // the slow waves of a loop have to close
    const clock = move.loop ? (t / move.seconds) * ((2 * Math.PI) / 1.3) : t;
    const found = body.pose(move.at(t), clock, move.ride?.(t));
    const own = (name) => found[name] ?? { t: [0, 0, 0], q: new Quaternion(), s: [1, 1, 1] };
    return new Map(
      joints.map((j) => {
        const { t: by, q, s } = own(j.getName());
        const rest = j.getTranslation();
        return [j.getName(), { q, s, t: by.map((v, i) => rest[i] + (v * SIZE) / 1000) }];
      }),
    );
  });
}
function writeClip(doc, joints, move, poses) {
  const buffer = doc.getRoot().listBuffers()[0];
  const add = (type, list) => doc.createAccessor().setType(type).setArray(Float32Array.from(list)).setBuffer(buffer);
  const clip = doc.createAnimation(move.name);
  const input = add(
    'SCALAR',
    poses.map((_, f) => secondsAt(move, f)),
  );
  for (const j of joints) {
    const own = poses.map((p) => p.get(j.getName()));
    // the short way round from each key to the next
    for (let f = 1; f < own.length; f++) {
      const { q } = own[f];
      if (own[f - 1].q.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    }
    for (const [kind, type, data] of [
      ['translation', 'VEC3', own.flatMap((o) => o.t)],
      ['rotation', 'VEC4', own.flatMap((o) => o.q.toArray())],
      ['scale', 'VEC3', own.flatMap((o) => o.s)],
    ]) {
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(add(type, data));
      const channel = doc.createAnimationChannel().setTargetNode(j).setTargetPath(kind).setSampler(sampler);
      clip.addSampler(sampler).addChannel(channel);
    }
  }
}
function animate(doc, prim, skin, heads) {
  const body = new Matriarch(heads);
  const joints = skin.listJoints();
  const bind = joints.map((_, i) => new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])));
  const times = {};
  for (const move of MOVES) {
    const poses = framesOf(body, joints, move);
    writeClip(doc, joints, move, poses);
    const round = (v) => v.toArray().map((n) => +n.toFixed(2));
    const at = (t) => {
      const world = worldOf(joints, poses[Math.min(poses.length - 1, Math.round(t * FPS))]);
      const skinned = new Map(joints.map((j, i) => [j.getName(), world.get(j.getName()).clone().multiply(bind[i])]));
      const mouth = new Vector3().setFromMatrixPosition(world.get('Pharynx'));
      return { mouth: round(mouth), low: lowest(prim, joints, skinned) };
    };
    const { seconds, stride, hits } = move;
    times[move.name] = {
      ...(move.name === 'Breach' && { leap: +LEAP.toFixed(2) }),
      seconds,
      ...(stride && { stride: +stride.toFixed(3) }),
      ...(hits && { hits, at: hits.map((t) => at(t).mouth) }),
    };
    console.log(move.name, [0, 0.25, 0.5, 0.75, 1].map((u) => JSON.stringify(at(u * seconds))).join(' '));
  }
  return times;
}

const doc = await io.read(path.join(delivery, 'models/M33-abyss-matriarch/source.glb'));
await doc.transform(dequantize());
const root = doc.getRoot();
for (const a of root.listAnimations()) a.dispose();
const prim = root.listMeshes()[0].listPrimitives()[0];
const skin = root.listSkins()[0];
freeBelly(prim, skin.listJoints());
reduce(doc, prim, TRIANGLES, attrs);
const heads = enlarge(doc, prim, skin);
const times = animate(doc, prim, skin, heads);
await doc.transform(prune());
fs.mkdirSync(rigged, { recursive: true });
fs.writeFileSync(path.join(rigged, `${ID}.glb`), await io.writeBinary(doc));

const file = at('src/data/calamity-clips.json');
const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
fs.writeFileSync(file, `${JSON.stringify({ ...old, [ID]: times }, null, 2)}\n`);

await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }), resample({ tolerance: 2e-4 }));
layout(doc, prim);
const GAME = at('src/assets/calamity/');
fs.mkdirSync(GAME, { recursive: true });
fs.writeFileSync(path.join(GAME, `${ID}.lod`), coarse(prim, SHADOW));
const glb = await toKtx2(Buffer.from(await io.writeBinary(doc)));
fs.writeFileSync(path.join(GAME, `${ID}.glb`), glb);
console.log(
  ID,
  prim.getIndices().getCount() / 3,
  'triangles',
  (glb.length / 1e6).toFixed(1),
  'MB, leap',
  LEAP.toFixed(2),
  'm',
);
