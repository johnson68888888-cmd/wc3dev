// Longer steps for a baked walk. Each thigh swings further about its mean, the sole keeps its bearing, and the hips
// sink just as far as the longer step takes them, so nobody floats and no sole goes under the ground.
import * as T from 'three';
import { further, world } from './legs.mjs';
import { place, turned } from './limbs.mjs';

const SIDES = [
  [/^(ThighL|L_Thigh)$/, /^(FootL|L_Foot)$/],
  [/^(ThighR|R_Thigh)$/, /^(FootR|R_Foot)$/],
];

function mean(rows) {
  const sum = new T.Vector4(0, 0, 0, 0);
  for (const q of rows) {
    const v = new T.Vector4(...q.toArray());
    sum.addScaledVector(v, v.dot(sum) < 0 ? -1 : 1);
  }
  return new T.Quaternion(...sum.normalize().toArray());
}

export function march(m, list, poses, far, { read, write }) {
  const joint = (name) => list.find((b) => name.test(b.name));
  const legs = SIDES.map((side) => side.map(joint));
  const hips = joint(/^(Hips|Hip|Pelvis)$/);
  if (!hips || legs.flat().some((b) => !b)) throw Error(`${m.owner} has no legs to walk on`);
  const middle = legs.map(([thigh]) => mean(poses.map((pose) => pose[list.indexOf(thigh)].q)));
  const low = () => Math.min(...legs.map(([, foot]) => world(foot).y));
  for (const [f, pose] of poses.entries()) {
    write(m, list, pose);
    const was = low();
    for (const [k, [thigh, foot]] of legs.entries()) {
      const sole = turned(foot);
      const own = middle[k].clone().invert().multiply(thigh.quaternion);
      thigh.quaternion.copy(middle[k]).multiply(further(own, far));
      thigh.updateMatrixWorld(true);
      place(foot, sole);
    }
    const spot = world(hips);
    spot.y += was - low();
    place(hips, turned(hips), spot);
    poses[f] = read(list);
  }
}
