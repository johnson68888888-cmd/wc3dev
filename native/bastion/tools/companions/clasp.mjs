// Fit the guard’s fist and mounted lancer’s glove around their independent weapon sockets.

import * as T from 'three';
import { sew } from '../fingers.mjs';
import { hand } from '../palm.mjs';
import { smooth } from './skeleton.mjs';
import { trim } from './surface.mjs';

const v = (...p) => new T.Vector3(...p);
function curl(p) {
  const x = p.x - 0.221;
  const y = p.y - 0.47;
  const angle = Math.atan2(y, x);
  const t = smooth(0.002, -0.054, y) * smooth(-0.011, 0.003, x);
  const theta = angle - t * 1.207;
  const core = 0.03 + 0.022 * t;
  const radius = 0.0164 + smooth(-0.0115, 0.0125, Math.hypot(x, y) - core) * 0.0157;
  return v(0.23 + radius * Math.cos(theta), 0.486 + radius * Math.sin(theta), 0.057 + (p.z - 0.032) * 0.99);
}

export function fist(part, net) {
  const { position, normal, skinWeight, skinIndex } = part.geometry.attributes;
  const id = net.ids.Grip1;
  const area = [];
  for (const [i, p] of net.all.entries()) {
    if (p.w[id] < 0.009 || p.x < 0.165 || p.y >= 0.546) continue;
    const f = smooth(0.544, 0.502, p.y);
    const k = smooth(0.54, 0.499, p.y);
    const point = v(p.x, p.y, p.z).lerp(curl(p), f);
    position.setXYZ(i, point.x, point.y, point.z);
    skinIndex.setXYZW(i, k > 0.5 ? id : net.ids.Elbow1, k > 0.5 ? net.ids.Elbow1 : id, 0, 0);
    skinWeight.setXYZW(i, Math.max(k, 1 - k), Math.min(k, 1 - k), 0, 0);
    area.push(i);
  }
  const src = new T.BufferAttribute(new Float32Array(normal.count * 3), 3);
  for (let i = 0; i < normal.count; i++) src.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i));
  part.geometry.computeVertexNormals();
  for (const i of area) src.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i));
  part.geometry.setAttribute('normal', src);
}

// Bake the course of the hilt once. The runtime reads the same forward axis for the loose blade.
export function wield(part) {
  const hand = part.skeleton.bones.find((n) => n.name === 'Grip1');
  const elbow = hand.parent;
  return (act, t) => {
    const u = act === 'Attack' ? t : 0;
    const turn = smooth(0.0, 0.352, u) - smooth(0.37, 0.537, u);
    const strike = smooth(0.377, 0.534, u) * (1 - smooth(0.64, 0.953, u));
    const angle = 0.967 - 2.607 * turn + 1.516 * strike;
    // Let the pommel clear the raised knee on the returning step.
    const sway = act === 'Walk' ? 0.173 * smooth(0.59, 0.81, t) * (1 - smooth(0.931, 1, t)) : 0;
    const z = v(-0.098 + 0.237 * strike + 0.298 * turn - sway, Math.cos(angle), Math.sin(angle)).normalize();
    const up = elbow.getWorldPosition(v()).sub(hand.getWorldPosition(v())).normalize();
    const x = up.clone().cross(z).normalize();
    const y = z.clone().cross(x);
    const target = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    hand.quaternion.copy(elbow.getWorldQuaternion(new T.Quaternion()).invert().multiply(target));
  };
}

// Let the saddle carry the rider's hip. Open the knees above the barding, with the boots
// pointed down along the flanks. When the horse rolls, the root must not roll a second time.
function mount(part) {
  const find = (name) => part.skeleton.bones.find((b) => b.name === name);
  const arm = find('Arm1');
  const root = find('Base');
  const chest = find('Chest');
  const legs = [-1, 1].map((s) => {
    const thigh = find('Thigh' + s);
    const knee = find('Knee' + s);
    const yaw = new T.Quaternion().setFromAxisAngle(v(0, 1, 0), s * 0.46);
    yaw.premultiply(new T.Quaternion().setFromAxisAngle(v(0, 0, 1), 0.133 * s));
    return { thigh, knee, yaw, downhill: s < 0 };
  });
  const q2 = new T.Quaternion();
  const axis = v(0, 0, 1);
  const flare = new T.Quaternion().setFromAxisAngle(v(0, 0, 1), 0.471);
  const q = new T.Quaternion();
  return (act, t) => {
    if (act === 'Die') {
      root.quaternion.identity();
      root.position.set(0, 0, 0);
      chest.rotateX(0.293 * smooth(0.12, 0.92, t));
    }
    arm.quaternion.premultiply(flare);
    for (const { thigh, knee, yaw, downhill } of legs) {
      const boot = q.copy(thigh.quaternion).multiply(knee.quaternion);
      thigh.quaternion.premultiply(yaw);
      // Pull the downhill boot in against the stirrup before the saddle touches the ground.
      if (downhill && act === 'Die') boot.premultiply(q2.setFromAxisAngle(axis, 0.27 * smooth(0.61, 0.94, t)));
      knee.quaternion.copy(thigh.quaternion).invert().multiply(boot);
    }
  };
}

// The lance sits on the outside of the bracer. Aim the elbow across the body and
// cup the wrist around the mid-angle between the raised and lowered pole.
export function couch(part) {
  const hand = part.skeleton.bones.find((b) => b.name === 'Grip1');
  const root = part.skeleton.bones[0];
  const elbow = hand.parent;
  const parent = elbow.parent;
  const reach = hand.position.clone().normalize();
  const target = v(0.137, -0.033, 0.069).normalize();
  const sit = mount(part);
  const bore = v(0.064, 0.454, 0.889).normalize();
  return (act, t) => {
    sit(act, t);
    const world = root.getWorldQuaternion(new T.Quaternion());
    const frame = parent.getWorldQuaternion(new T.Quaternion());
    const fore = target.clone().applyQuaternion(world);
    const aim = frame.clone().multiply(elbow.quaternion);
    const prior = reach.clone().applyQuaternion(aim);
    aim.premultiply(new T.Quaternion().setFromUnitVectors(prior, fore));
    elbow.quaternion.copy(frame.invert().multiply(aim));
    const z = bore.clone().applyQuaternion(world);
    const x = fore.negate().cross(z).normalize();
    const orientation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z));
    hand.quaternion.copy(aim.invert().multiply(orientation));
  };
}

export function pole(part) {
  const { position } = part.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i);
    const factor = 1 - 0.319 * smooth(0.086, 0.13, t) * (1 - smooth(0.67, 0.78, t));
    const x = position.getX(i);
    const z = position.getZ(i);
    const grip = smooth(0.095, 0.121, t) * (1 - smooth(0.516, 0.587, t));
    const scale = factor * (1 - grip) + (grip * 0.007245) / Math.max(0.00001, Math.hypot(x, z));
    position.setX(i, x * scale);
    position.setZ(i, z * scale);
  }
}

// Leave a seam allowance on both sides of each 40-pixel chart, including the normal map.
export const gauntlet = [
  [916, 1564],
  [1396, 1860],
  [676, 876],
  [67, 60, 54],
  [172, 134, 84],
];

function socket(mesh, net) {
  const { position, skinIndex, skinWeight } = mesh.attributes;
  const { Grip1: grip, Elbow1: arm } = net.ids;
  const drop = new Set();
  for (const [i, p] of net.all.entries()) {
    if (p.x < 0.165 || p.w[grip] < 0.001 || p.y >= 0.546) continue;
    const amount = smooth(0.529, 0.492, p.y);
    const k = smooth(0.543, 0.488, p.y);
    if (p.y < 0.49) drop.add(i);
    const at = v(p.x, p.y, p.z);
    const target = v(0.212 + (p.x - 0.212) * 0.24, 0.493, 0.064 + (p.z - 0.07) * 0.28);
    at.lerp(target, amount);
    position.setXYZ(i, at.x, at.y, at.z);
    skinIndex.setXYZW(i, arm, grip, 0, 0);
    skinWeight.setXYZW(i, 1 - k, k, 0, 0);
  }
  trim(mesh, (i) => drop.has(i));
}

export function glove(part, net) {
  const mesh = part.geometry;
  socket(mesh, net);
  const [palm, skin, nail] = gauntlet;
  const world = new T.Matrix4().makeBasis(v(0, 0, 1), v(-1, 0, 0), v(0, -1, 0));
  world.setPosition(0.212, 0.468, 0.064);
  const cfg = {
    palm,
    skin,
    nail,
    wrist: v(0.001, 0, -0.038),
    radius: 0.015,
    step: 0.0155,
    offset: 0,
    tilt: 0.078,
    world,
    which: net.ids.Grip1,
  };
  const mitten = hand(cfg);
  for (const p of mitten.points) {
    const r = Math.hypot(p.y, p.z);
    if (r < 0.0151) {
      p.y *= 0.0151 / r;
      p.z *= 0.0151 / r;
    }
  }
  mitten.joints = mitten.points.map((p) => {
    const arm = smooth(0.027, 0.049, -p.z);
    p.y -= 0.253 * arm * p.z;
    p.x += 0.159 * arm * p.z;
    return [cfg.which, net.ids.Elbow1, arm];
  });
  mesh.userData.gloveStart = mesh.attributes.position.count;
  const faces = sew(mesh, mitten, cfg);
  mesh.setIndex([...mesh.index.array, ...faces]);
}
