// A carried scepter has a separate grip bone. Seat the wrist behind the wood without
// changing the direction of the staff or the duration of the casting gesture.
import * as T from 'three';
import { priest } from './gloves.mjs';
import { knit } from './knit.mjs';
import { drops } from './landing.mjs';
import { world } from './legs.mjs';

const v = (...p) => new T.Vector3(...p);
const centre = v(-0.240157, 0.902, 0.03478);
const palm = v(-0.012, 0.005, -0.081);
const space = new T.Matrix4().makeBasis(v(0, 1, 0), v(-1, 0, 0), v(0, 0, 1)).setPosition(centre);

export function staffHand(part) {
  const which = part.skeleton.bones.findIndex((b) => b.name === 'GripR');
  const [base, skin, nail] = priest;
  const fit = {
    which,
    world: space.clone().scale(v(0.001, 0.001, 0.001)),
    wrist: palm.clone().multiplyScalar(1000),
    release: true,
    step: 21.4,
    radius: 25.3,
    offset: 0,
    tilt: 0.135,
    palm: base,
    skin,
    nail,
  };
  return knit(part, 'WristR', fit);
}

// A narrow waist in the leather winding, easing into the original ferrules.
export function winding(g) {
  const { position, normal } = g.attributes;
  const p = v();
  const n = v();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).sub(centre);
    const f = 1 - T.MathUtils.smoothstep(Math.abs(p.y), 0.057, 0.112);
    if (!f) continue;
    const s = 1 - 0.292 * f;
    p.x *= s;
    p.z *= s;
    p.add(centre);
    position.setXYZ(i, p.x, p.y, p.z);
    n.fromBufferAttribute(normal, i);
    n.y *= s;
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

export function staffPose(m, cb) {
  if (!m.openStaff) return cb;
  const { r, hinge } = m.hold;
  const part = m.parts[0];
  const rest = part.skeleton.boneInverses[part.skeleton.bones.indexOf(hinge)];
  const wrist = palm.clone().applyMatrix4(space).applyMatrix4(part.bindMatrix).applyMatrix4(rest);
  const drop = drops.priest.release;
  return (i) => {
    const pos = hinge.position.clone();
    const hand = world(r);
    const move = hand.sub(hinge.localToWorld(wrist.clone()));
    hinge.position.copy(hinge.parent.worldToLocal(world(hinge).add(move)));
    hinge.updateMatrixWorld(true);
    const sleeve = hinge.matrixWorld.clone().multiply(rest).multiply(part.bindMatrix).multiply(space).invert();
    const arm = world(r).sub(world(r.parent)).transformDirection(sleeve);
    m.openStaff(i <= 59 ? T.MathUtils.smoothstep(i, drop - 3, drop) : 0, arm);
    cb(i);
    hinge.position.copy(pos);
    hinge.updateMatrixWorld(true);
  };
}
