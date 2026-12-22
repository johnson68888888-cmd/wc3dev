// Poses a duty rig: turns in the actor's own axes, two-bone limbs that reach a point, and keys that never overshoot.
import { Matrix4, Quaternion, Vector3 } from 'three';

const DEG = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
export const vec = (a) => new Vector3(a[0], a[1], a[2]);

/** Degrees. `pitch` leans forward, `yaw` turns to the actor's left, `roll` tips to its right. */
export function turn([pitch = 0, yaw = 0, roll = 0]) {
  const q = new Quaternion().setFromAxisAngle(Y, yaw * DEG);
  q.multiply(new Quaternion().setFromAxisAngle(Z, -pitch * DEG));
  return q.multiply(new Quaternion().setFromAxisAngle(X, roll * DEG));
}

/** The turn that carries `from` with its side `fromSide` onto `to` with side `toSide`. */
export function frame(from, fromSide, to, toSide) {
  const basis = (a, s) => {
    const x = a.clone().normalize();
    const z = s.clone().addScaledVector(x, -s.dot(x)).normalize();
    return new Matrix4().makeBasis(x, z.clone().cross(x), z);
  };
  return new Quaternion().setFromRotationMatrix(basis(to, toSide).multiply(basis(from, fromSide).transpose()));
}

export class Pose {
  constructor(body) {
    this.bones = body.bones;
    this.index = body.at;
    this.q = body.bones.map(() => new Quaternion());
    this.shift = body.bones.map(() => new Vector3());
    this.Q = body.bones.map(() => new Quaternion());
    this.P = body.bones.map(() => new Vector3());
    this.reset();
  }
  reset() {
    for (const q of this.q) q.identity();
    for (const s of this.shift) s.set(0, 0, 0);
    this.solve();
  }
  /** Works out where every bone stands. */
  solve() {
    this.bones.forEach(({ parent, head }, i) => {
      if (parent < 0) {
        this.Q[i].copy(this.q[i]);
        this.P[i].copy(head).add(this.shift[i]);
        return;
      }
      this.Q[i].multiplyQuaternions(this.Q[parent], this.q[i]);
      this.P[i].copy(head).sub(this.bones[parent].head).add(this.shift[i]);
      this.P[i].applyQuaternion(this.Q[parent]).add(this.P[parent]);
    });
  }
  id(name) {
    const i = this.index.get(name);
    if (i === undefined) throw Error(`No bone ${name}`);
    return i;
  }
  at(name) {
    return this.P[this.id(name)];
  }
  rest(name) {
    return this.bones[this.id(name)].head;
  }
  facing(name) {
    return this.Q[this.id(name)];
  }
  /** Where a point of the resting body, carried by `name`, is now. */
  carry(name, point) {
    return point.clone().sub(this.rest(name)).applyQuaternion(this.facing(name)).add(this.at(name));
  }
  bend(name, angles) {
    this.q[this.id(name)].multiply(turn(angles));
  }
  /** Turns a bone to `q` in the actor's axes, whatever carries it. */
  face(name, q) {
    const i = this.id(name);
    const { parent } = this.bones[i];
    this.q[i].copy(q);
    if (parent >= 0) this.q[i].premultiply(this.Q[parent].clone().invert());
    this.solve();
  }
  /** Bends `upper` and `lower` so that `end` stands at `target`, the middle joint towards `pole`. `restPole` is where
   *  it points in the resting body. Returns how far `end` stayed from the target. */
  reach([upper, lower, end], target, pole, restPole) {
    const A = this.at(upper).clone();
    const [a0, b0, c0] = [upper, lower, end].map((n) => this.rest(n));
    const a = a0.distanceTo(b0);
    const b = b0.distanceTo(c0);
    const d = target.clone().sub(A);
    const far = Math.min(Math.max(d.length(), Math.abs(a - b) * 1.02 + 1e-4), (a + b) * 0.9985);
    d.normalize();
    const out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const along = (a * a - b * b + far * far) / (2 * far);
    const K = A.clone()
      .addScaledVector(d, along)
      .addScaledVector(out, Math.sqrt(Math.max(0, a * a - along * along)));
    const C = A.clone().addScaledVector(d, far);
    const hinge = d.clone().cross(out);
    const rest = c0.clone().sub(a0).cross(restPole);
    this.face(upper, frame(b0.clone().sub(a0), rest, K.clone().sub(A), hinge));
    this.face(lower, frame(c0.clone().sub(b0), rest, C.clone().sub(K), hinge));
    return C.distanceTo(target);
  }
}

/** The value at `t` of keys [[t, [values]]...]: smooth, still at the turning points, never past a key. */
export function follow(keys, t, loop = 0) {
  const n = keys.length;
  if (n === 1) return keys[0][1];
  const at = loop ? ((t % loop) + loop) % loop : t;
  const key = (i) => {
    if (i >= 0 && i < n) return keys[i];
    if (!loop) return null;
    const [k, v] = keys[(i + n) % n];
    return [k + (i < 0 ? -loop : loop), v];
  };
  let i = -1;
  while (i + 1 < n && keys[i + 1][0] <= at) i++;
  const a = key(i) ?? keys[0];
  const b = key(i + 1) ?? keys[n - 1];
  if (a === b || a[0] === b[0]) return a[1];
  const [z, c] = [key(i - 1), key(i + 2)];
  const h = b[0] - a[0];
  const u = (at - a[0]) / h;
  const slope = (p, q, k) => (p && q ? (q[1][k] - p[1][k]) / (q[0] - p[0]) : 0);
  const tangent = (s0, s1) => (s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1));
  return a[1].map((v, k) => {
    const s = slope(a, b, k);
    const m0 = z ? tangent(slope(z, a, k), s) : 0;
    const m1 = c ? tangent(s, slope(b, c, k)) : 0;
    const w = u * u * (3 - 2 * u);
    return v + (b[1][k] - v) * w + h * u * (1 - u) * (m0 * (1 - u) - m1 * u);
  });
}

/** Smooth 0..1 between two moments. */
export const ease = (a, b, t) => {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
