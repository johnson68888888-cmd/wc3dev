// Fold the wings around the sleeves, keeping the leading edges clear of the palms.
// Each side has a shoulder, a wrist and three articulated fingers on the membrane.
import * as T from 'three';
import { world } from './legs.mjs';
import { fitted, place, turned } from './limbs.mjs';

const q = () => new T.Quaternion();
const v = (...a) => new T.Vector3(...a);
const ease = T.MathUtils.smoothstep;

function fold(i) {
  if (i >= 61 && i < 104) return ease(i, 78, 85);
  if (i >= 203 && i < 228) return ease(i, 204, 208) * (1 - ease(i, 219, 220));
  if (i >= 260 && i < 294) return 1 - ease(i, 267, 269.7);
  return 0;
}

function curl(bones, sign, t, i) {
  const a = bones[0];
  const raw = bones.map(turned);
  const apply = (j, x, y, z) => {
    const axis = v(x * sign, y * sign, z);
    const angle = axis.length() * t;
    place(bones[j], q().setFromAxisAngle(axis.normalize(), angle).multiply(raw[j]));
  };
  const dying = i < 104;
  const scale = dying ? 1.35 : 1;
  const z = sign * t * scale;
  a.position.copy(a.parent.worldToLocal(world(a).add(v(0.18 * t, 0.08 * t, 0.61 * z))));
  a.updateMatrixWorld(true);
  apply(0, -0.3, -0.22, 0);
  apply(1, 0, dying ? -0.39 : -0.15, 0);
  apply(2, 0, -0.32, 0);
  apply(3, -0.22, -0.55, 0.22);
  apply(4, -0.2, -0.5, 0.56);
  apply(5, -0.32, -0.27, 0.27);
  apply(6, -0.34, 0.63, 0.51);
  apply(7, -0.14, dying ? 0.29 : 0.04, 0);
}

export function shroud(m, cb) {
  const wing = (side) => Array.from('ABCDEMNP', (j) => m.scene.getObjectByName('W' + side + j));
  const r = wing('R');
  const l = wing('L');

  const [hair, cranium, chest] = ['Hair', 'Head', 'Chest'].map((name) => m.scene.getObjectByName(name));
  const elbows = ['ForeR', 'ForeL'].map((name) => m.scene.getObjectByName(name));
  const restore = fitted('V13', m, [...r, ...l, hair]);
  function sweep() {
    const crown = world(cranium);
    const trunk = world(chest);
    const lean = crown.clone().sub(trunk);
    const rear = world(hair).sub(crown);
    const side = lean.clone().cross(rear).normalize().negate();
    const roots = world(hair);
    const trailing = rear.clone().normalize();
    const pull = Math.max(...elbows.map((b) => world(b).sub(roots).dot(trailing)));
    const press = Math.max(...elbows.map((b) => roots.x - world(b).x));
    const tilt = Math.max(
      ease(Math.atan2(lean.x, lean.y), 0.02, 0.76),
      0.89 * ease(pull, 0.16, 1.14),
      ease(press, 0.24, 1.26),
    );
    const raised = Math.max(...elbows.map((b) => world(b).y - trunk.y));
    const high = ease(raised, 0.62, 2.2);
    const guard = ease(press, 1.1, 2.7);
    const extra = 0.26 * high + 0.28 * guard;
    const swing = q().setFromAxisAngle(side, 0.42 * tilt + extra);
    place(hair, swing.multiply(turned(hair)), world(hair).addScaledVector(rear, 0.33 * tilt + extra * 0.22));
  }

  return (i) => {
    const t = fold(i);

    restore(
      () => {
        sweep();
        if (t) {
          curl(r, 1, t, i);
          curl(l, -1, t, i);
        }
      },
      cb,
      i,
    );
  };
}
