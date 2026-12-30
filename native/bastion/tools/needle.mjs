// Fit the embalmer's middle right hand around the needle eye. The weapon stays on the authored
// Grip track. The knuckles roll with it and the other five wrists retain their separate gestures.
import * as T from 'three';
import { patch } from './gloves.mjs';
import { knit } from './knit.mjs';
import { drops } from './landing.mjs';
import { world } from './legs.mjs';
import { place, turned } from './limbs.mjs';

const v = (...p) => new T.Vector3(...p);
const axis = v(0, 0.6855357496, -0.728038966).normalize();
const side = v(1, 0, 0);
const ahead = axis.clone().cross(side);
const frame = new T.Matrix4().makeBasis(axis, side, ahead);
const centre = v(-0.015, 0.0005, 0.005);
const wrist = v(-0.012, 0.003, -0.034);
const balance = centre.clone().add(wrist).negate().applyMatrix4(frame);
const socket = frame.clone().setPosition(centre.clone().applyMatrix4(frame));

// Taper the throat of the eye to a finger-width grip. Leave the bezel and blade untouched.
export function eye(part, mount) {
  const size = mount.scale;
  const to = socket
    .clone()
    .invert()
    .multiply(new T.Matrix4().makeTranslation(...mount.offset))
    .scale(v(size, size, size))
    .multiply(part.matrixWorld);
  const from = to.clone().invert();
  const { position, normal } = part.geometry.attributes;
  const p = v();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(to);
    const fade = 1 - T.MathUtils.smoothstep(Math.abs(p.x), 0.024, 0.064);
    const r = Math.hypot(p.y, p.z);
    if (!fade || r < 1e-8) continue;
    const ratio = T.MathUtils.lerp(1, (0.01028 * Math.tanh(r / 0.0116)) / r, fade);
    p.y *= ratio;
    p.z *= ratio;
    p.applyMatrix4(from);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  const old = normal;
  part.geometry.deleteAttribute('normal');
  part.geometry.computeVertexNormals();
  const fresh = part.geometry.attributes.normal;
  for (let i = 0; i < fresh.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(to);
    if (Math.abs(p.x) < 0.064 && v().fromBufferAttribute(fresh, i).lengthSq() > 0.9)
      old.setXYZ(i, fresh.getX(i), fresh.getY(i), fresh.getZ(i));
  }
  part.geometry.setAttribute('normal', old);
}

export function thread(part) {
  const key = 'horde-U05';
  const { skeleton: s } = part;
  const index = (name) => s.bones.findIndex((b) => b.name === name);
  const which = index('Grip');
  const transform = s.boneInverses[which].clone().multiply(part.bindMatrix).invert();
  const fit = {
    which,
    world: transform.multiply(socket).scale(v(0.001, 0.001, 0.001)),
    wrist: wrist.clone().multiplyScalar(1000),
    claws: true,
    step: 10.27,
    radius: 12.83,
    offset: 0,
    tilt: 0.09,
    palm: patch(key, 0),
    skin: patch(key, 1),
    nail: patch(key, 2),
  };
  return knit(part, 'R1Wrist', fit);
}

export function embroider(model, cb) {
  if (model.owner !== 'horde-U05') return cb;
  const grip = model.scene.getObjectByName('Grip');
  const palm = grip.parent;
  const release = drops[model.owner].release;
  return (i) => {
    const pos = grip.position.clone();
    const rot = grip.quaternion.clone();
    const forward = world(palm).sub(world(palm.parent)).normalize();
    const q = turned(grip);
    const local = forward.applyQuaternion(q.clone().invert());
    const roll = T.MathUtils.clamp(Math.atan2(-local.dot(side), local.dot(ahead) + 0.265), -1.13, 1.13);
    const open = i <= 59 ? T.MathUtils.smoothstep(i, release - 3, release) : 0;
    const lay = i <= 59 ? T.MathUtils.smoothstep(i, release - 6, release) : 0;
    model.openPalm(open);
    q.multiply(new T.Quaternion().setFromAxisAngle(axis, roll - 0.842 * lay));
    place(grip, q, world(palm).add(balance.clone().applyQuaternion(q)));
    cb(i);
    grip.position.copy(pos);
    grip.quaternion.copy(rot);
    grip.updateMatrixWorld(true);
  };
}
