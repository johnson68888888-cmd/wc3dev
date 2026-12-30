// Sweep the locks back between the shoulders when a turn would carry them into the raised arm.
// The second link has weight of its own and bends back down, with the original lateral sway.
import * as T from 'three';
import { twist, world } from './legs.mjs';
import { fitted, place, turned } from './limbs.mjs';

const chains = {
  'visitor-QE': ['Hair'],
  'visitor-arc-F1': ['BraidR', 'BraidL'],
};
const delta = (a, b) => b.clone().sub(a);
const unit = (a, b) => delta(a, b).normalize();
const q = () => new T.Quaternion();
const down = new T.Vector3(0, -1, 0);

function guide([base, middle, end], right, side, up, back, width) {
  const braid = base.name.startsWith('Braid');
  const hand = base.name === 'BraidL1' ? 1 : -1;
  const a = world(base);
  const b = world(middle);
  const first = unit(a, b);
  const second = unit(b, world(end));
  const reach = delta(right, a).dot(back) / width;
  const space = Math.min(braid ? 0.29 : 0.26, Math.max(0, (braid ? 0.49 : 0.42) - reach));
  const centre = 0.5 - delta(right, a).dot(side) / width;
  const slope = back.clone().multiplyScalar(1.16).addScaledVector(up, -0.92);
  slope.addScaledVector(first, 0.37).addScaledVector(side, braid ? 0.16 * hand : 0.75 * centre);
  const low = T.MathUtils.smoothstep(a.y / width, 0.62, 1.42);
  const spread = up
    .clone()
    .multiplyScalar(0.84)
    .addScaledVector(side, 1.18 * hand);
  spread.y = -0.08;
  slope.lerp(braid ? spread : first, 1 - low);
  const turn = q().setFromUnitVectors(first, slope.normalize());
  const drift = back.clone().multiplyScalar(space * width * low);
  if (!braid) drift.addScaledVector(side, centre * 0.16 * width * low);
  place(base, turn.clone().multiply(turned(base)), a.clone().add(drift));
  const direction = second.applyQuaternion(turn);
  const tip = back.clone().multiplyScalar(0.16).addScaledVector(up, -0.88).addScaledVector(down, 0.64);
  tip.addScaledVector(side, braid ? 0.07 * hand : 0).addScaledVector(direction, 0.48);
  const trail = up
    .clone()
    .multiplyScalar(0.79)
    .addScaledVector(side, 1.24 * hand);
  trail.y = 0;
  tip.lerp(braid ? trail : direction, 1 - low);
  twist(middle, q().setFromUnitVectors(direction, tip.normalize()));
}
export function locks(id, m, cb) {
  if (!chains[id]) return cb;
  const find = (name) => m.scene.getObjectByName(name);
  const hair = chains[id].map((key) => [1, 2, 3].map((i) => find(key + i)));
  const [head, body, left, right] = ['Head', 'Chest', 'ArmL', 'ArmR'].map(find);
  const run = fitted(id, m, hair.flat());
  function move() {
    const shoulder = world(right);
    const side = delta(shoulder, world(left));
    const width = side.length();
    side.normalize();
    const back = unit(world(body), world(head)).cross(side).normalize();
    const up = side.clone().cross(back);
    for (const chain of hair) guide(chain, shoulder, side, up, back, width);
  }
  return (i) => run(move, cb, i);
}
