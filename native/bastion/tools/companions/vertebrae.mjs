// Relax neighbouring links and poses together, with hard targets at the skull and tip.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { smooth } from './skeleton.mjs';

// A second constraint over two links prevents a fold even when the endpoints meet in a tight curve.
function span(a, b, line, i, n, stride = 1) {
  line.subVectors(b, a);
  const length = Math.max(1e-6, line.length());
  const rest = stride === 1 ? Math.max(0.042, Math.min(0.048, length)) : Math.max(0.073, length);
  const gain = (1 - rest / length) * (i === 2 || i === n - stride ? 1 : 0.5);
  if (i !== 2) a.addScaledVector(line, gain);
  if (i !== n - stride) b.addScaledVector(line, -gain);
}

function solve(curve, prev, next, radius) {
  const n = curve.length - 1;
  const move = new Vector3();
  for (let i = 3; i < n; i++) {
    const p = curve[i];
    move.lerpVectors(curve[i - 1], curve[i + 1], 0.5);
    p.lerp(move, 0.012);
    move.lerpVectors(prev[i], next[i], 0.5);
    p.lerp(move, 0.285);
  }
  for (let i = 2; i < n - 1; i++) span(curve[i], curve[i + 2], move, i, n, 2);
  for (let i = 2; i < n; i++) {
    span(curve[i], curve[i + 1], move, i, n);
    if (i < 9 || !radius) continue;
    const p = curve[i];
    const distance = Math.hypot(p.x, p.z + 0.149);
    if (distance >= radius || distance < 0.000001) continue;
    const k = radius / distance - 1;
    p.x += p.x * k;
    p.z += (p.z + 0.149) * k;
  }
}

export function constrain(frames, strike, loop, clearance) {
  const last = frames.length - 1;
  // Keep the authored strike endpoints, cycle locomotion through frame zero and clamp the other clips.
  const first = strike ? 1 : 0;
  const end = strike || loop ? last - 1 : last;
  const passes = strike ? 182 : 34;
  const poses = frames.map((curve, i) => ({
    curve,
    prev: frames[i - 1] ?? frames[loop ? end : 0],
    next: frames[loop && i === end ? 0 : i + 1] ?? frames[last],
    radius: clearance(i / last),
  }));
  for (let pass = 0; pass < passes; pass++) {
    for (let j = first; j <= end; j++) {
      const { curve, prev, next, radius } = poses[pass % 2 ? end + first - j : j];
      solve(curve, prev, next, radius);
    }
  }
  if (loop) frames[last] = frames[0];
}

function frame(points, i) {
  const z = points[Math.min(points.length - 1, i + 2)]
    .clone()
    .sub(points[Math.max(0, i - 2)])
    .normalize();
  const x = new Vector3(z.z, 0, -z.x).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z));
}

export function dorsal(points, i, rest, raw) {
  if (i < 7) return raw;
  const target = frame(points, i).multiply(frame(rest, i).invert());
  return raw.slerp(target, smooth(7, 13, i));
}

// Smooth the roll in quaternion space. Keep the exact centreline, including both contact samples.
export function untwist(poses) {
  const last = poses.length - 1;
  for (let pass = 0; pass < 24; pass++) {
    for (let j = 1; j < last; j++) {
      const i = pass % 2 ? last - j : j;
      for (let b = 8; b < poses[i].length; b++) {
        poses[i][b].slerp(poses[i - 1][b], 0.217).slerp(poses[i + 1][b], 0.178);
      }
    }
  }
}

function step(frames, i, j) {
  if (i < 2) return 0;
  const midpoint = frames[i][j].clone().lerp(frames[i - 2][j], 0.5);
  return midpoint.distanceTo(frames[i - 1][j]);
}

// Sample the whole solve before exporting. One isolated flip would sweep the belly through the spine.
export function verify(frames, poses, strike, clearance) {
  const limit = strike ? 0.4 : 0.16;
  for (let i = 1; i < frames.length; i++) {
    const held = clearance(i / (frames.length - 1)) >= 0.141;
    for (const [j, p] of frames[i].entries()) {
      if (poses[i - 1][j].angleTo(poses[i][j]) > limit) throw Error(`Spine roll at ${i}, joint ${j}`);
      if (step(frames, i, j) > 0.007) throw Error(`Spine step at ${i}, joint ${j}`);
      if (held && j >= 9 && Math.hypot(p.x, p.z + 0.149) < 0.14) throw Error(`Captive clipped at ${i}, joint ${j}`);
    }
  }
}
