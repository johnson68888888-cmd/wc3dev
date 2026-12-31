// The walk of everybody on two legs. The feet come first: each lands on its heel, bears the body at the speed of the
// ground, rolls over its ball and swings through. The hips ride as high as the straight leg allows and lean over the
// bearing foot, the chest turns against them, the arms follow late, the head keeps still. A style (stroll-forms.mjs)
// says how somebody of that weight, age and dress does it. Cloth, tails and wings keep the motion they had.
import * as T from 'three';
import { world } from './legs.mjs';
import { flat, spine, survey } from './stroll-body.mjs';
import { burden, clamp, DEG, fract, step, swing, TAU } from './stroll-clock.mjs';
import { rig, seen, stance, taken } from './stroll-rig.mjs';
import { boot, lowest, sole as measured } from './stroll-sole.mjs';

const UP = new T.Vector3(0, 1, 0);
const about = (axis, angle) => new T.Quaternion().setFromAxisAngle(axis, angle);

/** Rotation that carries the frame (a, n) to the frame (b, m), each at right angles. */
function carry(a, n, b, m) {
  const basis = (u, v) => new T.Matrix4().makeBasis(u, v, new T.Vector3().crossVectors(u, v));
  return new T.Quaternion().setFromRotationMatrix(basis(b, m).multiply(basis(a, n).transpose()));
}
const square = (v, to) => v.clone().addScaledVector(to, -v.dot(to)).normalize();

/** Turns of the hips at `t`, against their carriage: about the upright, over the bearing leg, and the way they sway. */
function hipTurn({ ahead, left, time, how }, t) {
  const turn = about(UP, -how.yaw * DEG * swing(t, 0.02));
  const list = about(ahead, how.drop * DEG * burden(t, time.plant));
  const nod = about(left, (how.lean + how.nod * Math.cos(2 * TAU * (t - 0.04))) * DEG);
  return { q: turn.multiply(list).multiply(nod), aside: how.sway * burden(t, time.plant) };
}

/** Where the ankles are at `t`, ahead of the hips and over the ground. */
function treads({ legs, long, time, how }, t, miss) {
  const out = {};
  for (const [s, half] of [
    ['L', 0],
    ['R', 0.5],
  ]) {
    const own = how.lame && s === how.lame.side ? { ...how, ...how.lame } : how;
    const { ankle, tip, back } = legs[s];
    const foot = { ankle: ankle / long, ball: tip / long, heel: back / long };
    const [z, y, tilt] = step(t - half, time, foot, own);
    out[s] = { z: z * long, y: y * long + miss[s], tilt, bears: fract(t - half) < time.plant };
  }
  return out;
}

/** How high the hips may ride in every pose so that no bearing leg is straighter than it may be. */
function ride(body, times, treading) {
  const { r, legs, long, how, mid, time } = body;
  const hips = mid.get(r.hips);
  const room = times.map((t, f) => {
    const { q } = hipTurn(body, t);
    const feet = treading[f];
    const tops = ['L', 'R'].map((s) => {
      const { upper: a, lower: b } = legs[s];
      // It lands and pushes off nearly straight, and a heel on its way up gives way.
      const free = how.knee * (Math.abs(feet[s].tilt) > 2 * DEG ? 0.5 : 1);
      const reach = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(free * DEG)) * (feet[s].tilt < 0 ? 1.02 : 1);
      const joint = mid.get(r[s].thigh).p.clone().sub(hips.p).applyQuaternion(q);
      const z = feet[s].z - joint.dot(body.ahead);
      return feet[s].bears
        ? feet[s].y + Math.sqrt(Math.max(0.2 * reach * reach, reach * reach - z * z)) - joint.y
        : Number.POSITIVE_INFINITY;
    });
    return Math.min(...tops);
  });
  const least = Math.min(...room.filter(Number.isFinite));
  // Up over the bearing leg and down between two steps, more in a long stride. A run turns that round: it flies.
  const rise = how.bob * long * clamp(0.3 + 0.5 * time.span, 1, 1.5);
  return times.map((t) => {
    const wave = 0.5 + 0.5 * Math.cos(2 * TAU * (t - time.plant / 2));
    const up = rise * (wave * (1 - time.run) + 1.3 * (1 - wave) * time.run);
    return least + up;
  });
}

/** Puts one leg from its hip to its ankle and gives back its three joints. */
function leg(body, now, s, tread) {
  const { r, legs, ahead, left, mid, how, long } = body;
  const { thigh, shin, foot } = r[s];
  const { q: sole, hinge: axis, upper: a, lower: b } = legs[s];
  const top = now.get(thigh);
  const rest = mid.get(thigh);
  const sideways = rest.p.clone().sub(mid.get(r.hips).p).dot(left) * how.wide;
  const centre = flat(mid.get(r.hips).p);
  const spot = centre.addScaledVector(ahead, tread.z).addScaledVector(left, sideways).setY(tread.y);
  const way = spot.clone().sub(top.p);
  const far = clamp(way.length(), Math.abs(a - b) + 0.02 * long, (a + b) * 0.9995);
  way.normalize();
  const open = Math.acos(clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1));
  // The knee points where the thigh sits in the hip, half turned to the way of the walk.
  const across = square(axis.clone().applyQuaternion(rest.q).lerp(left, 0.5), way);
  const down = way.clone().applyAxisAngle(across, -open);
  const knee = top.p.clone().addScaledVector(down, a);
  const calf = spot.clone().sub(knee).normalize();
  const bone = (from, to, dir) => {
    const own = mid.get(from);
    const was = mid.get(to).p.clone().sub(own.p).normalize();
    const old = square(axis.clone().applyQuaternion(rest.q), was);
    return carry(was, old, dir, square(across, dir)).multiply(own.q);
  };
  now.set(thigh, { p: top.p, q: bone(thigh, shin, down) });
  now.set(shin, { p: knee, q: bone(shin, foot, calf) });
  const end = top.p.clone().addScaledVector(way, far);
  now.set(foot, { p: end, q: about(left, -tread.tilt).multiply(sole) });
}

/** Turn of a free arm or of one that carries something, about the shoulder and in the elbow. */
function reach({ left, time, how }, s, t) {
  const free = how.hold?.[s] ?? 1;
  const phase = t - how.late + (s === 'L' ? 0.5 : 0);
  const wide = how.arm * (1 + 0.5 * time.run);
  const forth = Math.cos(TAU * phase);
  return {
    arm: about(left, -DEG * free * (wide * forth + how.hang)),
    fore: about(left, -DEG * free * how.elbow * (0.5 + 0.5 * Math.cos(TAU * (phase - 0.06))) * (1 + time.run)),
  };
}

/** How far cloth that hangs before a leg stands off it: it lies on the knee. */
const LIES = 8 * DEG;
/** How far a joint has turned ahead since it had the bearing `was`. */
const advance = (q, was, left) => {
  const turn = q.clone().multiply(was.clone().invert());
  return -2 * Math.atan2(new T.Vector3(turn.x, turn.y, turn.z).dot(left) * Math.sign(turn.w || 1), Math.abs(turn.w));
};
/** It goes ahead with the thigh, or the knee would come through it. */
function pushed({ r, mid, left, how }, now, b) {
  const [s, share] = how.drape[b.name];
  const { thigh } = r[s];
  const ahead = advance(now.get(thigh).q, mid.get(thigh).q, left);
  return about(left, -share * Math.max(0, ahead + LIES));
}
/** How the arms, the head, the trunk and the toes move against the carriage `one` they have from below. */
function gesture(body, parts, b, one, t, feet) {
  const { r, mid, how } = body;
  if (parts.trunk.includes(b)) return one.q.premultiply(parts.part);
  if (b === (r.neck ?? r.head))
    return one.q.copy(
      parts.lent
        .clone()
        .multiply(mid.get(b).q)
        .slerp(one.q, 1 - how.gaze),
    );
  const s = ['L', 'R'].find((k) => [r[k].arm, r[k].fore, r[k].toe].includes(b));
  if (!s) return one.q;
  if (b === r[s].arm) return one.q.premultiply(reach(body, s, t).arm);
  if (b === r[s].fore) return one.q.premultiply(reach(body, s, t).fore);
  // The toes stay on the ground as the heel leaves it.
  if (feet[s].tilt < 0) one.q.premultiply(about(body.left, feet[s].tilt * (feet[s].bears ? 0.85 : 0.4)));
  return one.q;
}
/** How far every joint of the trunk turns so that the chest goes against the hips. */
function twist(body, count, t, q, lent) {
  const { how } = body;
  const chest = about(UP, how.counter * how.yaw * DEG * swing(t, 0.02 + how.lag));
  const tilt = about(body.ahead, -how.drop * how.right * DEG * burden(t, body.time.plant));
  const whole = q.clone().invert().premultiply(chest.multiply(tilt).multiply(lent));
  return new T.Quaternion().slerp(whole, 1 / (count || 1));
}
/** Every joint at `t`: the hips, what they carry, and the legs from the hips down to where the feet have to be. */
function pose(body, { all, role, trunk }, f, t, feet, height) {
  const { r, base, mid, how } = body;
  const now = new Map();
  const { q, aside } = hipTurn(body, t);
  const hips = mid.get(r.hips);
  const lent = about(body.left, how.lean * DEG);
  const parts = { trunk, lent, part: twist(body, trunk.length, t, q, lent) };
  const legs = new Set([r.L.shin, r.L.foot, r.R.shin, r.R.foot]);
  const thighs = new Map([
    [r.L.thigh, 'L'],
    [r.R.thigh, 'R'],
  ]);
  const p = hips.p
    .clone()
    .addScaledVector(body.left, aside * body.long)
    .setY(height);
  now.set(r.hips, { p, q: q.clone().multiply(hips.q) });
  for (const [b, over] of r.carrier) {
    if (b === r.hips || legs.has(b)) continue;
    // Above the hips the joints keep their carriage, cloth and hair the motion they had.
    const keeps = role.has(b) || trunk.includes(b);
    const one = taken(over && now.get(over), keeps ? base.get(b) : seen(all[f], b, over));
    if (how.drape?.[b.name]) one.q.premultiply(pushed(body, now, b));
    else gesture(body, parts, b, one, t, feet);
    now.set(b, one);
    if (thighs.has(b)) leg(body, now, thighs.get(b), feet[thighs.get(b)]);
  }
  return now;
}

/** Which joints move by rule and which keep what they had. */
function roles(r) {
  const role = new Set([r.neck, r.head, ...['L', 'R'].flatMap((s) => Object.values(r[s]))].filter(Boolean));
  // A pelvis below the hips is part of them.
  for (const s of ['L', 'R'])
    for (let b = r.carrier.get(r[s].thigh); b && b !== r.hips; b = r.carrier.get(b)) role.add(b);
  return { role, trunk: spine(r) };
}
/** Adds to `miss` by how much the soles of the pose the body stands in are off the ground. */
function ground(miss, feet, boots, most) {
  for (const s of ['L', 'R']) {
    const low = boots[s].length ? lowest(boots[s]) : 0;
    miss[s] = clamp(miss[s] - (feet[s].bears ? low : Math.min(0, low)), -most, most);
  }
}
/** Where a foot lies as it has come down: the share of the round, the way ahead and to the right of its middle. */
function footfalls(body, poses, write) {
  const n = poses.length - 1;
  return ['L', 'R'].map((s, k) => {
    const at = fract(body.start + k / 2 + 0.15 * body.time.plant);
    write(poses[Math.round(at * n) % n]);
    const { tip, back } = body.legs[s];
    const p = world(body.r[s].foot).addScaledVector(body.ahead, (tip - back) / 2);
    return [at, p.dot(body.ahead), -p.dot(body.left)];
  });
}
/** The walk of a body on two legs as new poses. Returns the way of one round and where the feet come down. */
export function stroll(list, poses, how, speed, { read, write, meshes }) {
  const n = poses.length - 1;
  const all = poses.slice(0, n).map((one) => {
    write(one);
    return stance(list);
  });
  const boots = {};
  const show = (f, s, ankle, ahead) => {
    write(poses[f]);
    boots[s] = boot(meshes, soleOf(list, s), ankle);
    return measured(boots[s], ankle, ahead);
  };
  const body = survey(list, all, how, speed, show);
  const times = all.map((_, f) => f / n - body.start);
  const parts = { all, ...roles(body.r) };
  // Each round shows by how much the soles miss the ground, the next one puts them there.
  const miss = times.map(() => ({ L: 0, R: 0 }));
  for (const round of [0, 1, 2]) {
    const feet = times.map((t, f) => treads(body, t, miss[f]));
    const heights = ride(body, times, feet);
    for (const [f, t] of times.entries()) {
      const now = pose(body, parts, f, t, feet[f], heights[f]);
      for (const b of body.r.carrier.keys()) settle(b, now.get(b));
      if (round === 2) poses[f] = read();
      else ground(miss[f], feet[f], boots, 0.05 * body.long);
    }
  }
  poses[n] = poses[0].map((b) => ({ ...b }));
  return { long: body.time.span * body.long, feet: footfalls(body, poses, write) };
}

/** The same cloth in a pose of a body that does not walk. `still` keeps the bearings of its first one, the stance. */
export function hung(list, { drape }, still) {
  const r = rig(list);
  const left = flat(world(r.L.thigh).sub(world(r.R.thigh))).normalize();
  const since = (b) => {
    const q = b.getWorldQuaternion(new T.Quaternion());
    if (!still.has(b)) still.set(b, q);
    return advance(q, still.get(b), left);
  };
  for (const [name, [s, share]] of Object.entries(drape)) {
    const b = list.find((one) => one.name === name);
    const more = Math.max(0, since(r[s].thigh) - since(b));
    const q = about(left, -share * (more + LIES)).multiply(b.getWorldQuaternion(new T.Quaternion()));
    settle(b, { p: world(b), q });
  }
}

const soleOf = (list, s) => {
  const { shin, foot, toe } = rig(list)[s];
  return [shin, foot, toe].filter(Boolean);
};
/** Writes the place and bearing a joint has in the world. Its parents have theirs already. */
function settle(b, { p, q }) {
  b.position.copy(b.parent.worldToLocal(p.clone()));
  b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert()).multiply(q);
  b.updateMatrixWorld(true);
}
