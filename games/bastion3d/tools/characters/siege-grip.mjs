// Solve in chest bind space at bake time. Contact points are measured on the packed Tripo meshes.
import { Euler, Quaternion, Vector3 } from 'three/webgpu';
import { digits, ease } from './anatomy.mjs';

const v = (...xyz) => new Vector3(...xyz);
const rotation = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
const angles = (q) => new Euler().setFromQuaternion(q, 'YXZ').toArray();
const arc = (a, b) => new Quaternion().setFromUnitVectors(a.normalize(), b.normalize());
const relative = (a, b) => a.clone().invert().multiply(b);
const pulse = (u, a, b, c) => ease(a, b, u) * ease(c, b, u);

function mount(gun, clip, u) {
  const t = clip === 'Attack' ? u : 0;
  const step = clip === 'Walk' ? Math.sin(2 * Math.PI * u) : 0;
  if (gun) {
    const brace = pulse(t, 0.02, 0.45, 0.97);
    const kick = pulse(t, 0.55, 0.59, 0.75);
    return {
      pivot: v(-0.24, 0.917, 0.2),
      half: 0.196,
      center: v(0.017 * step, 1.065 + 0.095 * brace - 0.041 * kick, 0.47 + 0.04 * brace - 0.048 * kick),
      q: rotation(0.26 + 0.18 * brace - 0.16 * kick, 0.12 - 0.11 * brace, 0.03 * step),
    };
  }
  const lift = pulse(t, 0.03, 0.4, 0.67);
  const cast = pulse(t, 0.39, 0.59, 0.99);
  return {
    pivot: v(-0.367, 0.8, 0.045),
    half: 0,
    center: v(
      -0.39 - 0.05 * lift,
      1.035 + 0.417 * lift + 0.066 * cast + 0.03 * step,
      0.36 + 0.089 * lift + 0.14 * cast,
    ),
    q: rotation(0.04 - 0.22 * lift + 0.39 * cast + 0.05 * step, -0.22, 0.14 + 0.09 * lift),
  };
}

function reach(frame, at, side, wrist, hand) {
  const shoulder = at('UpperArm');
  const elbow = at('Forearm');
  const end = at('Wrist');
  const a = elbow.clone().sub(shoulder);
  const b = end.sub(elbow);
  const dir = wrist.clone().sub(shoulder);
  const d = dir.length();
  dir.normalize();
  const along = (a.lengthSq() - b.lengthSq() + d * d) / (2 * d);
  const height = Math.sqrt(a.lengthSq() - along * along);
  if (!Number.isFinite(height)) throw Error(`Unreachable grip on ${side}`);
  const pole = v(side === 'R' ? -0.63 : 0.63, -1, -0.6);
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const bend = shoulder.clone().addScaledVector(dir, along).addScaledVector(pole, height);
  const upper = arc(a, bend.clone().sub(shoulder));
  const lower = arc(b, wrist.sub(bend));
  frame[`Clavicle${side}`] = [0, 0, 0];
  frame[`UpperArm${side}`] = angles(upper);
  frame[`Forearm${side}`] = angles(relative(upper, lower));
  frame[`Wrist${side}`] = angles(relative(lower, hand));
  frame[`Palm${side}`] = [0, 0, 0];
}

function hold(frame, rest, side, { center, pivot, q, half }) {
  const sign = side === 'R' ? -1 : 1;
  const at = (name) => v(...rest.get(name + side));
  const hand = q.clone().multiply(rotation(-Math.PI / 2, 0, 0));
  const contact = center.clone().add(v(sign * half, 0, 0).applyQuaternion(q));
  const palm = contact.sub(v(-sign * (half ? 0.029 : 0.018), -0.015, 0).applyQuaternion(hand));
  const wrist = palm.clone().add(at('Wrist').sub(at('Palm')).applyQuaternion(hand));
  reach(frame, at, side, wrist, hand);
  for (const digit of digits) {
    const thumb = digit === 'Thumb';
    frame[digit + side] = [thumb ? 0.38 : 0, 0, -sign * (thumb ? 1.32 : 0.83)];
    frame[`${digit}Tip${side}`] = [0, 0, -sign * (thumb ? 0.49 : 1.13)];
  }
  if (side !== 'R') return;
  const origin = at('Grip').sub(pivot).applyQuaternion(q).add(center);
  const local = origin.sub(palm).applyQuaternion(hand.clone().invert());
  frame.GripR = [...angles(relative(hand, q)), local.sub(at('Grip').sub(at('Palm'))).toArray()];
}

export function siegeGrip(id, rest, frame, clip, u) {
  const gun = id === 'mortar';
  const pose = mount(gun, clip, u);
  hold(frame, rest, 'R', pose);
  if (gun) hold(frame, rest, 'L', pose);
}
