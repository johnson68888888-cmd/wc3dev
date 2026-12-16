// Sculpt a closed grip in bind space and keep both palms registered to the same rigid accessory.
import { Quaternion, Vector3 } from 'three/webgpu';
import { mq, pos } from './mixamo-source.mjs';

const hand = {
  '00C': {
    center: [-0.24, 0.731, 0.036],
    support: [-0.24, 0.525, 0.092],
    palm: [0.008, -0.072, 0.011],
    radius: 0.033,
    start: 0.074,
    drift: 0.009,
  },
  '01A': {
    center: [-0.24, 0.744, 0.046],
    support: [-0.24, 0.452, 0.006],
    palm: [0.021, -0.068, 0.018],
    radius: 0.039,
    start: 0.069,
    drift: 0.031,
  },
  '02C': { center: [-0.2625, 0.765, 0.034], palm: [0.022, -0.076, 0.016], radius: 0.044, start: 0.076, drift: 0.035 },
};
export function curl(p, n, spec, sign) {
  const { radius, start, drift, palm } = spec;
  const d = -p.y - start;
  if (d <= 0) return;
  const x = p.x * sign;
  // The thumb is opposed already. Keep its web attached to the palm.
  const thumb =
    Math.min(1, Math.max(0, (x - (palm[0] + 0.001)) / 0.018)) * Math.min(1, Math.max(0, (0.123 + p.y) / 0.018));
  const u = Math.min(1, d / (spec.length ?? 0.089));
  const angle = u * 2.88;
  const r = radius + (palm[0] - radius + drift * u - x) * 0.8;
  const a = palm[0] - Math.cos(angle) * r;
  const b = -start - Math.sin(angle) * r;
  p.x += (a * sign - p.x) * (1 - thumb);
  p.y += (b - p.y) * (1 - thumb);
  n.applyQuaternion(mq(0, 0, sign * (angle - 0.25 * u) * (1 - thumb)));
}
export function grips(rig) {
  const h = hand[rig.id];
  if (!h) return;
  const { byName, bones, pr, J } = rig;
  const attr = (k) => pr.getAttribute(k);
  const p = attr('POSITION');
  const normal = attr('NORMAL');
  const fingers = new Map(
    [...byName].filter(([k]) => /Hand(Index|Thumb)/.test(k)).map(([k, b]) => [k, b.getRotation().slice()]),
  );
  const bind = new Map(
    [...byName]
      .filter(([k]) => k.includes('Hand'))
      .map(([k, b]) => [k, new Quaternion(...b.getWorldRotation()).normalize()]),
  );
  const wrists = [pos(byName.get('RightHand')), pos(byName.get('LeftHand'))];
  for (let i = 0; i < p.getCount(); i++) {
    if ([6, 7].includes(attr('_PART').getScalar(i))) continue;
    const joint = bones[J[4 * i]].getName();
    if (!/Hand|Wrist/.test(joint)) continue;
    const right = joint === 'WristR' || joint.startsWith('Right');
    const origin = wrists[right ? 0 : 1];
    const v = new Vector3(...p.getElement(i, [])).sub(origin);
    const n = new Vector3(...normal.getElement(i, []));
    curl(v, n, h, right ? 1 : -1);
    p.setElement(i, v.add(origin).toArray());
    normal.setElement(i, n.toArray());
  }
  const right = new Vector3(...h.palm);
  const left = right.clone();
  left.x *= -1;
  const face = mq(rig.id === '02C' ? -Math.PI / 2 : 0).multiply(mq(0, rig.id === '00C' ? 0 : Math.PI));
  return {
    fingers,
    bind,
    right,
    left,
    face,
    offset: new Vector3(...h.center),
    support: h.support && new Vector3(...h.support),
  };
}

export function hold(rig, f, clip, i, bend, world) {
  const { fingers, bind, right, left, face, offset, support } = rig.grip;
  for (const [key, rotation] of fingers) f.pose.get(key).fromArray(rotation);
  if (!support || clip === 'Die') return;
  const node = (k) => rig.byName.get(k);
  const sway = Math.sin((i * Math.PI) / 20);
  const step = clip === 'Walk';
  const arc = clip === 'Attack' ? Math.sin((i * Math.PI) / 40) ** 6 : 0;
  const turn = mq((step ? 0.28 : 0.025) - 0.085 * arc + 0.025 * sway, 0.042 * sway, 0);
  const palm = mq(-Math.PI / 2);
  const cradle = mq(0, -0.85, -1.22).multiply(palm);
  const delta = support
    .clone()
    .sub(offset)
    .applyQuaternion(face)
    .add(right)
    .applyQuaternion(palm)
    .sub(left.clone().applyQuaternion(cradle))
    .applyQuaternion(turn);
  const r = pos(node('RightHand'));
  r.x += rig.id === '00C' ? 0.035 : 0.045;
  if (step) r.y -= 0.05;
  const a = pos(node('LeftArm'));
  const b = pos(node('LeftForeArm'));
  const reach = a.distanceTo(b) + b.distanceTo(pos(node('LeftHand'))) - 0.01;
  r.add(delta).sub(a).clampLength(0, reach).add(a).sub(delta);
  for (const [s, q, p] of [
    ['Right', turn.clone().multiply(palm), r],
    ['Left', turn.clone().multiply(cradle), r.clone().add(delta)],
  ]) {
    bend(rig, f, [`${s}Arm`, `${s}ForeArm`, `${s}Hand`], p);
    world(rig, f, `${s}Hand`, q.multiply(bind.get(`${s}Hand`)));
  }
}
