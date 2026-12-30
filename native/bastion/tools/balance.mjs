// Finish a fall around the contact patch. In these clips a single tusk, pauldron or bent knee
// used to support the entire body. The angles in radians minimize the final centre height over
// the lower surface, within a small roll of the authored pose. A released weapon falls independently.
import * as T from 'three';
import { foldNormal } from '../../../experiments/godot-siege/baker.mjs';
import { normalAt } from './tailor.mjs';

const turn = {
  blademaster: [-0.163, 0.001],
  'horde-C01': [-0.001, 0.105],
  'horde-C02': [0, 0.166],
  'horde-H01': [0.057, -0.084],
  'horde-H02': [0.165, -0.161],
  'visitor-wolf': [-0.062, 0.155],
  'visitor-bear': [0.048, -0.215],
  'visitor-iron-stag-beetle': [0.058, -0.291],
  'visitor-tusk-boar': [0.282, -0.067],
  'visitor-U03': [0.264, 0],
  'visitor-U04': [0.105, 0.261],
  'visitor-U06': [-0.041, -0.277],
  'visitor-arc-S07': [0.001, -0.098],
  'visitor-arc-E01S': [0.009, -0.152],
  'visitor-arc-E02R': [0.101, -0.052],
  'visitor-arc-E03R': [-0.084, -0.079],
  'visitor-arc-E04R': [-0.072, -0.278],
  'visitor-arc-E05R': [0.001, -0.081],
  'visitor-arc-U01': [0.092, -0.09],
};
const half = T.DataUtils.toHalfFloat;
const read = T.DataUtils.fromHalfFloat;
const vec = () => new T.Vector3();
const point = (v, vat, i) => v.set(read(vat[i]), read(vat[i + 1]), read(vat[i + 2]));

function contact({ g, vat, stride }, frame, rotation, weight, h) {
  const offset = frame * stride;
  const center = vec();
  const v = vec();
  const depth = new Float32Array(g.n);
  for (let j = 0; j < g.n; j++) {
    point(v, vat, offset + 4 * j);
    center.add(v);
    depth[j] = v.applyQuaternion(rotation).y;
  }
  center.multiplyScalar(1 / g.n).setY(0);
  depth.sort();
  const toe = depth[Math.floor(g.n * 0.002)];
  const ankle = depth[Math.floor(g.n * 0.04)];
  const y = Math.max(-toe - 0.006 * h, 0.015 * h - ankle);
  const shift = center.clone().sub(center.applyQuaternion(rotation));
  shift.y = y * weight + shift.y * (1 - weight);
  return shift;
}

function carry({ g, vat, stride }, frame, spin, shift) {
  const at = frame * stride;
  const v = vec();
  for (let i = at; i < at + 4 * g.n; i += 4) {
    point(v, vat, i).applyQuaternion(spin).add(shift);
    vat[i] = half(v.x);
    vat[i + 1] = half(v.y);
    vat[i + 2] = half(v.z);
    vat[i + 3] = foldNormal(normalAt(vat[i + 3], v).applyQuaternion(spin));
  }
  for (const socket of g.anchors?.[frame] ?? []) v.fromArray(socket).applyQuaternion(spin).add(shift).toArray(socket);
}

export function incline(name, t) {
  const [x, z] = turn[name] ?? [0, 0];
  if (!x && !z) return new T.Quaternion();
  return new T.Quaternion().setFromAxisAngle(vec().set(x, 0, z).normalize(), Math.hypot(x, z) * t);
}
export function balance(body, gear, h) {
  if (!turn[body.name]) return false;
  for (let i = 52; i <= 59; i++) {
    const t = T.MathUtils.smoothstep(i, 51, 58);
    const spin = incline(body.name, t);
    const shift = contact(body, i, spin, t, h);
    carry(body, i, spin, shift);
    for (const prop of gear) carry(prop, i, spin, shift);
  }
  return true;
}
