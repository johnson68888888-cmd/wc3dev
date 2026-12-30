// Cape hems on the original troops used the nearest shin or ankle as their parent. Separate the
// hanging panels at the waist. Only the bake needs the extra joints. The atlas layout stays the same.
import * as T from 'three';
import { panels } from './panels.mjs';

const smooth = T.MathUtils.smoothstep;
const axis = new T.Vector3(1, 0, 0);
const vector = () => new T.Vector3();

// The two skins of the butcher's apron wrap around the sides of his boots. The exposed
// panels are separate below the knees and merge with the belt further up.
function apron(points, index) {
  const pieces = panels(points, index, 0.55);
  const low = new Map();
  for (const [i, p] of points.entries()) low.set(pieces[i], Math.min(low.get(pieces[i]) ?? 10, p.y));
  return points.map((p, i) => {
    const { y, z } = p;
    if (y < 0.55) {
      if (low.get(pieces[i]) < 0.22) return 0;
      if (z < -0.085) return 1;
      if (z > 0.188) return -1;
      return 0;
    }
    const x = Math.abs(p.x);
    const back = smooth(-z + Math.max(0, x - 0.186) * 0.62, 0.142, 0.256);
    const front = smooth(z, 0.155, 0.225) * (1 - smooth(x, 0.315, 0.445));
    return back * (1 - smooth(y, 0.98, 1.087)) * (1 - smooth(x, 0.46, 0.565)) - front * (1 - smooth(y, 0.605, 0.951));
  });
}

function cloth(key, points, index) {
  if (key === 'ranger') {
    const pieces = panels(points, index, 1.34);
    const cape = pieces[points.findIndex((p) => p.y < 0.56 && p.z < -0.15)];
    if (cape === undefined) throw Error('Missing ranger cape');
    return points.map((p, i) => (pieces[i] === cape ? 1 - smooth(p.y, 0.971, 1.34) : 0));
  }
  if (key === 'fatty') return apron(points, index);
  if (key === 'guardsman') {
    // The mantle and the trousers are one connected hide. Feather the join along the inner folds.
    return points.map((p) => smooth(-p.z, 0.123, 0.174) * smooth(p.y, 0.336, 0.447) * (1 - smooth(p.y, 0.752, 1.04)));
  }
  const pieces = panels(points, index, 0.82);
  const pick = (front) => {
    const start = points.findIndex((p) => p.y < 0.52 && Math.abs(p.x) < 0.079 && (front ? p.z > 0.18 : p.z < -0.162));
    return pieces[start];
  };
  const back = pick(false);
  const front = key === 'blademaster' ? null : pick(true);
  if (back === undefined || front === undefined) throw Error('Missing hem on ' + key);
  return points.map((p, i) => {
    const train = pieces[i] === back;
    if (!train && pieces[i] !== front) return 0;
    if (p.y < 0.11) throw Error('Boot joined to the hem on ' + key);
    const sign = train ? 1 : -1;
    return sign * (1 - smooth(p.y, 0.645, 0.818));
  });
}

function boneAt(hip, bind, anchor, name) {
  const bone = new T.Bone();
  bone.name = name;
  hip.add(bone);
  const rest = new T.Matrix4().makeTranslation(anchor);
  bind.clone().multiply(rest).decompose(bone.position, bone.quaternion, bone.scale);
  return { bone, inverse: rest.invert(), rotation: bone.quaternion.clone() };
}

// A panel slides across the back of a moving leg. The guard's short fur stops above the ankle.
function legBones(hip, key, side) {
  const suffix = side === 1 ? 'l' : 'r';
  if (key === 'guardsman' || key === 'fatty') {
    const leg = hip.getObjectByName(side === 1 ? 'LeftLeg' : 'RightLeg');
    const foot = key === 'guardsman' ? null : hip.getObjectByName('Foot' + suffix.toUpperCase());
    return [leg, foot];
  }
  return [hip.getObjectByName('shin_' + suffix), hip.getObjectByName('foot_' + suffix)];
}
function flap(hip, bind, origin, key, side, sign) {
  const heavy = key === 'fatty';
  const z = key === 'ranger' ? -0.195 : heavy ? (sign > 0 ? -0.319 : 0.25) : sign > 0 ? -0.19 : 0.235;
  const anchor = vector().set(side * 0.157, origin.y, z);
  const joint = boneAt(hip, bind, anchor, 'Hem' + side + '_' + sign);
  const [knee, boot] = legBones(hip, key, side);
  const rest = bind.clone().invert();
  const offset = (b, h) => {
    const p = hip.worldToLocal(b.getWorldPosition(vector())).applyMatrix4(rest);
    const behind = (z - p.z) * sign + h;
    return Math.atan2(Math.max(0, behind), Math.max(0.28, origin.y - p.y));
  };
  const pitch = () =>
    Math.max(0.045, offset(knee, heavy ? 0.18 : 0.177), boot ? offset(boot, key === 'ranger' ? 0.141 : 0.164) : 0);
  return { ...joint, pitch, sign, side };
}

function storeWeights(weights, i, { skinIndex, skinWeight }) {
  while (weights.length < 4) weights.push([0, 0]);
  weights.sort((a, b) => b[1] - a[1]);
  const sum = weights.slice(0, 4).reduce((s, p) => s + p[1], 0);
  // With normalized byte weights, let the strongest joint absorb the rounding error.
  let remainder = 1;
  for (let j = 3; j >= 0; j--) {
    skinIndex.setComponent(i, j, weights[j][0]);
    skinWeight.setComponent(i, j, j ? weights[j][1] / sum : remainder);
    remainder -= skinWeight.getComponent(i, j);
  }
}

function bindWeights(part, points, panel, first, hip) {
  const { skinIndex, skinWeight } = part.geometry.attributes;
  let count = 0;
  for (const [i, mix] of panel.entries()) {
    if (!mix) continue;
    count++;
    const belt = hip >= 0 && mix > 0;
    const w = Math.abs(mix) * (belt ? 1 - smooth(points[i].y, 0.82, 0.972) : 1);
    const side = smooth(points[i].x, -0.245, 0.245);
    const at = first + (mix > 0 ? 0 : 2);
    const weights = [
      [at, w * (1 - side)],
      [at + 1, w * side],
    ];
    let waist = Math.abs(mix) - w;
    for (let j = 0; j < 4; j++) {
      const joint = skinIndex.getComponent(i, j);
      const old = skinWeight.getComponent(i, j) * (1 - Math.abs(mix));
      if (joint === hip) waist += old;
      else weights.push([joint, old]);
    }
    if (hip >= 0) weights.push([hip, waist]);
    storeWeights(weights, i, part.geometry.attributes);
  }
  return count;
}

// Attach the locks to the head, with a little lift when the elbow passes underneath to draw the string.
function locks(part, points, jointIndex) {
  const { skinIndex, skinWeight, uv } = part.geometry.attributes;
  const { bones, boneInverses } = part.skeleton;
  const head = bones.find((b) => b.name === 'head');
  const arm = bones.find((b) => b.name === 'upperarm_r');
  const index = bones.indexOf(head);
  const bind = boneInverses[index];
  const tie = vector().set(0.038, 0.793, -0.055);
  const joint = boneAt(head, bind, tie, 'Locks');
  // The pauldron touches the hair at a tiny triangle. Keep their two UV charts separate at the join.
  const seam = vector().set(-0.102, 1.55, -0.016);
  const free = points.map((p, i) => (p.distanceTo(seam) < 0.0033 && uv.getX(i) > 0.5 ? vector().set(p.x, 2, p.z) : p));
  const ids = panels(free, part.geometry.index.array, 1.81);
  const strand = ids[free.findIndex((p) => p.x < -0.32 && p.y > 1.19 && p.y < 1.35 && p.z < -0.03)];
  let count = 0;
  for (const [i, p] of points.entries()) {
    if (ids[i] !== strand) continue;
    const weight = 1 - smooth(p.y, 1.596, 1.81);
    skinIndex.setXYZW(i, jointIndex, index, 0, 0);
    skinWeight.setXYZW(i, weight, 1 - weight, 0, 0);
    count++;
  }
  if (count < 930 || count > 2000) throw Error('Check the ponytail on the ranger');
  const rest = bind.clone().invert();
  const update = (frame) => {
    const shoulder = head.worldToLocal(arm.getWorldPosition(vector())).applyMatrix4(rest);
    const turn = smooth(-shoulder.z, 0.1, 0.136);
    const breeze = frame < 20 ? 0.042 * Math.sin((4 * Math.PI * frame) / 19 + 0.63) : 0;
    const flight = frame >= 40 && frame <= 59 ? 1 - 0.61 * smooth(frame, 41, 49) : 1;
    const draw = 1 - smooth(Math.abs(frame - 23.9), 0.39, 3.8);
    const spin = vector().set(0.347 + breeze + 0.05 * turn, -0.473 + 0.427 * turn, -0.134 - 0.177 * turn);
    const shift = vector()
      .set(-0.014, 0.082, -0.07)
      .lerp(vector().set(-0.012, 0.12, -0.019), turn);
    spin.multiplyScalar(flight).lerp(vector().set(0.7004, -0.919, -0.0712), draw);
    shift.multiplyScalar(flight).lerp(vector().set(0.0763, 0.0586, -0.0867), draw);
    // The loose end lifts past the fingers as they recoil behind the shoulder.
    const loose = 1 - smooth(Math.abs(frame - 32.6), 0.6, 4.1);
    shift.y += 0.063 * loose;
    const angle = new T.Euler(spin.x, spin.y, spin.z, 'YXZ');
    joint.bone.position.copy(tie).add(shift).applyMatrix4(bind);
    joint.bone.quaternion.copy(joint.rotation).multiply(new T.Quaternion().setFromEuler(angle));
    joint.bone.updateMatrixWorld(true);
  };
  return { ...joint, update };
}

function swingAngle(key, frame, pitch, i, p, fall) {
  const a = Math.min(0.92, Math.max(pitch[i], pitch[i ^ 1] * 0.74));
  const drag = frame < 20 ? 0.125 + 0.043 * Math.sin((frame * 4 * Math.PI) / 19 + 0.77 * p.side) : 0.02;
  const rear = key === 'fatty' && p.sign > 0;
  const swing = p.sign > 0 ? drag * (rear ? 0.6 : 1) : 0;
  const incline = T.MathUtils.lerp(0.19, a + swing, fall);
  return p.sign * (rear ? Math.min(0.325, incline) : incline);
}

export function train(key, part) {
  if (!['frost-knight', 'blademaster', 'iron-guard', 'guardsman', 'fatty', 'ranger'].includes(key)) return null;
  const { bones, boneInverses } = part.skeleton;
  const hip = bones.find((b) => b.name.toLowerCase() === 'pelvis');
  const bind = boneInverses[bones.indexOf(hip)];
  const origin = vector().setFromMatrixPosition(bind.clone().invert());
  const { attributes, index } = part.geometry;
  const pts = Array.from({ length: attributes.position.count }, (_, i) =>
    vector().fromBufferAttribute(attributes.position, i).applyMatrix4(part.bindMatrix),
  );
  const low = new T.Box3().setFromPoints(pts).min.y;
  for (const p of pts) p.y -= low;
  const panel = cloth(key, pts, index.array);
  const pieces = [1, -1].flatMap((sign) => [-1, 1].map((side) => flap(hip, bind, origin, key, side, sign)));
  const count = bindWeights(part, pts, panel, bones.length, key === 'fatty' ? bones.indexOf(hip) : -1);
  if (count < 750) throw Error('Check the loose panels on ' + key);
  const tail = key === 'ranger' ? locks(part, pts, bones.length + pieces.length) : null;
  const all = tail ? [...pieces, tail] : pieces;
  part.bind(
    new T.Skeleton(bones.concat(all.map((r) => r.bone)), boneInverses.concat(all.map((r) => r.inverse))),
    part.bindMatrix.clone(),
  );
  return (frame) => {
    tail?.update(frame);
    const fall = frame >= 40 && frame < 60 ? 1 - smooth(frame, 46, 56) : 1;
    const pitch = pieces.map((p) => p.pitch());
    for (const [i, p] of pieces.entries()) {
      const angle = swingAngle(key, frame, pitch, i, p, fall);
      p.bone.quaternion.copy(p.rotation).multiply(new T.Quaternion().setFromAxisAngle(axis, angle));
      p.bone.updateMatrixWorld(true);
    }
  };
}

export function drape(m, cb) {
  if (!m.train) return cb;
  return (frame) => {
    m.train(frame);
    cb(frame);
  };
}
