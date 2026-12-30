// A fitted palm replaces the old open fingers. Leave the original cuff and the paint above it.
import * as T from 'three';
import { sew } from './fingers.mjs';
import { hand, unfurl } from './palm.mjs';

const v = (...p) => new T.Vector3(...p);

function band(part, handIndex) {
  const { geometry: g, skeleton: s } = part;
  const { position, skinIndex, skinWeight } = g.attributes;
  const to = s.boneInverses[handIndex].clone().multiply(part.bindMatrix);
  const from = to.clone().invert();
  const wrist = s.bones[handIndex];
  const inside = s.bones.map((b) => {
    for (let node = b; node; node = node.parent) if (node === wrist) return true;
    return false;
  });
  const drop = new Uint8Array(position.count);
  const p = v();
  for (let i = 0; i < position.count; i++) {
    let share = 0;
    for (let j = 0; j < 4; j++) if (inside[skinIndex.getComponent(i, j)]) share += skinWeight.getComponent(i, j);
    if (!share) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(to);
    const t = T.MathUtils.smoothstep(share, 0.12, 0.7);
    if (!t) continue;
    drop[i] = t > 0.98 ? 1 : 0;
    p.multiplyScalar(1 - t * 0.957).applyMatrix4(from);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  return remaining(g.index.array, drop);
}

function remaining(old, drop) {
  const faces = [];
  for (let i = 0; i < old.length; i += 3) {
    const a = old[i];
    const b = old[i + 1];
    const c = old[i + 2];
    if (!drop[a] || !drop[b] || !drop[c]) faces.push(a, b, c);
  }
  return faces;
}

export function knit(part, wrist, fit) {
  const g = part.geometry;
  const collar = part.skeleton.bones.findIndex((b) => b.name === wrist);
  if (collar < 0 || fit.which < 0) throw Error('Missing hand at ' + wrist);
  const faces = band(part, collar);
  const fingers = hand(fit);
  const start = g.attributes.position.count;
  faces.push(...sew(g, fingers, fit));
  g.setIndex(faces);
  g.deleteAttribute('tangent');
  return unfurl(part, start, fit);
}
