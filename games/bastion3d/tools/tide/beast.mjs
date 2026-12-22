// The court's creatures: rows of joints in file units, a pose that turns bones by name, and legs that keep their feet.
import { Vector3 } from 'three';
import { bind, skeleton } from './bind.mjs';
import { placer } from './figure.mjs';

/** `rows`: { bone: [parent, joint, thickness, tail] }, file units. `soft`, `rule` as in bind.mjs. */
export function beast(rows, { soft = 6, rule } = {}) {
  return (body) => {
    const to = placer(body);
    const k = body.scale;
    skeleton(
      body,
      Object.entries(rows).map(([n, [parent, at]]) => [n, parent, to(at)]),
    );
    const skin = {};
    for (const [n, [, , r, tail]] of Object.entries(rows)) if (r) skin[n] = [r * k, tail && to.vector(tail)];
    bind(body, skin, { soft, rule: rule && ((p) => rule([p.x / k, p.y / k + body.low, p.z / k])) });
  };
}

const UP = new Vector3(0, 1, 0);
/** Turns every bone the key names; `hip` moves the first one (m). `legs`: { name: [upper, lower, foot] } whose key is
 *  how far the foot stands from its resting place: ahead, up, right. */
export function beastAct(legs = {}) {
  return (pose, key) => {
    pose.reset();
    if (key.hip) pose.shift[0].fromArray(key.hip);
    for (const [name, turn] of Object.entries(key)) if (pose.index.has(name)) pose.bend(name, turn);
    pose.solve();
    let miss = 0;
    for (const [name, bones] of Object.entries(legs)) {
      const foot = pose.rest(bones[2]);
      const target = foot.clone().add(new Vector3().fromArray(key[name] ?? [0, 0, 0]));
      const rest = pose.rest(bones[1]).clone().sub(pose.rest(bones[0]));
      const pole = UP.clone().multiplyScalar(1.4).add(rest.normalize());
      miss = Math.max(miss, pose.reach(bones, target, pole, pole));
    }
    return miss;
  };
}
