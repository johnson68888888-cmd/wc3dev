// Cloth, tails and straps that trail the body: hanging chains of points dragged by the pose, kept off the legs, then
// written back as turns of their bones. Loops are run in until they close.
import { Quaternion, Vector3 } from 'three';

const STEP = 1 / 240;
const GRAVITY = 9.8;

/** Pushes `p` out of a capsule. */
function clear(p, a, b, r) {
  const ab = b.clone().sub(a);
  const u = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  const near = a.clone().addScaledVector(ab, u);
  const d = p.clone().sub(near);
  const len = d.length();
  if (len < r && len > 1e-6) p.addScaledVector(d, (r - len) / len);
}

/** Keeps `d` within `most` degrees of `stem`, so that no cloth folds over itself. */
function hold(d, stem, most) {
  const limit = (most * Math.PI) / 180;
  if (d.angleTo(stem) <= limit) return;
  const axis = stem.clone().cross(d).normalize();
  d.copy(stem.clone().setLength(d.length()).applyAxisAngle(axis, limit));
}

/** Turns a link that would end behind the wall, `x` ahead of its start, until it hangs just in front of it. */
function lean(d, x, len) {
  if ((d.x / d.length()) * len >= x) return;
  const to = Math.max(-0.98, Math.min(0.98, x / len));
  const { y, z } = d;
  const rest = Math.sqrt(1 - to * to) / Math.max(1e-6, Math.hypot(y, z));
  d.set(to, y * rest, z * rest);
}

const carrier = (pose, c) => pose.bones[pose.bones[pose.id(c.bones[0])].parent].name;
const want = new Vector3();

/** One chain's bones as points on links of fixed length. */
function chain(pose, c) {
  const rest = [...c.bones.map((b) => pose.rest(b).clone()), c.tip.clone()];
  const len = rest.slice(1).map((r, i) => r.distanceTo(rest[i]));
  const by = carrier(pose, c);
  return { ...c, by, rest, len, p: rest.map((r) => pose.carry(by, r).clone()), v: rest.map(() => new Vector3()) };
}

/** Speed point `i` picks up in `dt`: towards the shape it would keep if stiff, down, and with the passing air. */
function drift(pose, c, i, dt, blow) {
  want
    .copy(c.rest[i])
    .sub(c.rest[i - 1])
    .applyQuaternion(pose.facing(c.by))
    .add(c.p[i - 1]);
  const v = c.v[i];
  v.addScaledVector(want.sub(c.p[i]), (c.stiff / i) * dt);
  v.y -= GRAVITY * (c.weight ?? 1) * dt;
  v.x += (blow - v.x) * Math.min(1, (c.sail ?? 0.6) * dt);
  return v.multiplyScalar(Math.exp(-c.drag * dt));
}

/** Moves a chain on by `dt` at time `t`. */
function advance(pose, c, dt, t, { wind, gust }) {
  const floor = c.floor ?? 0.02;
  c.p[0].copy(pose.carry(c.by, c.rest[0]));
  for (let i = 1; i < c.p.length; i++) {
    const p = c.p[i];
    const old = p.clone();
    const blow = -wind - gust * (0.6 + 0.4 * Math.sin(t * 2.1 + i * 0.9)) * (0.5 + 0.5 * Math.sin(t * 5.3 - i * 1.3));
    const v = drift(pose, c, i, dt, blow);
    p.addScaledVector(v, dt);
    for (const [a, b, r] of c.limbs ?? []) clear(p, pose.at(a), pose.at(b), r);
    p.y = Math.max(p.y, floor);
    const d = p.clone().sub(c.p[i - 1]);
    const stem =
      i > 1
        ? c.p[i - 1].clone().sub(c.p[i - 2])
        : want.copy(c.rest[1]).sub(c.rest[0]).applyQuaternion(pose.facing(c.by));
    hold(d, stem, c.most ?? 60);
    if (c.wall !== undefined) lean(d, c.wall - c.p[i - 1].x, c.len[i - 1]);
    p.copy(c.p[i - 1]).addScaledVector(d, c.len[i - 1] / Math.max(1e-6, d.length()));
    v.copy(p).sub(old).divideScalar(dt).clampLength(0, 9);
  }
}

/** Turns the bones of a chain along its links. */
function settle(pose, c) {
  const swing = new Quaternion();
  c.bones.forEach((name, i) => {
    const { parent } = pose.bones[pose.id(name)];
    const rest = c.rest[i + 1].clone().sub(c.rest[i]);
    const carried = rest.clone().applyQuaternion(pose.Q[parent]).normalize();
    swing.setFromUnitVectors(carried, c.p[i + 1].clone().sub(c.p[i]).normalize());
    pose.face(name, swing.multiply(pose.Q[parent]));
  });
}

/**
 * `chains`: { bones: [names], tip: resting end point, stiff: pull towards the carried shape (1/s²), drag (1/s),
 * wind: speed at which the air passes (m/s, backwards), limbs: [[bone, bone, radius]], floor,
 * wall: the least x a link may end at }.
 * `poseAt(t)` leaves the body posed; `write(t, pose)` is called at each frame of the last run.
 */
export function drape(pose, chains, { seconds, loop, frames, poseAt, write, wind = 0, gust = 0 }) {
  const air = { wind, gust };
  poseAt(0);
  const lines = chains.map((c) => chain(pose, c));
  const step = (dt, t) => {
    for (const c of lines) advance(pose, c, dt, t, air);
  };
  const [settling, runs] = loop ? [0, 4] : [240, 1];
  for (let k = 0; k < settling; k++) step(STEP, 0);
  for (let run = 0; run < runs; run++) {
    let now = 0;
    for (let f = 0; f <= frames; f++) {
      const t = (seconds * f) / frames;
      for (; now < t - 1e-9; now += STEP) {
        poseAt(Math.min(t, now + STEP));
        step(Math.min(STEP, t - now), now + run * seconds);
      }
      now = t;
      poseAt(t);
      for (const c of lines) settle(pose, c);
      if (run === runs - 1) write(f, t);
    }
  }
}
