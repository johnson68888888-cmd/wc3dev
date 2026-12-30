// A shared grip constrains both arms. The shoulders and the blade keep their authored timing.
// Fit the wrists to their finite reach, then put the elbows on the bind-length bend circles.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { world } from './legs.mjs';
import { fitted, place, turned } from './limbs.mjs';
import { elbow } from './ram-motion.mjs';

const curves = JSON.parse(read('native/bastion/data/bake/grasp.json'));
const v = () => new T.Vector3();
const q = () => new T.Quaternion();
const span = (a, b) => b.clone().sub(a);

function arm(m, side) {
  const bones = ['Upper', 'Fore', 'Hand'].map((key) => m.scene.getObjectByName(key + side));
  const { bones: rig, boneInverses } = m.parts[0].skeleton;
  const [a, b, c] = bones.map((bone) => v().setFromMatrixPosition(boneInverses[rig.indexOf(bone)].clone().invert()));
  return { bones, upper: span(a, b), lower: span(b, c) };
}

function align(bone, original, from, to) {
  const orientation = turned(bone).normalize();
  const axis = original.clone().applyQuaternion(orientation).normalize();
  const change = q().setFromUnitVectors(axis, span(from, to).normalize());
  bone.scale.setScalar(1);
  place(bone, change.multiply(orientation), from);
}

function bend({ bones: [arm, fore, hand], upper, lower }, wrist, pole, turn) {
  const shoulder = world(arm);
  const bent = elbow(shoulder, wrist, pole, upper.length(), lower.length());
  align(arm, upper, shoulder, bent);
  align(fore, lower, bent, wrist);
  place(hand, turn.clone().multiply(turned(hand)), wrist);
}

function correct({ bones: [top], upper, lower }, wrist) {
  const shoulder = world(top);
  const path = span(shoulder, wrist);
  const reach = upper.length() + lower.length() - 0.0001;
  return path.clone().clampLength(0, reach).sub(path);
}

// Only constrain the second wrist while its fingers share the handle. Measure across
// the handle in weapon space so a hand can slide along it during the approach.
export function supportWeight(weapon, hand, support, palm = world(support[2]), lead = world(hand)) {
  const offset = span(lead, palm).applyQuaternion(turned(weapon).invert());
  const radius = world(support[1]).distanceTo(world(support[2]));
  if (offset.y > 0.04 * radius) return 0;
  return 1 - T.MathUtils.smoothstep(Math.hypot(offset.x, offset.z) / radius, 0.05, 0.31);
}

// Each sample stores two wrist translations in metres, a world rotation vector and two elbow poles.
// The free palm can slide along the scythe before closing. Move the hilt and both wrists together.
function solve(right, left, weapon, row) {
  const at = (i) => v().fromArray(row, i);
  const r = world(right.bones[2]);
  const a = r.clone().add(at(1));
  const b = world(left.bones[2]).add(at(4));
  const axis = at(7);
  const angle = axis.length();
  const turn = q().setFromAxisAngle(axis.normalize(), angle);
  const weight = supportWeight(weapon, right.bones[2], left.bones);
  const locked = span(r, world(left.bones[2])).applyQuaternion(turn).add(a);
  // The gauntlets occupy a length of shaft. Slide the lower palm along it before the reach solve.
  // Blend from the free wrist while catching the shaft and back to it as the hand opens.
  const slide = row[16] ?? 0;
  const hold = row[17] ?? 1;
  if (slide) locked.add(v().set(0, -slide, 0).applyQuaternion(turned(weapon)).applyQuaternion(turn));
  b.lerp(locked, weight * hold);
  for (let j = 0; j < 16; j++) {
    const next = correct(right, a);
    a.add(next);
    b.add(next);
    const more = correct(left, b);
    a.add(more);
    b.add(more);
    if (next.lengthSq() + more.lengthSq() < 1e-11) break;
  }
  const handle = span(r, world(weapon)).applyQuaternion(turn).add(a);
  bend(right, a, at(10), turn);
  bend(left, b, at(13), turn);
  place(weapon, turn.multiply(turned(weapon)), handle);
}

export function grasp(id, m, cb) {
  if (!curves[id]) return cb;
  const frames = new Map(curves[id].map((row) => [row[0], row]));
  const right = arm(m, 'R');
  const left = arm(m, 'L');
  const weapon = m.scene.getObjectByName(id === 'R25' ? 'Held' : 'Blade');
  const dress = fitted(id, m, [...right.bones, ...left.bones, weapon]);
  return (i) => {
    const row = frames.get(i);
    if (!row) return cb(i);
    dress(() => solve(right, left, weapon, row), cb, i);
  };
}
