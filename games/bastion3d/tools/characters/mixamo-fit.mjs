// Solve contacts on the weighted mesh before writing any palette frames.
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { tempo } from './footwork.mjs';
import { hold } from './mixamo-grip.mjs';
import { mq, pos, rot } from './mixamo-source.mjs';

export function apply(rig, f) {
  for (const [key, n] of rig.byName) n.setRotation(f.pose.get(key).toArray());
  rig.byName.get('Hips').setTranslation(f.at.toArray());
}
function world(rig, f, key, q) {
  const n = rig.byName.get(key);
  const local = rot(n.getParentNode()).invert().multiply(q).normalize();
  n.setRotation(local.toArray());
  f.pose.set(key, local);
}
function bend(rig, f, parts, target) {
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
  const knee = ab.clone().addScaledVector(ac, -ab.dot(ac));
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
export function reach(rig, f, clip, i) {
  if (rig.grip) {
    apply(rig, f);
    return hold(rig, f, clip, i, bend, world);
  }
  if (clip === 'Die') {
    if (rig.id === '15B') {
      apply(rig, f);
      world(rig, f, 'RightHand', mq(-0.07 - Math.min(0.35, i * 0.018), -0.35 + 0.021 * i, 0));
    }
    return;
  }
  const { id, byName } = rig;
  if (id !== '15B') return;
  apply(rig, f);
  carry(rig, f, clip, i, byName);
}
export function seat(rig, take) {
  const { id } = rig;
  const pivots = {
    '03C': [-0.24, 0.8, 0.035],
    '15B': [-0.18, 0.54, 0.09],
  };
  if (!pivots[id] && !rig.grip) return;
  if (!rig.grip) apply(rig, take.frames[22]);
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
  } else offsetProp(id, shield, at, orient, byName);
  const index = bones.indexOf(b);
  const transform = new Matrix4().fromArray(b.getWorldMatrix()).multiply(inv[index]).invert();
  const q = new Quaternion().setFromRotationMatrix(transform).multiply(orient);
  for (let i = 0; i < p.getCount(); i++) {
    if (parts.getScalar(i) !== type) continue;
    const v = new Vector3(...p.getElement(i, [])).sub(offset).applyQuaternion(orient).add(at).applyMatrix4(transform);
    p.setElement(i, v.toArray());
    normal.setElement(i, new Vector3(...normal.getElement(i, [])).applyQuaternion(q).toArray());
  }
}

function carry(rig, f, clip, i, byName) {
  const t = clip === 'Attack' ? Math.sin((Math.PI * i) / 40) ** 4 : 0;
  const center = pos(byName.get('Spine2')).add(new Vector3(0, -0.34 + 0.04 * t, 0.48 + 0.18 * t));
  for (const side of ['Left', 'Right']) {
    const p = center.clone().add(new Vector3(side === 'Left' ? 0.31 : -0.31, 0, side === 'Left' ? 0.065 : -0.065));
    bend(rig, f, [`${side}Arm`, `${side}ForeArm`, `${side}Hand`], p);
  }

  world(rig, f, 'RightHand', mq(-0.04, -0.38 + 0.38 * t, 0));
}

function offsetProp(id, shield, at, orient, byName) {
  if (shield) {
    at.lerp(pos(byName.get('LeftHand')), 0.74).add(new Vector3(0.11, 0.02, 0.025));
    orient.copy(mq(-0.65));
  } else if (id === '03C') {
    orient.identity();
    at.z += 0.065;
  } else if (id === '15B') {
    at.lerp(pos(byName.get('LeftHand')), 0.5);
    at.z += 0.33;
    orient.multiply(mq(0, 0.12, 0));
  }
}
