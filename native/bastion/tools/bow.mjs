// Draw the ranger's actual weapon. The ordinary shot and Sunshot share one baked bow, hand path and release.
import * as T from 'three';
import { sample } from '../../../experiments/godot-siege/baker.mjs';
import { clear } from './clearance.mjs';

const v = (...a) => new T.Vector3(...a);
const { smoothstep, clamp } = T.MathUtils;
export const bow = { release: 12, nock: 7146 };
// Land at the nearest sample to the ordinary release (1.06 s). Keep a full frame for the snap back.
export function aim(m) {
  const clip = m.animations.find((a) => a.name === 'Attack');
  const step = clip.duration / 19;
  for (const track of clip.tracks) {
    track.times = track.times.map((t) => {
      const i = t / step;
      return t - step * smoothstep(i, 6, bow.release + 1) * (1 - smoothstep(i, bow.release + 2, bow.release + 3));
    });
  }
}

function hands(m) {
  const hand = (side, offset) => m.scene.getObjectByName('hand_' + side).localToWorld(offset);
  return [hand('r', v(0, 0.07, 0)), hand('l', v(0.01, 0.08, 0.015))];
}

export function drawPath(m, snap) {
  aim(m);
  const path = [];
  const paint = clear('ranger', m, () => path.push(hands(m).map((p) => snap(p))));
  sample(m, ['Attack'], 20, (i) => paint(20 + i));
  return path;
}

// Both limbs bend by the same angle. The nock travels up the string as the archer finds her anchor.
function limbs(centre, lo, hi, finger, up, side) {
  const span = lo.distanceTo(hi);
  const half = (sign, tip) => {
    const hinge = centre.clone().addScaledVector(up, sign * 0.11 * span);
    const arm = tip.clone().sub(hinge);
    const end = (angle) =>
      arm
        .clone()
        .applyAxisAngle(side, sign * angle)
        .add(hinge);
    return {
      length: (angle) => end(angle).distanceTo(finger),
      pose: (angle) => ({
        hinge,
        spin: new T.Quaternion().setFromAxisAngle(side, sign * angle),
        shift: end(angle).sub(tip),
      }),
    };
  };
  const bottom = half(-1, lo);
  const top = half(1, hi);
  let low = 0;
  let high = 0.88;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (bottom.length(mid) + top.length(mid) > span) low = mid;
    else high = mid;
  }
  return [bottom.pose(low), top.pose(low)];
}

function bend(points, normals, part, m, pull) {
  const world = part.matrixWorld;
  const inverse = world.clone().invert();
  const at = (i) => v().fromBufferAttribute(points, i).applyMatrix4(world);
  const lo = at(7133);
  const mid = at(bow.nock);
  const hi = at(7150);
  const up = hi.clone().sub(lo).normalize();
  const [target, handle] = hands(m);
  const finger = mid.clone().lerp(target, pull);
  const front = handle.clone().sub(mid).projectOnPlane(up);
  const centre = mid.clone().add(front);
  const side = front.cross(up).normalize();
  const bends = limbs(centre, lo, hi, finger, up, side);
  const length = [mid.distanceTo(lo), mid.distanceTo(hi)];
  const draw = finger.sub(mid);
  for (let i = 0; i < points.count; i++) {
    const p = at(i);
    const y = p.clone().sub(mid).dot(up);
    const j = Number(y >= 0);
    const t = clamp(Math.abs(y) / length[j], 0, 1);
    if (i >= 7131 && i < 7213) p.addScaledVector(draw, 1 - t).addScaledVector(bends[j].shift, t);
    else {
      const { hinge, spin } = bends[j];
      const turn = new T.Quaternion().slerp(spin, smoothstep(t, 0.11, 0.39));
      p.sub(hinge).applyQuaternion(turn).add(hinge);
      const n = v()
        .fromBufferAttribute(normals, i)
        .transformDirection(world)
        .applyQuaternion(turn)
        .transformDirection(inverse);
      normals.setXYZ(i, n.x, n.y, n.z);
    }
    p.applyMatrix4(inverse);
    points.setXYZ(i, p.x, p.y, p.z);
  }
}

// Use float attributes before emit sees the GLB. A drawn string can leave the quantised rest box.
export function flexBow(m, part) {
  const g = part.geometry;
  const { position, normal } = g.attributes;
  if (position.count !== 7236) throw Error('Check nocks on the ranger bow');
  const points = new T.Float32BufferAttribute(new Float32Array(3 * position.count), 3);
  const normals = new T.Float32BufferAttribute(new Float32Array(3 * normal.count), 3);
  g.setAttribute('position', points);
  g.setAttribute('normal', normals);
  let drawn = false;
  function relax() {
    for (let i = 0; i < position.count; i++) {
      points.setXYZ(i, position.getX(i), position.getY(i), position.getZ(i));
      normals.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i));
    }
    drawn = false;
  }
  relax();
  return (bake) => (frame) => {
    if (drawn) relax();
    if (frame >= 27 && frame <= 20 + bow.release) {
      bend(points, normals, part, m, smoothstep(frame, 26, 28));
      drawn = true;
    }
    bake(frame);
  };
}
