// Poses a machine from a key: feet that keep the ground, hands that never sink into it, a trunk that follows its legs.
import { Quaternion, Vector3 } from 'three';
import { turn } from '../duty/pose.mjs';

const STILL = [0, 0, 0];
const ROUNDS = 8;
/** A knee never comes closer to the ground (m). */
const KNEE = 0.12;
/** The outermost points of every bone's plates, enough to know how low they hang. */
function hulls({ position, joints, bones }) {
  const ways = Array.from({ length: 80 }, (_, i) => {
    const y = 1 - (2 * i + 1) / 80;
    const r = Math.sqrt(1 - y * y);
    return [r * Math.cos(i * 2.39996), y, r * Math.sin(i * 2.39996)];
  });
  const best = bones.map(() => ways.map(() => [Number.NEGATIVE_INFINITY, 0]));
  for (let v = 0; v < position.length / 3; v++) {
    const mine = best[joints[v * 4]];
    ways.forEach(([x, y, z], k) => {
      const d = x * position[v * 3] + y * position[v * 3 + 1] + z * position[v * 3 + 2];
      if (d > mine[k][0]) mine[k] = [d, v];
    });
  }
  return best.map((list, b) =>
    [...new Set(list.filter(([d]) => d > -1e9).map(([, v]) => v))].map((v) =>
      new Vector3().fromArray(position, v * 3).sub(bones[b].head),
    ),
  );
}
/** The side the middle joint of a limb bulges to at rest. */
function bulge(pose, [a, b, c]) {
  const line = pose.rest(c).clone().sub(pose.rest(a));
  const out = pose.rest(b).clone().sub(pose.rest(a));
  return out.addScaledVector(line, -out.dot(line) / line.lengthSq()).normalize();
}
const p = new Vector3();
/** Lowest point of a bone's plates under the turn `q`, below its joint. */
const drop = (points, q) => points.reduce((low, v) => Math.min(low, p.copy(v).applyQuaternion(q).y), 0);

class Machine {
  constructor({ legs = {}, arms = {} }, body) {
    this.legs = legs;
    this.arms = arms;
    this.hulls = hulls(body);
    const soles = Object.values(legs).map((bones) => bones.at(-1));
    this.knees = Object.values(legs).map((bones) => body.at.get(bones[1]));
    const light = new Set([...Object.values(legs), ...Object.values(arms)].flat());
    this.trunk = body.bones.map((b, i) => (light.has(b.name) ? -1 : i)).filter((i) => i >= 0);
    this.soles = soles.map((n) => body.at.get(n));
  }
  carrier(pose, [root]) {
    return pose.bones[pose.bones[pose.id(root)].parent].name;
  }
  /** Puts the sole of a leg where `key` says: ahead, up, right (m) of its place, toes up, turned out (degrees). A hind
   *  leg names a fourth bone, the foot below its hock, which leans with the step. Returns how it missed. */
  stand(pose, bones, key, loose) {
    const [upper, lower, end, sole] = bones;
    const [ahead = 0, up = 0, side = 0, toes = 0, out = 0] = key;
    const foot = sole ?? end;
    const host = this.carrier(pose, bones);
    const flat = turn([-toes, out, 0]);
    const plates = this.hulls[pose.id(foot)];
    const edge = Math.max(0, drop(plates, new Quaternion()) - drop(plates, flat));
    const target = pose
      .rest(foot)
      .clone()
      .add(new Vector3(ahead, up + edge, side));
    if (loose) {
      target.lerp(pose.carry(host, target), loose);
      flat.premultiply(new Quaternion().slerp(pose.facing(host), loose));
    }
    const lean = turn([sole ? -toes * 0.5 + up * 26 : 0, out, 0]);
    if (sole) target.add(pose.rest(end).clone().sub(pose.rest(sole)).applyQuaternion(lean));
    // the knee keeps its side as the leg swings
    const pole = bulge(pose, bones);
    const line = pose.rest(end).clone().sub(pose.rest(upper)).normalize().applyQuaternion(pose.facing(host));
    const now = target.clone().sub(pose.at(upper)).normalize();
    const side3 = pole.clone().applyQuaternion(pose.facing(host));
    side3.applyQuaternion(new Quaternion().setFromUnitVectors(line, now));
    pose.reach([upper, lower, end], target, side3, pole);
    const miss = target.sub(pose.at(end));
    if (sole) pose.face(end, lean);
    pose.face(foot, flat);
    return { miss, planted: up < 0.05 && loose < 0.1 };
  }
  /** Takes the hand `key` metres from its place at rest, ahead, up and right of what carries the arm. */
  grab(pose, bones, key) {
    const [upper, lower, hand] = bones;
    const host = this.carrier(pose, bones);
    const pole = bulge(pose, bones);
    const id = pose.id(hand);
    const to = pose.rest(hand).clone();
    const target = pose.carry(host, to.add(new Vector3(...key)));
    const way = pole.clone().applyQuaternion(pose.facing(host));
    let miss = pose.reach([upper, lower, hand], target, way, pole);
    for (let i = 0; i < 3; i++) {
      const under = pose.at(hand).y + drop(this.hulls[id], pose.Q[id]);
      if (under > -0.02) break;
      target.y -= under;
      miss = pose.reach([upper, lower, hand], target, way, pole);
    }
    return miss;
  }
  /** How deep the trunk is in the ground. */
  sunk(pose, loose) {
    const parts = loose ? [...this.trunk, ...this.soles] : this.trunk;
    const deep = parts.reduce((d, i) => Math.max(d, -(pose.P[i].y + drop(this.hulls[i], pose.Q[i]))), 0);
    return this.knees.reduce((d, i) => Math.max(d, KNEE - pose.P[i].y), deep);
  }
  /** Every leg to its place. Returns how far off a planted foot is that misses by most. */
  legsOf(pose, key, loose) {
    const worst = new Vector3();
    for (const [n, bones] of Object.entries(this.legs)) {
      const { miss, planted } = this.stand(pose, bones, key[n] ?? STILL, loose);
      if (planted && miss.length() > worst.length()) worst.copy(miss);
    }
    return worst;
  }
  /** The trunk gives way until every planted foot reaches its place and nothing lies under the ground. */
  settle(pose, key) {
    const loose = key.loose?.[0] ?? 0;
    let worst = 0;
    // limp legs first take their place on the body, else it would be lifted off feet it no longer stands on
    if (loose) this.legsOf(pose, key, loose);
    for (let i = 0; i < ROUNDS; i++) {
      const pull = new Vector3(0, this.sunk(pose, loose), 0);
      const miss = this.legsOf(pose, key, loose);
      worst = miss.length();
      if (worst > pull.length()) pull.copy(miss);
      if (pull.length() < 0.004) break;
      pose.shift[0].add(pull);
      pose.solve();
    }
    return worst;
  }
}
/** Poses from keys: `hip` moves the first bone (m), a bone's name turns it (degrees), a leg's or an arm's name takes
 * its
 *  end somewhere, and `loose` 0..1 lets the legs hang from the body. */
export function machineAct(def, body) {
  const machine = new Machine(def, body);
  return (pose, key) => {
    pose.reset();
    if (key.hip) pose.shift[0].fromArray(key.hip);
    for (const [name, t] of Object.entries(key)) if (pose.index.has(name)) pose.bend(name, t);
    pose.solve();
    const miss = machine.settle(pose, key);
    const held = Object.entries(machine.arms).map(([n, bones]) => machine.grab(pose, bones, key[n] ?? STILL));
    return Math.max(miss, ...held);
  };
}
