// Shared by the calamities that came as one still mesh: gives it a skeleton, shares its vertices out among the bones,
// and writes every motion. A body is { id, size, floor, bones, rest, pose(p, t, ride) } in the art's unit; `mid`: the z
// its middle stands at.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FPS, lowest, secondsAt, worldOf, writeClip } from './clips.mjs';

/** From the art's unit to metres, soles at 0. */
const metresOf = ({ size, floor, mid = 0 }) =>
  new Matrix4().makeScale(size, size, size).multiply(new Matrix4().makeTranslation(0, -floor, -mid));
/** The four strongest shares of each vertex, adding up to one. `shares`: (place, vertex) -> { bone: share }. */
export function bind(doc, prim, names, shares) {
  const P = prim.getAttribute('POSITION').getArray();
  const count = P.length / 3;
  const [J, W] = [new Uint8Array(count * 4), new Float32Array(count * 4)];
  for (let v = 0; v < count; v++) {
    const own = Object.entries(shares(new Vector3().fromArray(P, v * 3), v)).sort((a, b) => b[1] - a[1]);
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
const inMetres = (body, m) => {
  const s = 1 / body.size;
  return metresOf(body)
    .multiply(m)
    .multiply(new Matrix4().makeScale(s, s, s));
};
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
export function build(doc, prim, body) {
  const { bones, rest, id, size, floor, mid = 0 } = body;
  const root = doc.getRoot();
  const joints = Object.fromEntries(Object.keys(bones).map((n) => [n, doc.createNode(n)]));
  const world = Object.fromEntries(Object.entries(rest).map(([n, m]) => [n, inMetres(body, m)]));
  for (const [n, { t, q }] of under(bones, world)) {
    joints[n].setTranslation(t).setRotation(q.toArray());
    if (bones[n].up) joints[bones[n].up].addChild(joints[n]);
  }
  const list = Object.values(joints);
  const inverse = Float32Array.from(Object.values(world).flatMap((m) => m.clone().invert().toArray()));
  const accessor = doc.createAccessor().setType('MAT4').setArray(inverse).setBuffer(root.listBuffers()[0]);
  const skin = doc.createSkin(id).setSkeleton(joints.Root).setInverseBindMatrices(accessor);
  for (const j of list) skin.addJoint(j);
  const P = prim.getAttribute('POSITION');
  P.setArray(P.getArray().map((v, i) => (v - [0, floor, mid][i % 3]) * size));
  const scene = root.listScenes()[0];
  for (const n of scene.listChildren()) n.dispose();
  const node = doc.createNode(id).setMesh(root.listMeshes()[0]).setSkin(skin);
  scene.addChild(joints.Root).addChild(node);
  return list;
}
/** Writes `moves`; returns their times and where the tip of the bone `move.point` (or its own for each hit) is. `turn`:
 * how far the
 *  body's own clock runs in one round of a loop. */
export function animate(doc, prim, joints, body, moves, turn) {
  const { bones, rest } = body;
  const times = {};
  const inverse = Object.fromEntries(Object.entries(rest).map(([n, m]) => [n, inMetres(body, m).invert()]));
  for (const move of moves) {
    const last = Math.round(move.seconds * FPS);
    const poses = Array.from({ length: last + 1 }, (_, f) => {
      const t = move.loop && f === last ? 0 : secondsAt(move, f);
      const skinned = body.pose(move.at(t), move.loop ? (t / move.seconds) * turn : t, move.ride?.(t));
      const world = Object.fromEntries(
        joints.map((j) => [j.getName(), inMetres(body, skinned[j.getName()].clone().multiply(rest[j.getName()]))]),
      );
      return under(bones, world);
    });
    writeClip(doc, joints, move, poses);
    const frame = (t) => worldOf(joints, poses[Math.min(last, Math.round(t * FPS))]);
    const { seconds, stride, hits, point, leap } = move;
    const tip = (t, k) => {
      const own = [point].flat()[k] ?? [point].flat()[0];
      return bones[own].along
        .clone()
        .applyMatrix4(metresOf(body))
        .applyMatrix4(inverse[own])
        .applyMatrix4(frame(t).get(own))
        .toArray()
        .map((n) => +n.toFixed(2));
    };
    times[move.name] = {
      ...(leap && { leap }),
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
