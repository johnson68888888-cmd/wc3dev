// Each vertebra follows distance on a centreline. Roll the last metre into the sweep after the body grips.
import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three';
import { crest, smooth, TAU } from './skeleton.mjs';

const path = [
  [-0.21, 0.466, 0.361],
  [-0.21, 0.449, 0.32],
  [-0.21, 0.33, 0.325],
  [-0.21, 0.225, 0.425],
  [-0.206, 0.142, 0.468],
  [-0.179, 0.068, 0.44],
  [-0.134, 0.053, 0.35],
  [-0.146, 0.059, 0.207],
  [-0.119, 0.066, 0.1],
  [0.041, 0.059, -0.024],
  [0.044, 0.047, -0.184],
  [0.117, 0.033, -0.271],
  [0.284, 0.021, -0.335],
  [0.308, 0.011, -0.387],
  [0.261, 0.004, -0.5],
];
const spine = new CatmullRomCurve3(path.map((p) => new Vector3(...p)));
const n = 38;
const points = spine.getSpacedPoints(n);
const direction = (i) =>
  points[Math.min(n, i + 1)]
    .clone()
    .sub(points[Math.max(i - 1, 0)])
    .normalize();

export function python(r) {
  const bones = points.map((_, i) => `Spine${i}`);
  for (const [i, p] of points.entries()) r.joint(bones[i], 'Base', p.toArray());
  r.bind((x, y, z) => {
    const point = new Vector3(x, y, z);
    let best = 10;
    let index = 0;
    let f = 0;
    for (let i = 0; i < n; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dir = b.clone().sub(a);
      const u = Math.max(0, Math.min(1, dir.dot(point.clone().sub(a)) / dir.lengthSq()));
      const d = point.distanceToSquared(a.clone().addScaledVector(dir, u));
      if (d < best) {
        best = d;
        index = i;
        f = u;
      }
    }
    return { [bones[index]]: 1 - f, [bones[index + 1]]: f };
  });
  for (const [name, duration] of Object.entries({
    Idle: 2.56,
    Walk: 1.46,
    Attack: 2.12,
    Hit: 0.37,
    Die: 1.32,
    Arrive: 1.32,
  })) {
    r.clip(name, duration, (t) => wind(name, t), name === 'Attack' ? 73 : 38);
  }
}
function wind(mode, t) {
  const phase = TAU * t;
  const hold = mode === 'Attack' ? smooth(0.036, 0.43, t) * (1 - smooth(0.77, 0.984, t)) : 0;
  const sweep = mode === 'Attack' ? crest(0.563, 0.725, 0.932, t) : 0;
  const fall = mode === 'Die' ? smooth(0.05, 0.93, t) : 0;
  const lift = mode === 'Arrive' ? 1 - smooth(0.05, 0.87, t) : 0;
  const recoil = mode === 'Hit' ? crest(0.02, 0.17, 1, t) : 0;
  const pose = {};
  const target = points.map((v, i) => {
    const head = smooth(13, 6, i);
    const b = v.clone();
    b.x += 0.033 * Math.sin(phase - i * 0.32);
    b.y += head * (0.019 * Math.sin(phase) - 0.218 * lift - 0.28 * fall);
    b.z += head * (0.045 * Math.cos(phase) - 0.114 * recoil);
    const u = Math.max(0, (i - 9) / (n - 9));
    const angle = u * 8.74 - 1.27 + smooth(0.72, 1, u) * sweep * 1.8;
    const d = 0.161 + 0.03 * u + 0.25 * sweep * smooth(0.71, 1, u);
    const neck = Math.max(0, 9 - i) / 9;
    const coil = new Vector3(
      Math.sin(angle) * d + neck * 0.104,
      0.081 + 0.127 * (1 - u) + neck * 0.267,
      Math.cos(angle) * d - 0.149 + neck * 0.16,
    );
    return b.lerp(coil, hold);
  });
  for (const [i, at] of target.entries()) {
    const next = target[Math.min(n, i + 1)]
      .clone()
      .sub(target[Math.max(0, i - 1)])
      .normalize();
    const q = new Quaternion().setFromUnitVectors(direction(i), next);
    if (i < 8) q.slerp(new Quaternion(), smooth(8, 1, i));
    const { x, y, z } = new Euler().setFromQuaternion(q, 'YXZ');
    pose[`Spine${i}`] = [x, y, z, ...at.clone().sub(points[i]).toArray()];
  }
  return pose;
}
