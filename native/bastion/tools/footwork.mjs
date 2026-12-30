// Share the shield bearer's turn between hips and spine. Keep the cut and both boots in place.
import * as T from 'three';
import { world } from './legs.mjs';
import { fitted, place, turned } from './limbs.mjs';
import { elbow } from './ram-motion.mjs';

const up = new T.Vector3(0, 1, 0);
const delta = (a, b) => b.clone().sub(a);
const aim = (from, to) => new T.Quaternion().setFromUnitVectors(from.normalize(), to.normalize());

function leg([thigh, shin, foot], yaw) {
  const [hip, knee, ankle] = [thigh, shin, foot].map(world);
  const [a, b, c] = [thigh, shin, foot].map(turned);
  const upper = hip.distanceTo(knee);
  const lower = knee.distanceTo(ankle);
  const pole = delta(hip, knee);
  return () => {
    const start = world(thigh);
    const shift = aim(delta(hip, ankle), delta(start, ankle));
    const bend = elbow(start, ankle, pole.clone().applyQuaternion(shift), upper, lower);
    const roll = new T.Quaternion().setFromAxisAngle(delta(start, bend).normalize(), yaw);
    const direction = aim(pole, delta(start, bend)).multiply(a);
    place(thigh, roll.multiply(direction));
    place(shin, aim(delta(knee, ankle), delta(bend, ankle)).multiply(b));
    place(foot, c);
    if (world(foot).distanceTo(ankle) > 0.001) throw Error('Unreachable planted foot ' + foot.name);
  };
}

export function step(key, m, cb) {
  if (key !== 'guardsman') return cb;
  const find = (name) => m.scene.getObjectByName(name);
  const pelvis = find('Pelvis');
  const spine = find('Spine');
  const legs = [
    ['LeftUpLeg', 'LeftLeg', 'FootL'],
    ['RightUpLeg', 'RightLeg', 'FootR'],
  ].map((a) => a.map(find));
  const run = fitted(key, m, [pelvis, spine, ...legs.flat()]);
  return (i) => {
    if (i < 26 || i > 38) return cb(i);
    const across = delta(world(legs[1][0]), world(legs[0][0]));
    const tilt = Math.atan2(-across.z, across.x);
    const swing = T.MathUtils.smoothstep(tilt, -0.4, 1.13);
    if (!swing) return cb(i);
    // Leave the shoulders over the cut and roll the skirt folds away from the opposite shin.
    const turn = -0.45 * swing;
    const [at, q] = [world(spine), turned(spine)];
    const settle = legs.map((chain) => leg(chain, 1.18 * swing));
    run(
      () => {
        place(pelvis, new T.Quaternion().setFromAxisAngle(up, turn).multiply(turned(pelvis)));
        place(spine, q, at);
        for (const restore of settle) restore();
      },
      cb,
      i,
    );
  };
}
