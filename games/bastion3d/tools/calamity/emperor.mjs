// Brings the bone emperor into the game: fewer triangles, a skeleton of his own and every motion.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/emperor.mjs <delivery> <rigged folder>   (see README.md)
import path from 'node:path';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver, FPS, lowest, secondsAt, worldOf, writeClip } from './clips.mjs';
import { restOf, weightsOf } from './emperor-bones.mjs';
import { FLOOR, MOVES, SIZE } from './emperor-moves.mjs';
import { BoneEmperor } from './emperor-rig.mjs';
import { reduce } from './kit.mjs';

const { dequantize } = req('@gltf-transform/functions');
const [delivery, rigged] = process.argv.slice(2);
const TRIANGLES = 110000;
const SHADOW = 14000;
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
/** From the art's unit to metres, soles at 0. */
const METRES = new Matrix4().makeScale(SIZE, SIZE, SIZE).multiply(new Matrix4().makeTranslation(0, -FLOOR, 0));

/** The vertices of pieces that hang free of the body: his two outer horns. */
function looseOf(P, index) {
  const of = new Map();
  const slot = Array.from({ length: P.length / 3 }, (_, v) => {
    const key = [0, 1, 2].map((e) => Math.round(P[v * 3 + e] * 1e5)).join();
    if (!of.has(key)) of.set(key, v);
    return of.get(key);
  });
  const up = Int32Array.from(slot, (_, v) => v);
  const top = (v) => {
    let r = v;
    while (up[r] !== r) r = up[r] = up[up[r]];
    return r;
  };
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) up[top(slot[index[i]])] = top(slot[index[i + k]]);
  const size = new Map();
  for (const v of slot) size.set(top(v), (size.get(top(v)) ?? 0) + 1);
  const body = [...size].sort((a, b) => b[1] - a[1])[0][0];
  return slot.map((v) => top(v) !== body);
}
/** The four strongest shares of each vertex, adding up to one. */
function bind(doc, prim, names) {
  const P = prim.getAttribute('POSITION').getArray();
  const loose = looseOf(P, prim.getIndices().getArray());
  const [J, W] = [new Uint8Array(loose.length * 4), new Float32Array(loose.length * 4)];
  for (const [v, free] of loose.entries()) {
    const own = Object.entries(weightsOf(new Vector3().fromArray(P, v * 3), free)).sort((a, b) => b[1] - a[1]);
    const four = own.slice(0, 4);
    const sum = four.reduce((n, [, w]) => n + w, 0);
    for (const [k, [name, w]] of four.entries()) {
      J[v * 4 + k] = names.indexOf(name);
      W[v * 4 + k] = w / sum;
    }
  }
  const buffer = doc.getRoot().listBuffers()[0];
  for (const [name, data] of [
    ['JOINTS_0', J],
    ['WEIGHTS_0', W],
  ])
    prim.setAttribute(name, doc.createAccessor().setType('VEC4').setArray(data).setBuffer(buffer));
}
/** A bone's place in metres; its own length stays 1. */
const metres = (m) =>
  METRES.clone()
    .multiply(m)
    .multiply(new Matrix4().makeScale(1 / SIZE, 1 / SIZE, 1 / SIZE));
function local(m) {
  const [t, q, s] = [new Vector3(), new Quaternion(), new Vector3()];
  m.decompose(t, q, s);
  return { t: t.toArray(), q, s: s.toArray() };
}
/** Matrices by name to each bone's own place under its parent. */
const under = (bones, world) =>
  new Map(
    Object.entries(bones).map(([n, { up }]) => [
      n,
      local(up ? world[up].clone().invert().multiply(world[n]) : world[n].clone()),
    ]),
  );
function build(doc, prim, bones, rest) {
  const root = doc.getRoot();
  const joints = Object.fromEntries(Object.keys(bones).map((n) => [n, doc.createNode(n)]));
  const world = Object.fromEntries(Object.entries(rest).map(([n, m]) => [n, metres(m)]));
  for (const [n, { t, q }] of under(bones, world)) {
    joints[n].setTranslation(t).setRotation(q.toArray());
    if (bones[n].up) joints[bones[n].up].addChild(joints[n]);
  }
  const list = Object.values(joints);
  const inverse = Float32Array.from(Object.values(world).flatMap((m) => m.clone().invert().toArray()));
  const accessor = doc.createAccessor().setType('MAT4').setArray(inverse).setBuffer(root.listBuffers()[0]);
  const skin = doc.createSkin('K24').setSkeleton(joints.Root).setInverseBindMatrices(accessor);
  for (const j of list) skin.addJoint(j);
  const P = prim.getAttribute('POSITION');
  P.setArray(P.getArray().map((v, i) => (v - (i % 3 === 1 ? FLOOR : 0)) * SIZE));
  const scene = root.listScenes()[0];
  for (const n of scene.listChildren()) n.dispose();
  const body = doc.createNode('K24').setMesh(root.listMeshes()[0]).setSkin(skin);
  scene.addChild(joints.Root).addChild(body);
  return list;
}
function animate(doc, prim, joints, body, rest) {
  const times = {};
  const inverse = Object.fromEntries(Object.entries(rest).map(([n, m]) => [n, metres(m).invert()]));
  for (const move of MOVES) {
    const last = Math.round(move.seconds * FPS);
    const poses = Array.from({ length: last + 1 }, (_, f) => {
      const t = move.loop && f === last ? 0 : secondsAt(move, f);
      const skinned = body.pose(move.at(t), move.loop ? (t / move.seconds) * 4 * Math.PI : t);
      const world = Object.fromEntries(
        joints.map((j) => [j.getName(), metres(skinned[j.getName()].clone().multiply(rest[j.getName()]))]),
      );
      return under(body.bones, world);
    });
    writeClip(doc, joints, move, poses);
    const frame = (t) => worldOf(joints, poses[Math.min(last, Math.round(t * FPS))]);
    const { seconds, stride, hits, point } = move;
    const tip = (t) =>
      body.bones[point].along
        .clone()
        .applyMatrix4(METRES)
        .applyMatrix4(inverse[point])
        .applyMatrix4(frame(t).get(point))
        .toArray()
        .map((n) => +n.toFixed(2));
    times[move.name] = {
      seconds,
      ...(stride && { stride: +stride.toFixed(3) }),
      ...(hits && { hits, at: hits.map(tip) }),
    };
    const low = (t) => {
      const world = frame(t);
      return lowest(prim, joints, new Map([...world].map(([n, m]) => [n, m.clone().multiply(inverse[n])])));
    };
    console.log(
      move.name,
      [0, 0.25, 0.5, 0.75, 1].map((u) => low(u * seconds).join(':')).join(' '),
      JSON.stringify(times[move.name].at ?? ''),
    );
  }
  return times;
}

const doc = await io.read(path.join(delivery, 'models/K24-bone-emperor/source.glb'));
await doc.transform(dequantize());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
reduce(doc, prim, TRIANGLES, attrs);
const body = new BoneEmperor();
const rest = Object.fromEntries(Object.entries(body.bones).map(([n, b]) => [n, restOf(b)]));
bind(doc, prim, Object.keys(body.bones));
const joints = build(doc, prim, body.bones, rest);
const times = animate(doc, prim, joints, body, rest);
await deliver({ doc, prim, id: 'K24', times, rigged, shadow: SHADOW });
