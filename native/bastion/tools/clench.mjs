// Closes the fist of a body that has no finger bones: the fingers of the glove are rolled round the hilt it carries, in
// the mesh itself, before a clip is played. Every number is in the frame of the hand's bone.
import * as T from 'three';
import { midline } from './clench-line.mjs';

const { smoothstep } = T.MathUtils;
/**
 * `along`: from the wrist to the fingertips, `back`: out of the back of the hand, `knuckle`: how far along the fingers
 * start, `hilt`: its middle as [along, back], `round`: from there to the middle of a finger, `thumb`: which vertices
 * are the thumb, by [across, along, back], and `out`: how far it lies off the hilt.
 */
const FISTS = {
  R21: {
    bone: 'HandR',
    along: [0, -1, 0],
    back: [0, 0, 1],
    knuckle: 0.47,
    hilt: [0.42, 0],
    round: 0.15,
    thumb: (x, u, z) => x > 0.17 && z < 0.06 && u < 0.57,
    out: 0.09,
  },
  R25: {
    bone: 'HandR',
    along: [0.5047, -0.0986, 0.8576],
    back: [-0.0718, 0.9852, 0.1555],
    knuckle: 0.38,
    hilt: [0.425, -0.06],
    round: 0.13,
    thumb: (x, u, z) => x < -0.13 && z < 0 && u > 0.12,
    out: 0,
  },
};

function weightOf(g, i, bone) {
  let sum = 0;
  for (let k = 0; k < 4; k++) if (g.skinIndex.getComponent(i, k) === bone) sum += g.skinWeight.getComponent(i, k);
  return sum;
}

/** Once for every mesh of the body. */
export function clench(id, part) {
  const how = FISTS[id];
  if (!how) return;
  const { bones, boneInverses } = part.skeleton;
  const bone = bones.findIndex((b) => b.name === how.bone);
  const g = part.geometry.attributes;
  const into = boneInverses[bone].clone().multiply(part.bindMatrix);
  const from = into.clone().invert();
  const along = new T.Vector3(...how.along);
  const back = new T.Vector3(...how.back);
  const side = along.clone().cross(back);
  const finger = [];
  const p = new T.Vector3();
  for (let i = 0; i < g.position.count; i++) {
    if (weightOf(g, i, bone) < 0.5) continue;
    p.fromBufferAttribute(g.position, i).applyMatrix4(into);
    const spot = { i, x: p.dot(side), u: p.dot(along), z: p.dot(back) };
    const thumb = how.thumb(spot.x, spot.u, spot.z);
    if (thumb) spot.z -= how.out * smoothstep(spot.u, 0.2, 0.4) * (1 - smoothstep(spot.u, 0.43, 0.51));
    if (thumb) put(spot);
    else if (spot.u > how.knuckle) finger.push(spot);
  }
  // The middle line of the fingers as they were modelled: each has its own bow and length.
  const line = midline(finger.map((f) => ({ ...f, u: f.u - how.knuckle })));
  const start = Math.asin(T.MathUtils.clamp((how.knuckle - how.hilt[0]) / how.round, -1, 1));
  for (const f of finger) {
    const { s, off } = line(f.x, f.u - how.knuckle, f.z);
    const turn = start + s / how.round;
    f.u = how.hilt[0] + (how.round + off) * Math.sin(turn);
    f.z = how.hilt[1] + (how.round + off) * Math.cos(turn);
    put(f);
  }
  g.position.needsUpdate = true;
  function put({ i, x, u, z }) {
    p.copy(side).multiplyScalar(x).addScaledVector(along, u).addScaledVector(back, z).applyMatrix4(from);
    g.position.setXYZ(i, p.x, p.y, p.z);
  }
}
