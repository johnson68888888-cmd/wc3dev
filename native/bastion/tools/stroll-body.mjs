// What a walk has to know about a body on two legs before it takes a step: which way it looks, how its feet stand, how
// long its legs are, which way its knees bend and how it carries itself. Read off its old clip (stroll.mjs).
import * as T from 'three';
import { clamp, DEG, TAU, tempo } from './stroll-clock.mjs';
import { rig, seen, taken } from './stroll-rig.mjs';

const UP = new T.Vector3(0, 1, 0);
export const flat = (v) => new T.Vector3(v.x, 0, v.z);
const apart = (a, b) => a.distanceTo(b);

/** The way ahead, read off the feet: what bears the body moves back. */
function bearings(r, all) {
  const n = all.length;
  const back = new T.Vector3();
  const low = Math.min(...all.flatMap((pose) => ['L', 'R'].map((s) => pose.get(r[s].foot).p.y)));
  const high = Math.max(...all.flatMap((pose) => ['L', 'R'].map((s) => pose.get(r[s].foot).p.y)));
  for (const s of ['L', 'R'])
    for (let f = 0; f < n; f++) {
      const [a, b] = [all[f], all[(f + 1) % n]].map((pose) => pose.get(r[s].foot).p);
      if (Math.max(a.y, b.y) < low + 0.3 * (high - low)) back.add(flat(b.clone().sub(a)));
    }
  // Every body looks along one of its axes.
  const ahead =
    Math.abs(back.x) > Math.abs(back.z)
      ? new T.Vector3(-Math.sign(back.x), 0, 0)
      : new T.Vector3(0, 0, -Math.sign(back.z));
  return { ahead, left: new T.Vector3().crossVectors(UP, ahead) };
}
/** Share of the round at which the left foot is furthest ahead of the right one: the sounds and dust keep their time. */
function landing(r, all, ahead) {
  let [x, y] = [0, 0];
  for (const [f, pose] of all.entries()) {
    const d = pose.get(r.L.foot).p.clone().sub(pose.get(r.R.foot).p).dot(ahead);
    x += d * Math.cos((TAU * f) / all.length);
    y += d * Math.sin((TAU * f) / all.length);
  }
  return Math.atan2(y, x) / TAU;
}
/** How a foot stands flat: the pose in which it bears the body right under the hips. */
function soles(r, all, ahead, s, show) {
  const { foot, toe, thigh, shin } = r[s];
  const under = (pose) => Math.abs(pose.get(foot).p.clone().sub(pose.get(thigh).p).dot(ahead));
  const heights = all.map((pose) => pose.get(foot).p.y);
  const low = Math.min(...heights) + 0.25 * (Math.max(...heights) - Math.min(...heights));
  const pose = all.filter((p) => p.get(foot).p.y <= low).sort((a, b) => under(a) - under(b))[0];
  const [ankle, knee, hip] = [foot, shin, thigh].map((b) => pose.get(b).p);
  const size = show(all.indexOf(pose), s, ankle, ahead);
  const joint = toe && flat(pose.get(toe).p.clone().sub(ankle)).length();
  const long = apart(hip, knee) + apart(knee, ankle);
  // It rolls over its ball, a boot without a joint there over the front of the sole.
  const tip = joint ? 0.95 * joint : size ? 0.7 * size.front : 0.16 * long;
  const back = clamp(size?.back ?? 0, 0.03 * long, 0.2 * long);
  return {
    q: pose.get(foot).q,
    ankle: ankle.y - (size?.low ?? 0),
    tip,
    back,
    upper: apart(hip, knee),
    lower: apart(knee, ankle),
  };
}
/** The hinge of a knee as its thigh sees it, weighed by how far it was bent. */
function hinge(r, all, s, left) {
  const { thigh, shin, foot } = r[s];
  const sum = new T.Vector3();
  for (const pose of all) {
    const [h, k, a] = [thigh, shin, foot].map((b) => pose.get(b).p);
    const axis = k.clone().sub(h).cross(a.clone().sub(k));
    if (axis.dot(left) < 0) axis.negate();
    sum.add(axis.applyQuaternion(pose.get(thigh).q.clone().invert()));
  }
  return sum.normalize();
}

/** The mean of every joint over the walk as its carrier sees it: the carriage, without the old swing. */
function carriage(r, all) {
  const out = new Map();
  for (const [b, over] of r.carrier) {
    const p = new T.Vector3();
    const q = new T.Vector4(0, 0, 0, 0);
    for (const pose of all) {
      const one = seen(pose, b, over);
      p.addScaledVector(one.p, 1 / all.length);
      const v = new T.Vector4(...one.q.toArray());
      q.addScaledVector(v, v.dot(q) < 0 ? -1 : 1);
    }
    out.set(b, { p, q: new T.Quaternion(...q.normalize().toArray()) });
  }
  return out;
}

/** Everything about a body that stays the same through its walk. */
export function survey(list, all, how, speed, show) {
  const r = rig(list);
  const { ahead, left } = bearings(r, all);
  if (r.L.thigh && all[0].get(r.L.thigh).p.clone().sub(all[0].get(r.R.thigh).p).dot(left) < 0)
    throw Error('Left is right');
  const legs = {};
  for (const s of ['L', 'R']) legs[s] = { ...soles(r, all, ahead, s, show), hinge: hinge(r, all, s, left) };
  const long = (legs.L.upper + legs.L.lower + legs.R.upper + legs.R.lower) / 2;
  const time = tempo(speed / Math.sqrt(9.8 * long), how);
  const base = carriage(r, all);
  const mid = new Map();
  for (const [b, over] of r.carrier) mid.set(b, taken(over && mid.get(over), base.get(b)));
  const chest = r.neck ?? r.head ?? r.chest;
  const rise = mid.get(chest).p.clone().sub(mid.get(r.hips).p);
  const stoop = Math.atan2(rise.dot(ahead), rise.y) / DEG;
  // The old clips stooped as they pleased. How far somebody leans belongs to who he is.
  const bent = { ...how, lean: how.lean === null ? 0 : how.lean - stoop };
  return { r, ahead, left, legs, long, time, base, mid, start: landing(r, all, ahead), how: bent };
}

/** The joints between the hips and the arms. */
export function spine(r) {
  const out = [];
  for (let b = r.L.clav ?? r.L.arm ?? r.head; b && b !== r.hips; b = r.carrier.get(b)) out.unshift(b);
  return out.slice(0, -1);
}
