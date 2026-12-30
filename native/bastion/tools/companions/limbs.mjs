// Pose the trunk first, then solve every two-link limb from wherever the trunk has carried its shoulder.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const ONE = new Vector3(1, 1, 1);
const vec = (p) => new Vector3(...p);
export const turn = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));

/** Joint transforms of one frame. Children read the pose their parents already have, so set parents first. */
export class Pose {
  constructor(rig) {
    this.rig = rig;
    this.local = {};
    this.world = new Map();
  }
  /** `move` shifts the joint in the space of its parent. */
  set(name, q, move = [0, 0, 0]) {
    this.local[name] = { q, at: move };
    this.world.delete(name);
  }
  /** Turn the root about a point of the body and shift it, so a pitch does not swing the animal round its feet. */
  root(q, pivot, move) {
    const at = vec(pivot).sub(vec(pivot).applyQuaternion(q)).add(vec(move));
    this.set('Base', q, at.toArray());
  }
  frame(name) {
    const known = this.world.get(name);
    if (known) return known;
    const { parent, offset } = this.rig.bones.get(name);
    const { q, at } = this.local[name] ?? { q: new Quaternion(), at: [0, 0, 0] };
    const own = new Matrix4().compose(vec(offset).add(vec(at)), q, ONE);
    const all = parent ? this.frame(parent).clone().multiply(own) : own;
    this.world.set(name, all);
    return all;
  }
  spin(name) {
    return new Quaternion().setFromRotationMatrix(this.frame(name));
  }
  /** Where a joint would be with the pose of its parent alone. */
  socket(name) {
    const { parent, offset } = this.rig.bones.get(name);
    return vec(offset).applyMatrix4(this.frame(parent));
  }
}

/** Rotation that carries the frame (a, n) to the frame (b, m). Both pairs are at right angles. */
function carry(a, n, b, m) {
  const basis = (u, v) => new Matrix4().makeBasis(u, v, new Vector3().crossVectors(u, v));
  return new Quaternion().setFromRotationMatrix(basis(b, m).multiply(basis(a, n).transpose()));
}

/** Reach without a hard stop at full length: the last few percent ease in, and the rest moves the socket. */
function yielding(distance, a, b) {
  const ease = Math.min(a, b) * 0.17;
  const start = a + b - ease;
  const soft = start + ease * (1 - Math.exp(-Math.max(0, distance - start) / ease));
  return Math.max(Math.abs(a - b) + 0.001, Math.min(distance, soft, a + b - 0.00002));
}

/**
 * Bring the end of the chain `names` (upper, lower, end) to `target` with the end turned to `foot`.
 * `bend` 1 folds the middle joint forward (wrist, human knee), -1 backward (hock, elbow).
 */
export function limb(pose, names, target, foot, bend) {
  const bones = pose.rig.bones;
  const [u, l, e] = names.map((n) => vec(bones.get(n).at));
  const parent = bones.get(names[0]).parent;
  const home = pose.spin(parent);
  const socket = pose.socket(names[0]);
  const way = target.clone().sub(socket);
  const distance = Math.max(way.length(), 0.0001);
  way.divideScalar(distance);
  const a = u.distanceTo(l);
  const b = l.distanceTo(e);
  const reach = yielding(distance, a, b);
  const side = new Vector3(1, 0, 0).applyQuaternion(home);
  side.addScaledVector(way, -side.dot(way)).normalize();
  const pole = new Vector3().crossVectors(way, side).multiplyScalar(bend);
  const cos = Math.min(1, Math.max(-1, (a * a + reach * reach - b * b) / (2 * a * reach)));
  const start = target.clone().addScaledVector(way, -reach);
  const knee = start
    .clone()
    .addScaledVector(way, a * cos)
    .addScaledVector(pole, a * Math.sqrt(1 - cos * cos));
  const link = (from, to, p, q) => {
    const rest = to.clone().sub(from).normalize();
    const flat = new Vector3(1, 0, 0);
    flat.addScaledVector(rest, -flat.dot(rest)).normalize();
    const now = q.clone().sub(p).normalize();
    const plane = side.clone().addScaledVector(now, -side.dot(now)).normalize();
    return carry(rest, flat, now, plane);
  };
  const upper = link(u, l, start, knee);
  const lower = link(l, e, knee, target);
  const back = home.clone().invert();
  pose.set(names[0], back.clone().multiply(upper), start.sub(socket).applyQuaternion(back).toArray());
  pose.set(names[1], upper.clone().invert().multiply(lower));
  pose.set(names[2], lower.clone().invert().multiply(foot));
}

/** Values between keys `[t, ...numbers]`: smooth through each key and never past it, so a held pose stays held. */
export function keyed(rows, t) {
  let i = 0;
  while (i < rows.length - 2 && t > rows[i + 1][0]) i++;
  const [p, q] = [rows[i], rows[i + 1]];
  const span = q[0] - p[0];
  const k = Math.min(1, Math.max(0, (t - p[0]) / span));
  const slope = (j, c) => {
    if (j === 0 || j === rows.length - 1) return 0;
    const [a, b, d] = [rows[j - 1], rows[j], rows[j + 1]];
    const before = ((b[c] ?? 0) - (a[c] ?? 0)) / (b[0] - a[0]);
    const after = ((d[c] ?? 0) - (b[c] ?? 0)) / (d[0] - b[0]);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const width = Math.max(...rows.map((r) => r.length));
  return Array.from({ length: width - 1 }, (_, n) => {
    const c = n + 1;
    const [y0, y1] = [p[c] ?? 0, q[c] ?? 0];
    const [m0, m1] = [slope(i, c) * span, slope(i + 1, c) * span];
    const k2 = k * k;
    const k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * y0 + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * y1 + (k3 - k2) * m1;
  });
}
