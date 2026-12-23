// Shared by the calamities that move: writes a clip frame by frame, looks where a body is in it, and delivers the model
// with its .lod and the times the rules read.
import fs from 'node:fs';
import path from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { at } from './kit.mjs';

const { resample, reorder, prune } = req('@gltf-transform/functions');
export const FPS = 40;
export const secondsAt = (move, f) => (move.seconds * f) / Math.round(move.seconds * FPS);
/** Lowest vertex, every seventh looked at. */
export function lowest(prim, joints, bones) {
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
export function worldOf(joints, frame) {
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
export function writeClip(doc, joints, move, poses) {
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
/** The portable model, the game's own, its shadow of `shadow` triangles, and its clips' times. */
export async function deliver({ doc, prim, id, times, rigged, shadow }) {
  await doc.transform(prune());
  fs.mkdirSync(rigged, { recursive: true });
  fs.writeFileSync(path.join(rigged, `${id}.glb`), await io.writeBinary(doc));
  const file = at('src/data/calamity-clips.json');
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  fs.writeFileSync(file, `${JSON.stringify({ ...old, [id]: times }, null, 2)}\n`);
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }), resample({ tolerance: 2e-4 }));
  layout(doc, prim);
  const game = at('src/assets/calamity/');
  fs.mkdirSync(game, { recursive: true });
  fs.writeFileSync(path.join(game, `${id}.lod`), coarse(prim, shadow));
  const glb = await toKtx2(Buffer.from(await io.writeBinary(doc)));
  fs.writeFileSync(path.join(game, `${id}.glb`), glb);
  console.log(id, prim.getIndices().getCount() / 3, 'triangles', (glb.length / 1e6).toFixed(1), 'MB');
}
