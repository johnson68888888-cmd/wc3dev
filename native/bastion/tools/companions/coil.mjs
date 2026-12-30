// Each vertebra follows distance on a centreline. Roll the last metre into the sweep after the body grips.
import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three';
import { crest, smooth, TAU } from './skeleton.mjs';
import { constrain, dorsal, untwist, verify } from './vertebrae.mjs';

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
    Seize: 0.95,
  })) {
    const strike = name === 'Attack' || name === 'Seize';
    const steps = strike ? 123 : 84;
    const poses = bake(name, steps, strike);
    r.clip(name, duration, (t) => poses[Math.round(t * steps)], steps);
  }
}

function tension(mode, t) {
  if (mode === 'Seize') return smooth(0.025, 0.48, t) * (1 - smooth(0.566, 0.984, t));
  if (mode === 'Attack') return smooth(0.036, 0.43, t) * (1 - smooth(0.77, 0.984, t));
  return 0;
}

// A companion restrains a single victim. The crest stays beside the victim's face and the tail stays wrapped.
function lean(v, t, neck) {
  const bend = Math.sin(neck * Math.PI);
  const thrust = crest(0.354, 0.54, 0.789, t);
  v.x = -0.154 - neck * (0.112 - thrust * 0.064) - bend * 0.083;
  v.y = 0.208 + neck * (0.306 - thrust * 0.061);
  v.z = -0.101 + neck * (0.141 - thrust * 0.064) + bend * 0.06;
}

function wind(mode, t) {
  const phase = TAU * t;
  const hold = tension(mode, t);
  const sweep = mode === 'Attack' ? crest(0.563, 0.725, 0.932, t) : 0;
  const recoil = mode === 'Hit' ? crest(0.02, 0.17, 1, t) : 0;
  return points.map((v, i) => {
    const head = smooth(13, 6, i);
    const b = v.clone();
    const slither = mode === 'Walk' ? 0.079 : 0.026;
    b.x += slither * Math.sin(phase - i * 0.312) * (1 - 0.45 * head);
    b.z += slither * 0.211 * Math.cos(phase * 2 - i * 0.474);
    b.y += slither * 0.097 * (1 + Math.sin(phase * 2 - i * 0.532));
    b.y += head * 0.019 * Math.sin(phase);
    b.z += head * (0.045 * Math.cos(phase) - 0.114 * recoil);
    const u = Math.max(0, (i - 9) / (n - 9));
    const angle = u * 8.74 - 1.27 + smooth(0.72, 1, u) * sweep * 1.8;
    const d = 0.161 + 0.03 * u + 0.25 * sweep * smooth(0.71, 1, u);
    const neck = Math.max(0, 9 - i) / 9;
    const coil = new Vector3(
      Math.sin(angle) * d + neck * (0.104 + 0.101 * Math.sin(phase - 0.21 * i)),
      0.081 + 0.127 * (1 - u) + neck * (0.267 + 0.032 * Math.sin(phase * 2 - 0.183 * i)),
      Math.cos(angle) * d - 0.149 + neck * (0.16 + 0.093 * Math.cos(phase - 0.21 * i)),
    );
    if (mode === 'Seize' && neck > 0) lean(coil, t, neck);
    return b.lerp(coil, hold);
  });
}

function bake(mode, steps, strike) {
  const frames = Array.from({ length: steps + 1 }, (_, i) => wind(mode, i / steps));
  const clearance = (t) => {
    if (mode === 'Attack') return 0.141 * smooth(0.288, 0.42, t) * (1 - smooth(0.785, 0.86, t));
    if (mode === 'Seize') return 0.141 * smooth(0.3, 0.46, t) * (1 - smooth(0.584, 0.735, t));
    return 0;
  };
  constrain(frames, strike, mode === 'Walk' || mode === 'Idle', clearance);
  const poses = frames.map((frame) => frame.map((_, i) => orient(frame, i, strike)));
  if (strike) {
    untwist(poses);
    turn(poses, mode, steps);
  }
  if (mode === 'Die' || mode === 'Arrive') roll(frames, poses, mode === 'Die');
  verify(frames, poses, strike, clearance);
  return frames.map((row, j) => {
    const pose = {};
    for (const [i, at] of row.entries()) {
      const { x, y, z } = new Euler().setFromQuaternion(poses[j][i], 'YXZ');
      pose[`Spine${i}`] = [x, y, z, ...at.clone().sub(points[i]).toArray()];
    }
    return pose;
  });
}

function orient(frame, i, strike) {
  const next = frame[Math.min(n, i + 1)]
    .clone()
    .sub(frame[Math.max(0, i - 1)])
    .normalize();
  const q = new Quaternion().setFromUnitVectors(direction(i), next);
  if (i < 8) q.slerp(new Quaternion(), smooth(8, 1, i));
  return strike ? dorsal(frame, i, points, q) : q;
}

function turn(poses, mode, steps) {
  for (const [j, row] of poses.entries()) {
    const t = j / steps;
    const w = tension(mode, t);
    const single = mode === 'Seize';
    const drop = single ? crest(0.354, 0.54, 0.789, t) : crest(0.31, 0.438, 0.629, t);
    const yaw = single ? 1.24 + 0.417 * drop : 0.511 * Math.sin(t * TAU - 1.11);
    const nod = (single ? 0.463 : 0.274) * drop;
    for (let i = 0; i < 8; i++) {
      const s = w * smooth(8, 1, i);
      row[i].premultiply(new Quaternion().setFromEuler(new Euler(nod * s, yaw * s, 0, 'YXZ')));
    }
  }
}

// Roll the hood toward the free side on the way down. Pivot each link, so the neck never contracts.
function roll(frames, poses, collapse) {
  const axis = new Vector3(0, 0, 1);
  for (const [f, row] of frames.entries()) {
    const t = f / (frames.length - 1);
    const amount = collapse ? smooth(0.07, 0.958, t) : 0.81 * (1 - smooth(0.04, 0.842, t));
    const base = row[12].clone();
    for (let i = 11; i >= 0; i--) {
      const angle = amount * 1.554 * smooth(12, 6, i);
      const step = row[i].clone().sub(base).applyAxisAngle(axis, angle);
      base.copy(row[i]);
      row[i].copy(row[i + 1]).add(step);
      poses[f][i].premultiply(new Quaternion().setFromAxisAngle(axis, angle));
    }
  }
}
