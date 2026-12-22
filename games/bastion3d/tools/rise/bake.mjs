// Bakes the entrances of the four horde bosses: clips on the delivered skeletons, without mesh or textures.
// Usage (GLTF_TOOLS set, see ../characters/README.md): node tools/rise/bake.mjs <output folder> [id...]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { drape } from '../duty/cloth.mjs';
import { Pose } from '../duty/pose.mjs';
import { readActor } from './actor.mjs';
import { gaoler } from './gaoler.mjs';
import { king } from './king.mjs';
import { matron } from './matron.mjs';
import { wyrm } from './wyrm.mjs';

const { Document, NodeIO } = req('@gltf-transform/core');
const FPS = 30;
const [to, ...only] = process.argv.slice(2);
const art = (id) => fileURLToPath(new URL(`../../../../art/legion/${id}/source.glb`, import.meta.url));
mkdirSync(to, { recursive: true });

let deepest = '';
/** Lowest point of the skinned body, cloth aside. */
function lowest({ position, joints, weights, bones }, pose, loose) {
  let low = 99;
  const q = new Vector3();
  for (let v = 0; v < position.length / 3; v += 5) {
    if (loose.has(joints[v * 4])) continue;
    let y = 0;
    for (let k = v * 4; k < v * 4 + 4; k++) {
      if (!weights[k]) continue;
      const j = joints[k];
      q.fromArray(position, v * 3)
        .sub(bones[j].head)
        .applyQuaternion(pose.Q[j]);
      y += weights[k] * (q.y + pose.P[j].y);
    }
    if (y < low) {
      low = y;
      deepest = bones[joints[v * 4]].name;
    }
  }
  return low;
}

function bakeClip(body, actor, clip) {
  const pose = new Pose(body);
  const frames = Math.round(clip.seconds * FPS);
  const turns = pose.q.map(() => new Float32Array((frames + 1) * 4));
  const root = new Float32Array((frames + 1) * 3);
  const chains = (actor.chains ?? []).map((c) => ({ ...c, tip: new Vector3(...c.tip) }));
  const loose = new Set(chains.flatMap((c) => c.bones.map((b) => pose.id(b))));
  let under = [9, 0, ''];
  let top = -9;
  let miss = 0;
  let snap = [0, 0, ''];
  const poseAt = (t) => {
    miss = Math.max(miss, clip.pose(pose, t));
  };
  const write = (f, t) => {
    const k = clip.blend?.(t) ?? 0;
    for (const i of loose) pose.q[i].slerp(body.idle.q[i], k);
    pose.solve();
    const y = lowest(body, pose, loose);
    if (y < under[0]) under = [+y.toFixed(2), +t.toFixed(2), deepest];
    top = Math.max(top, y);
    pose.q.forEach((q, i) => {
      const was = new Quaternion().fromArray(turns[i], Math.max(0, f - 1) * 4);
      const s = f && was.dot(q) < 0 ? -1 : 1;
      turns[i].set([q.x * s, q.y * s, q.z * s, q.w * s], f * 4);
      const deg = f ? MathUtils.radToDeg(was.angleTo(q)) : 0;
      if (deg > snap[0]) snap = [+deg.toFixed(1), +t.toFixed(2), pose.bones[i].name];
    });
    pose.P[0]
      .clone()
      .divideScalar(body.scale)
      .toArray(root, f * 3);
  };
  drape(pose, chains, { seconds: clip.seconds, loop: clip.loop, frames, gust: 0.2, poseAt, write });
  if (clip.loop)
    for (const a of [...turns, root]) a.set(a.slice(0, a.length / (frames + 1)), (a.length / (frames + 1)) * frames);
  const times = Float32Array.from({ length: frames + 1 }, (_, f) => (clip.seconds * f) / frames);
  console.log(
    ' ',
    clip.name,
    clip.seconds,
    JSON.stringify({ miss: +miss.toFixed(3), snap, under, top: +top.toFixed(2) }),
  );
  return { name: clip.name, times, turns, root };
}

/** Rotations as normalized shorts: a boss's four clips stay under a few hundred kilobytes. */
async function write(file, body, clips) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const add = (type, array, unit = false) =>
    doc.createAccessor().setType(type).setArray(array).setNormalized(unit).setBuffer(buffer);
  const nodes = body.bones.map((b) => doc.createNode(b.name));
  const scene = doc.createScene();
  body.bones.forEach((b, i) => {
    const from = b.parent < 0 ? new Vector3() : body.bones[b.parent].head;
    nodes[i].setTranslation(b.head.clone().sub(from).divideScalar(body.scale).toArray());
    (b.parent < 0 ? scene : nodes[b.parent]).addChild(nodes[i]);
  });
  doc.getRoot().setDefaultScene(scene);
  for (const c of clips) {
    const clip = doc.createAnimation(c.name);
    const times = add('SCALAR', c.times);
    const still = add('SCALAR', new Float32Array([0]));
    const track = (node, way, output, input) => {
      const s = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
      clip.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(way).setSampler(s));
    };
    c.turns.forEach((a, i) => {
      const short = Int16Array.from(a, (x) => Math.round(x * 32767));
      const fixed = short.every((x, k) => Math.abs(x - short[k % 4]) < 4);
      track(nodes[i], 'rotation', add('VEC4', fixed ? short.slice(0, 4) : short, true), fixed ? still : times);
    });
    track(nodes[0], 'translation', add('VEC3', c.root), times);
  }
  const data = await new NodeIO().writeBinary(doc);
  writeFileSync(file, data);
  return data.length;
}

for (const actor of [king, matron, wyrm, gaoler]) {
  if (only.length && !only.includes(actor.id)) continue;
  const body = await readActor(art(actor.id), actor.height);
  console.log(actor.id);
  const clips = actor.clips(body).map((c) => bakeClip(body, actor, c));
  console.log('  bytes', await write(path.join(to, `${actor.id}R.glb`), body, clips));
}
