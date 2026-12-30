// The champion has a single bone for the entire claw. Keep the original talons and
// their painted UVs. Curl the four tips around the red pole, opposite the thumb.
import * as T from 'three';
import { drops } from './landing.mjs';

const ease = T.MathUtils.smoothstep;
const v = () => new T.Vector3();

function talons(p) {
  const y = -p.y;
  if (y < 0.066) return p;
  const centre = -0.02715;
  const x = p.x;
  const thumb = x > 0.067 && p.z < -0.03;
  if (thumb) {
    const f = ease(y, 0.072, 0.146);
    p.z -= (0.066 + p.z) * f * 0.38 + 0.008 * f;
    return p;
  }
  const factor = ease(y, 0.075, 0.182);
  const dome = ease(x, -0.04, 0.08);
  const curl = ease(y, 0.15, 0.296);
  const back = 0.029 + 0.02 * dome - 0.024 * curl - 0.048 * curl * curl;
  const depth = p.z - back;
  const r = 0.051 + 0.029 * Math.tanh(depth / 0.035);
  const angle = (y - 0.142) / (0.051 + dome * 0.012);
  const target = v().set(x, -0.15076 - r * Math.sin(angle), centre + r * Math.cos(angle));
  return p.lerp(target, factor);
}

// Keep the surface normals perpendicular to the transformed texture axes.
function shape(part, bone, move, fix) {
  const { skeleton: s, geometry: g } = part;
  const { position, normal, skinWeight, skinIndex } = g.attributes;
  const to = s.boneInverses[bone].clone().multiply(part.bindMatrix);
  const home = to.clone().invert();
  const before = new T.Matrix3().getNormalMatrix(to);
  const after = new T.Matrix3().getNormalMatrix(home);
  const basis = new T.Matrix4();
  const p = v();
  const n = v();
  for (let i = 0; i < position.count; i++) {
    let share = 0;
    for (let j = 0; j < 4; j++) if (skinIndex.getComponent(i, j) === bone) share += skinWeight.getComponent(i, j);
    if (share <= 0.05) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(to);
    const w = fix?.(i, p, share) ?? ease(share, 0.05, 0.65);
    const warp = (q) => q.lerp(move(q.clone()), w);
    const target = warp(p.clone());
    if (target.distanceToSquared(p) < 1e-14) continue;
    const axes = [0, 1, 2].map((axis) =>
      warp(p.clone().setComponent(axis, p.getComponent(axis) + 0.00005))
        .sub(target)
        .multiplyScalar(20000),
    );
    basis.makeBasis(...axes);
    if (basis.determinant() > 0.0001) {
      n.fromBufferAttribute(normal, i).applyNormalMatrix(before);
      n.applyNormalMatrix(new T.Matrix3().getNormalMatrix(basis)).applyNormalMatrix(after);
      normal.setXYZ(i, n.x, n.y, n.z);
    }
    target.applyMatrix4(home);
    position.setXYZ(i, target.x, target.y, target.z);
  }
}

// Fold the long spike back towards the elbow. At the height of the swing the
// point otherwise catches the counterweight between two neighbouring poses.
export function bracer(part) {
  const s = part.skeleton;
  const hand = s.bones.findIndex((b) => b.name === 'HandR');
  const fore = s.bones.indexOf(s.bones[hand].parent);
  const wrist = v().setFromMatrixPosition(s.boneInverses[hand].clone().invert()).applyMatrix4(s.boneInverses[fore]);
  const axis = wrist.clone().normalize();
  shape(part, fore, (p) => {
    const side = p.clone().sub(wrist).projectOnPlane(axis);
    const t = ease(side.length(), 0.123, 0.245);
    return p.addScaledVector(side, -0.186 * t).addScaledVector(axis, -0.054 * t);
  });
  return closeClaw(part, hand);
}

function closeClaw(part, hand) {
  const { position, normal, skinIndex, skinWeight } = part.geometry.attributes;
  const rows = [];
  shape(part, hand, talons, (i, p, w) => {
    if (w < 0.31 || p.y > -0.065) return;
    // The original tracks already curl the tips. Use the socket alone for the fitted grip.
    skinIndex.setXYZW(i, hand, 0, 0, 0);
    skinWeight.setXYZW(i, 1, 0, 0, 0);
    rows.push([i, v().fromBufferAttribute(position, i), v().fromBufferAttribute(normal, i)]);
    return 1;
  });
  for (const row of rows) row.push(v().fromBufferAttribute(position, row[0]), v().fromBufferAttribute(normal, row[0]));
  let previous = 0;
  const release = drops['horde-C01'].release;
  const scratch = v();
  const to = part.skeleton.boneInverses[hand].clone().multiply(part.bindMatrix);
  const origin = v().set(0, -0.15076, -0.02715);
  const home = to.clone().invert();
  // Uncurl around the shaft. A straight blend from a hooked tip to an open digit can cut through the wood.
  for (const [, a, , b] of rows) {
    for (const point of [a, b]) point.applyMatrix4(to).sub(origin);
    const thumb = a.x > 0.067 && a.z < -0.003;
    const stretch = ease(-a.y, -0.065, 0.047);
    a.z += stretch * (thumb ? -0.052 : 0.047);
    if (thumb) a.y += 0.029 * stretch;
  }
  return (i) => {
    const t = i < 60 ? ease(i, release - 3, release) : 0;
    if (t === previous) return;
    previous = t;
    for (const [j, at, n, closed, local] of rows) {
      const start = Math.atan2(closed.z, closed.y);
      const a = Math.atan2(at.z, at.y) - start;
      const angle = start + Math.atan2(Math.sin(a), Math.cos(a)) * t;
      const radius = Math.hypot(closed.y, closed.z);
      const open = Math.hypot(at.y, at.z);
      const r = T.MathUtils.lerp(radius, Math.max(open, 0.046), t);
      scratch
        .set(T.MathUtils.lerp(closed.x, at.x, t), r * Math.cos(angle), r * Math.sin(angle))
        .add(origin)
        .applyMatrix4(home);
      position.setXYZ(j, scratch.x, scratch.y, scratch.z);
      scratch.lerpVectors(local, n, t).normalize();
      normal.setXYZ(j, scratch.x, scratch.y, scratch.z);
    }
  };
}
