// At the end of a fall turn each free limb about its own joint until the first point touches.
// A hand, a boot and a cloak have different thickness. Test the weighted vertices on the model
// itself so one especially heavy pack does not keep both feet off the floor.
import * as T from 'three';
import { incline } from './balance.mjs';
import { twist, world } from './legs.mjs';

const DOWN = new T.Vector3(0, -1, 0);
const blend = T.MathUtils.smoothstep;
const asin = (v) => Math.asin(T.MathUtils.clamp(v, -1, 1));

function indices(part, count, joint) {
  const { skinIndex: ids, skinWeight: weights } = part.geometry.attributes;
  const belongs = part.skeleton.bones.map((b) => {
    for (let p = b; p; p = p.parent) if (p === joint) return true;
    return false;
  });
  const keep = [];
  for (let j = 0; j < count; j++) {
    let influence = 0;
    for (let k = 0; k < 4; k++) if (belongs[ids.getComponent(j, k)]) influence += weights.getComponent(j, k);
    if (influence > 0.61) keep.push(j);
  }
  return keep;
}

function easeDown(part, chain, floor, portion, lift = false) {
  if (!chain || !portion) return;
  const [joint, tip, ids, maximum] = chain;
  if (!ids.length) return;
  const centre = world(joint);
  const arm = world(tip).sub(centre);
  const dir = arm.clone().setY(0).normalize();
  const start = arm.length() * 0.38;
  if (!dir.lengthSq()) return;
  part.skeleton.update();
  const v = new T.Vector3();
  let angle = Number.POSITIVE_INFINITY;
  for (const j of ids) {
    part.getVertexPosition(j, v).applyMatrix4(part.matrixWorld).sub(centre);
    const reach = v.dot(dir);
    if (reach < start) continue;
    const radius = Math.hypot(reach, v.y);
    const tilt = Math.atan2(v.y, reach) - asin((floor - centre.y) / radius);
    angle = Math.min(angle, tilt);
  }
  if (Number.isFinite(angle) && (angle > 0.002 || (lift && angle < -0.002))) {
    twist(
      joint,
      new T.Quaternion().setFromAxisAngle(dir.cross(DOWN), T.MathUtils.clamp(angle, -maximum, maximum) * portion),
    );
  }
}

function bones(part, count, s) {
  const short = s.toLowerCase();
  const long = s === 'L' ? 'Left' : 'Right';
  const get = (...names) => part.skeleton.bones.find((b) => names.includes(b.name));
  const thigh = get(`${s}_Thigh`, `Thigh${s}`, long + 'UpLeg', 'thigh_' + short);
  const ankle = get(`${s}_Foot`, `Foot${s}`, 'foot_' + short);
  const shoulder = get(`UpperArm${s}`, long + 'Arm', 'Arm' + s);
  const elbow = get(`Forearm${s}`, long + 'ForeArm', 'Fore' + s);
  const hand = get(`Wrist${s}`, 'Hand' + s);
  const link = (base, end, extent, max) => base && end && [base, end, indices(part, count, extent), max];
  const leg = link(thigh, ankle, ankle?.parent, 0.72);
  const shin = link(ankle?.parent, ankle, ankle, 0.54);
  const arm = link(shoulder, elbow, elbow, 0.78);
  const fore = link(elbow, hand, hand, 1.24);
  return { leg, shin, arm, fore, lag: s === 'R' ? 0.042 : 0 };
}

export function resting(part, count, free = false, lift = false, heel = lift) {
  const limbs = ['L', 'R'].map((s) => bones(part, count, s));
  return (t, floor) => {
    for (const { leg, shin, arm, fore, lag } of limbs) {
      easeDown(part, leg, floor, blend(t, 0.61 + lag, 0.85 + lag), lift);
      if (heel) easeDown(part, shin, floor, blend(t, 0.66 + lag, 0.91 + lag));
      if (!free) continue;
      easeDown(part, arm, floor, blend(t, 0.47 + lag, 0.74 + lag), lift);
      easeDown(part, fore, floor, blend(t, 0.56 + lag, 0.86 + lag), lift);
    }
  };
}

// Keep the gauntlet around the grip for anyone who is still carrying their weapon.
export function restPose(key, part, count) {
  const free = ['priest', 'spitter', 'breaker', 'fatty', 'witch', 'mortar', 'sniper'].includes(key);
  if (
    !free &&
    ![
      'guardsman',
      'firebearer',
      'bloat',
      'frost-knight',
      'blademaster',
      'ghoul',
      'walker-a',
      'walker-b',
      'runner',
      'elite',
    ].includes(key)
  )
    return null;
  const settle = resting(part, count, free, key === 'sniper', !free || key === 'sniper');
  const v = new T.Vector3();
  return (t) => {
    if (t <= 0.47) return;
    let floor = Number.POSITIVE_INFINITY;
    part.skeleton.update();
    for (let j = 0; j < count; j += 2) {
      part.getVertexPosition(j, v).applyMatrix4(part.matrixWorld);
      floor = Math.min(floor, v.y);
    }
    if (key === 'sniper') floor += 0.147 * blend(t, 0.53, 0.82);
    settle(t, floor);
  };
}

// The warden falls face first. Let his arms slide apart and carry the trailing folds over the knees.
export function warden(body, i) {
  const at = (name) => body.scene.getObjectByName(name);
  const sink = blend(i, 10, 14);
  const hip = at('Hips');
  const back = world(hip);
  const turn = (joint, axis, r) => twist(at(joint), new T.Quaternion().setFromAxisAngle(axis, r));
  const X = new T.Vector3(1, 0, 0);
  const Z = new T.Vector3(0, 0, 1);
  const saved = body.parts[0].skeleton.bones.map((b) => [b, b.quaternion.clone()]);
  const original = hip.position.clone();
  hip.position.copy(hip.parent.worldToLocal(back.addScaledVector(DOWN, 0.236 * sink)));
  turn('Hips', Z, -0.088 * sink);
  turn('ArmL', X, -0.62 * sink);
  turn('ForeR', Z, 1.17 * sink);
  turn('HandR', Z, -0.25 * sink);
  turn('ForeL', Z, 0.42 * sink);
  turn('ThighL', Z, 0.154 * sink);
  turn('ThighR', Z, 0.155 * sink);
  const fall = blend(i, 13.5, 16.5);
  for (const strip of ['L', 'M', 'R']) {
    turn('Cape' + strip + '2', Z, 0.6 * fall * (1 - blend(i, 16, 18.5)));
    turn('Cape' + strip + '3', Z, -0.17 * blend(i, 16, 19));
  }
  return () => {
    hip.position.copy(original);
    for (const [b, q] of saved) b.quaternion.copy(q);
    body.scene.updateMatrixWorld(true);
  };
}

// The two outer sleeves have their own weighted cuffs beyond the wrists.
export function sleeves(part) {
  const { bones } = part.skeleton;
  const arms = bones.filter((b) => /^[LR]0Wrist$/.test(b.name));
  if (!arms.length) return null;
  const ends = arms.map((w) => [w.parent, w, indices(part, part.geometry.attributes.position.count, w), 1.05]);
  return (t, floor) => {
    for (const end of ends) easeDown(part, end, floor, blend(t, 0.62, 0.86));
  };
}

// Large back plates and trains change the effective floor under a boot.
// Measure the floor with the final lean applied. Undo it before baking since the cloth pass
// carries the body, gear and sockets together. Only the joint rotations are sampled here.
const draped = new Set([
  'horde-C01',
  'horde-C02',
  'horde-H01',
  'visitor-U06',
  'visitor-HB',
  'visitor-T1',
  'visitor-arc-S07',
  'visitor-arc-E01S',
  'visitor-arc-E02R',
  'visitor-arc-E03R',
  'visitor-arc-E04R',
  'visitor-arc-U01',
  'visitor-arc-U03',
  'visitor-arc-U04',
]);

export function atRest(id, m, cb) {
  if (!draped.has(id)) return cb;
  const body = m.parts[0];
  const n = body.geometry.attributes.position.count;
  const { bones } = body.skeleton;
  const settle = resting(body, n, id === 'horde-C02', false, true);
  const p = new T.Vector3();
  const points = new Float32Array(n);
  const root = m.scene;
  return (i) => {
    if (i < 51 || i >= 60) return cb(i);
    const saved = bones.map((b) => b.quaternion.clone());
    const rot = root.quaternion.clone();
    root.quaternion.premultiply(incline(id, blend(i, 51, 58)));
    root.updateMatrixWorld(true);
    body.skeleton.update();
    for (let j = 0; j < n; j++) points[j] = body.getVertexPosition(j, p).applyMatrix4(body.matrixWorld).y;
    points.sort();
    settle((i - 40) / 19, points[Math.floor(n * 0.0016)]);
    root.quaternion.copy(rot);
    root.updateMatrixWorld(true);
    cb(i);
    bones.forEach((b, k) => {
      b.quaternion.copy(saved[k]);
    });
    root.updateMatrixWorld(true);
  };
}
