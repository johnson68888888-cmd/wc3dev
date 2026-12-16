// Solve contacts on the weighted mesh before writing any palette frames.
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { ZOMBIE } from '../../src/data/zombies.ts';
import { tempo } from './footwork.mjs';
import { hold } from './mixamo-grip.mjs';
import { mq, pos, rot } from './mixamo-source.mjs';
import { beam, procession } from './titan-motion.mjs';

export function apply(rig, f) {
  for (const [key, n] of rig.byName) n.setRotation(f.pose.get(key).toArray());
  rig.byName.get('Hips').setTranslation(f.at.toArray());
}
export function world(rig, f, key, q) {
  const n = rig.byName.get(key);
  const local = rot(n.getParentNode()).invert().multiply(q).normalize();
  n.setRotation(local.toArray());
  f.pose.set(key, local);
}
export function bend(rig, f, parts, target, pole) {
  const [a, b, c] = parts.map((k) => rig.byName.get(k));
  const A = pos(a);
  const B = pos(b);
  const C = pos(c);
  const q = rot(c);
  const shift = target.clone().sub(A);
  const ab = B.clone().sub(A);
  const ac = C.clone().sub(A).normalize();
  const length = ab.length();
  const lower = B.distanceTo(C);
  const distance = Math.min(length + lower - 0.001, Math.max(Math.abs(length - lower) + 0.001, shift.length()));
  const line = shift.normalize();
  const knee = pole ?? ab.clone().addScaledVector(ac, -ab.dot(ac));
  knee.addScaledVector(line, -line.dot(knee)).normalize();
  const projected = (distance * distance + length * length - lower * lower) / (2 * distance);
  const v = line
    .clone()
    .multiplyScalar(projected)
    .addScaledVector(knee, Math.sqrt(Math.max(0, length * length - projected * projected)));
  const turn = (x, y, bone) => new Quaternion().setFromUnitVectors(x.normalize(), y.normalize()).multiply(rot(bone));
  world(rig, f, parts[0], turn(ab, v.clone(), a));
  world(rig, f, parts[1], turn(pos(c).sub(pos(b)), line.multiplyScalar(distance).sub(v), b));
  world(rig, f, parts[2], q);
}
// Both clips blend in the GPU palette. Share one planted stance and absorb the release at the knees.
export function plantRanger(rig, idle, attack) {
  const rest = idle.frames[0];
  apply(rig, rest);
  const anchors = ['Left', 'Right'].map((s) => {
    const chain = ['UpLeg', 'Leg', 'Foot'].map((k) => s + k);
    const foot = rig.byName.get(chain[2]);
    return { chain, at: pos(foot), orientation: rot(foot), toe: `${s}ToeBase` };
  });
  for (const take of [idle, attack]) {
    for (const [i, f] of take.frames.entries()) {
      const t = i / (take.frames.length - 1);
      const load = Math.sin(Math.PI * t) ** 2;
      const recoil = Math.exp(-(((t - ZOMBIE.hitAt - 0.065) / 0.085) ** 2));
      const fire = take === attack;
      f.at.copy(rest.at);
      f.at.y -= fire ? load * (0.013 + 0.011 * recoil) : 0.005 * load;
      f.at.z += fire ? load * (0.019 - 0.042 * recoil) : 0.003 * Math.sin(2 * Math.PI * t);
      f.pose.get('Hips').slerp(rest.pose.get('Hips'), 0.72);
      apply(rig, f);
      for (const { chain, at, orientation, toe } of anchors) {
        bend(rig, f, chain, at);
        world(rig, f, chain[2], orientation);
        f.pose.get(toe).copy(rest.pose.get(toe));
      }
    }
  }
}
function contacts(rig, frames, side) {
  const toe = rig.byName.get(`${side}ToeBase`);
  const phases = frames.slice(0, 40).map((f) => {
    apply(rig, f);
    return pos(toe);
  });
  const at = phases.reduce((j, t, i) => (t.z > phases[j].z ? i : j), 0);
  const start = phases[at];
  const stride = tempo(rig.id).span;
  const duration = ['12C', '16C', '14B'].includes(rig.id) ? 0.32 : 0.48;
  return (i, p) => {
    const t = ((i - at + 40) % 40) / 40;
    const edge = Math.min(1, t / 0.07, (duration + 0.09 - t) / 0.09);
    if (edge <= 0) return p;
    const goal = start.clone();
    goal.z -= stride * t;
    const x = Math.max(-0.09, Math.min(0.09, goal.x - p.x));
    const z = Math.max(-0.135, Math.min(0.135, goal.z - p.z));
    return new Vector3(x * edge, 0, z * edge);
  };
}
export function steps(rig, frames) {
  for (const side of ['Left', 'Right']) {
    const solve = contacts(rig, frames, side);
    for (const [i, f] of frames.entries()) {
      apply(rig, f);
      const p = pos(rig.byName.get(`${side}ToeBase`));
      const delta = solve(i, p);
      if (delta === p || delta.lengthSq() < 1e-6) continue;
      const target = pos(rig.byName.get(`${side}Foot`)).add(delta);
      bend(rig, f, [`${side}UpLeg`, `${side}Leg`, `${side}Foot`], target);
    }
  }
}
// Roll the carried ornaments onto their flat sides before the wrists meet the ground.
function lowerHands(rig, f, i) {
  apply(rig, f);
  const staff = rig.id === '17B';
  const u = Math.min(1, Math.max(0, (i - 17) / 7));
  for (const side of staff ? ['Right'] : ['Left', 'Right']) {
    const key = `${side}Hand`;
    const q = rot(rig.byName.get(key));
    const end = staff ? mq(Math.PI - 0.31, 0.35, 0) : mq(0, 0.43, side === 'Left' ? 1.66 : -1.66);
    world(rig, f, key, q.slerp(end.multiply(rig.bindHands.get(side)), u * u * (3 - 2 * u)));
  }
}
export function reach(rig, f, clip, i) {
  if (rig.grip) {
    apply(rig, f);
    return hold(rig, f, clip, i, bend, world);
  }
  if (clip === 'Die') {
    if (rig.id === '17B' || rig.id === '16C') lowerHands(rig, f, i);
    if (rig.id === '15B') {
      apply(rig, f);
      world(rig, f, 'RightHand', mq(-0.07 - Math.min(0.35, i * 0.018), -0.35 + 0.021 * i, 0));
    }
    return;
  }
  if (!rig.bindHands || rig.id === '16C') return;
  apply(rig, f);
  if (rig.id === '15B') beam(rig, f, clip, i, bend, world);
  else procession(rig, f, clip, i, bend, world);
}
export function seat(rig, take) {
  const { id } = rig;
  const pivots = {
    '03C': [-0.24, 0.8, 0.035],
    '15B': [-0.18, 0.54, 0.09],
  };
  if (!pivots[id] && !rig.grip) return;
  if (!rig.grip) apply(rig, take.frames[Math.round(40 * ZOMBIE.hitAt)]);
  for (const type of id === '02C' ? [6, 7] : [6]) place(rig, type, pivots[id]);
  for (const [n, m] of rig.rest) n.setMatrix(m);
}
function place(rig, type, pivot) {
  const { id, pr, byName, inv, bones } = rig;
  const get = (k) => pr.getAttribute(k);
  const p = get('POSITION');
  const normal = get('NORMAL');
  const parts = get('_PART');
  const shield = type === 7;
  const palm = rig.grip && !shield;
  const key = shield ? 'LeftForeArm' : 'RightHand';
  const b = byName.get(key);
  const offset = shield ? new Vector3(0.38, 0.93, 0.02) : palm ? rig.grip.offset : new Vector3(...pivot);
  const at = pos(b);
  const orient = mq(-Math.PI / 2);
  if (palm) {
    at.add(rig.grip.right);
    orient.copy(rig.grip.face);
  } else if (rig.impact) {
    at.copy(rig.impact.center);
    orient.premultiply(rig.impact.q);
  } else offsetProp(id, shield, at, orient, byName);
  const index = bones.indexOf(b);
  const transform = new Matrix4().fromArray(b.getWorldMatrix()).multiply(inv[index]).invert();
  const q = new Quaternion().setFromRotationMatrix(transform).multiply(orient);
  for (let i = 0; i < p.getCount(); i++) {
    if (parts.getScalar(i) !== type) continue;
    const v = new Vector3(...p.getElement(i, [])).sub(offset);
    if (rig.impact) v.multiply(new Vector3(0.81, 0.96, 0.81));
    v.applyQuaternion(orient).add(at).applyMatrix4(transform);
    p.setElement(i, v.toArray());
    normal.setElement(i, new Vector3(...normal.getElement(i, [])).applyQuaternion(q).toArray());
  }
}

function offsetProp(id, shield, at, orient, byName) {
  if (shield) {
    at.lerp(pos(byName.get('LeftHand')), 0.74).add(new Vector3(0.11, 0.02, 0.025));
    orient.copy(mq(-0.65));
  } else if (id === '03C') {
    orient.identity();
    at.z += 0.065;
  }
}
