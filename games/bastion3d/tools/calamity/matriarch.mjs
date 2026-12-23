// Brings the rift crown matriarch into the game: fewer triangles on the delivered skeleton, and every motion anew.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/matriarch.mjs <delivery> <rigged folder>   (see README.md)
import path from 'node:path';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver, FPS, lowest, secondsAt, worldOf, writeClip } from './clips.mjs';
import { reduce } from './kit.mjs';
import { LEAP, MOVES, SIZE } from './matriarch-moves.mjs';
import { Matriarch } from './matriarch-rig.mjs';

const { dequantize } = req('@gltf-transform/functions');
const [delivery, rigged] = process.argv.slice(2);
const ID = 'M33';
const TRIANGLES = 105000;
const SHADOW = 14000;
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
await deliver({ doc, prim, id: ID, times, rigged, shadow: SHADOW });
console.log('leap', LEAP.toFixed(2), 'm');
