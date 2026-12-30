// Small pose corrections after the two grips, before sampling cloth, sockets and silhouettes.
// A swivel about a planted ankle or a gripping wrist leaves its position and direction intact.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { world } from './legs.mjs';

const paths = JSON.parse(read('native/bastion/data/bake/limbs.json'));
const q = () => new T.Quaternion();
export const turned = (b) => b.getWorldQuaternion(q());

export function place(bone, rotation, spot) {
  if (spot) bone.position.copy(bone.parent.worldToLocal(spot.clone()));
  bone.quaternion.copy(turned(bone.parent).invert()).multiply(rotation);
  bone.updateMatrixWorld(true);
}

// These sleeve and pauldron bones sit beside the arms under Root. Carry their attachment
// points with the corrected joints, keeping the partial turn of the original cloth and plate.
function fittings(id, root) {
  const find = (name) => root.getObjectByName(name);
  if (id === 'V12') return [[find('CuffR'), find('ForeR'), 0.25]];
  if (id === 'R25') return ['L', 'R'].map((side) => [find('Cap' + side), find('Upper' + side), 0.5]);
  return [];
}

function attached([part, limb, weight]) {
  const offset = limb.worldToLocal(world(part));
  const rotation = turned(limb).invert();
  return () => {
    const delta = turned(limb).multiply(rotation);
    const pose = q().slerp(delta, weight).multiply(turned(part));
    place(part, pose, limb.localToWorld(offset));
  };
}

// Several characters animate each bone independently in the same coordinate system. Freeze the
// original pose, including the local offset of each loose fitting, for the next mixer sample.
export function fitted(id, m, moving) {
  const links = fittings(id, m.scene);
  const bones = [...new Set([...moving, ...links.map(([part]) => part)])];
  return (dress, cb, i) => {
    const saved = bones.map((b) => [b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
    const follow = links.map(attached);
    dress();
    for (const apply of follow) apply();
    cb(i);
    for (const [j, bone] of bones.entries()) {
      bone.position.copy(saved[j][0]);
      bone.quaternion.copy(saved[j][1]);
      bone.scale.copy(saved[j][2]);
      bone.updateMatrixWorld(true);
    }
  };
}

export function turn(angles, start) {
  const axis = new T.Vector3().fromArray(angles, start);
  const size = axis.length();
  return q().setFromAxisAngle(axis.normalize(), size);
}

function flex([root, middle, tip], angles) {
  const [a, b, c] = [root, middle, tip].map(world);
  const [upper, lower, end] = [root, middle, tip].map(turned);
  const pinned = angles.length === 1;
  const first = pinned ? q().setFromAxisAngle(c.clone().sub(a).normalize(), angles[0]) : turn(angles, 0);
  const second = pinned ? first : turn(angles, 3).multiply(first);
  const shared = root.parent === middle.parent;
  const elbow = b.clone().sub(a).applyQuaternion(first).add(a);
  const wrist = pinned ? c : c.sub(b).applyQuaternion(second).add(elbow);
  place(root, first.clone().multiply(upper));
  place(middle, second.clone().multiply(lower), shared && elbow);
  const last = angles.length === 9 ? turn(angles, 6).multiply(second) : second;
  place(tip, pinned ? end : last.multiply(end), shared && wrist);
}

// Use one swivel for a fixed wrist. A free arm uses two world rotation vectors and, when the
// hand turns independently at release, one more for the wrist. Evaluate the chain just once.
export function separate(id, m, cb) {
  const tracks = paths[id];
  if (!tracks) return cb;
  const frames = new Map();
  const touched = [];
  for (const { joints, poses } of tracks) {
    const chain = joints.map((k) => m.scene.getObjectByName(k));
    if (chain.some((b) => !b)) throw Error('Missing joint on ' + id + ' ' + joints.join('/'));
    touched.push(...chain);
    for (const [i, ...angles] of poses) {
      if (!frames.has(i)) frames.set(i, []);
      frames.get(i).push(() => flex(chain, angles));
    }
  }
  const run = fitted(id, m, touched);
  return (i) => {
    const moves = frames.get(i);
    if (!moves) return cb(i);
    run(
      () => {
        for (const move of moves) move();
      },
      cb,
      i,
    );
  };
}
