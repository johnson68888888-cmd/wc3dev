// The last word on how a body moves between its poses, for every rig alike. The corrections of grips, sleeves and
// planted feet (clearance.mjs) were fitted one pose at a time: played in a row they shook the hand that held still.
// Here they are spread over their neighbours, a loop closes, a joint that jumped in one step takes its time, and
// whoever walked with the arm and the leg of one side together walks as people do. `gait` (gait-forms.mjs) is told per
// body.
import * as T from 'three';
import { twitch, wrong } from './gait-check.mjs';
import { FORMS } from './gait-forms.mjs';
import { march } from './gait-legs.mjs';
import { twist, world } from './legs.mjs';

const LOOPS = /^(Idle|Walk)$/;
/** How far a correction spreads, in poses. */
const SPREAD = { loop: 1.6, act: 1.1 };
/** No joint of an idle body turns further from one pose to the next than so many times its usual step, and degrees. */
const CALM = { times: 2.4, least: 4 };

const bones = (m) => {
  const out = [];
  m.scene.traverse((b) => {
    if (b.isBone && b.matrixAutoUpdate) out.push(b);
  });
  return out;
};
const read = (list) => list.map((b) => ({ p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }));
function write(m, list, pose) {
  for (const [k, b] of list.entries()) {
    b.position.copy(pose[k].p);
    b.quaternion.copy(pose[k].q);
    b.scale.copy(pose[k].s);
  }
  m.scene.updateMatrixWorld(true);
}
function kernel(sigma) {
  const reach = Math.max(1, Math.ceil(2.5 * sigma));
  return Array.from({ length: 2 * reach + 1 }, (_, i) => [i - reach, Math.exp(-(((i - reach) / sigma) ** 2) / 2)]);
}
/** The pose `f` steps along. A loop goes round, everything else holds its ends. */
const at = (f, n, loop) => (loop ? ((f % (n - 1)) + n - 1) % (n - 1) : Math.min(n - 1, Math.max(0, f)));
function mean(row, f, n, loop, weights) {
  const p = new T.Vector3();
  const sum = new T.Vector4(0, 0, 0, 0);
  let all = 0;
  for (const [d, w] of weights) {
    const one = row[at(f + d, n, loop)];
    p.addScaledVector(one.p, w);
    const v = new T.Vector4(...one.q.toArray());
    sum.addScaledVector(v, v.dot(sum) < 0 ? -w : w);
    all += w;
  }
  return { p: p.divideScalar(all), q: new T.Quaternion(...sum.normalize().toArray()) };
}
/** The fitted poses of a clip with their corrections spread over the neighbouring poses. */
function spread(bare, fitted, loop) {
  const n = bare.length;
  const weights = kernel(loop ? SPREAD.loop : SPREAD.act);
  const out = fitted.map((pose) => pose.map((b) => ({ ...b })));
  for (let k = 0; k < bare[0].length; k++) {
    const row = fitted.map((pose, f) => ({
      p: pose[k].p.clone().sub(bare[f][k].p),
      q: pose[k].q.clone().multiply(bare[f][k].q.clone().invert()),
    }));
    if (row.every((d) => d.p.lengthSq() < 1e-10 && Math.abs(d.q.w) > 0.9999999)) continue;
    for (let f = 0; f < n; f++) {
      const d = mean(row, f, n, loop, weights);
      out[f][k].p = d.p.add(bare[f][k].p);
      out[f][k].q = d.q.multiply(bare[f][k].q);
    }
  }
  return out;
}
const degrees = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) * T.MathUtils.RAD2DEG;
const soften = (row, n, sigma) => (sigma ? row.map((_, f) => mean(row, f, n, true, kernel(sigma))) : row);
/** How far one joint of a loop has to be smoothed to be rid of its jumps, and no further. */
function need(row, n) {
  const jumps = (all) => {
    const steps = Array.from({ length: n - 1 }, (_, f) => degrees(all[f].q, all[at(f + 1, n, true)].q));
    const usual = steps.reduce((a, b) => a + b) / steps.length;
    return Math.max(...steps) > Math.max(CALM.least, CALM.times * usual);
  };
  return [0, 0.7, 1, 1.4, 1.9].find((sigma) => !jumps(soften(row, n, sigma))) ?? 2.5;
}
const below = (b, roots) => {
  for (let p = b; p; p = p.parent) if (roots.includes(p)) return true;
  return false;
};
/** The chosen part of the body lives half a round later, on the other leg. */
function shift(list, poses, roots) {
  const n = poses.length;
  const half = (n - 1) / 2;
  const old = poses.map((pose) => pose.map((b) => ({ ...b })));
  for (const [k, b] of list.entries()) {
    if (!below(b, roots)) continue;
    for (let f = 0; f < n; f++) {
      const a = old[at(f + Math.floor(half), n, true)][k];
      const z = old[at(f + Math.ceil(half), n, true)][k];
      poses[f][k].p = a.p.clone().lerp(z.p, 0.5);
      poses[f][k].q = a.q.clone().slerp(z.q, 0.5);
    }
  }
}
/** Every joint that carries one touching the ground. Smoothed on their own they would let the soles slide. */
function bearing(m, list, poses) {
  const high = poses.map((pose) => {
    write(m, list, pose);
    return list.map((b) => world(b).y);
  });
  const all = high.flat();
  const [low, top] = [Math.min(...all), Math.max(...all)];
  const out = new Set();
  for (const [k, b] of list.entries())
    if (high.some((row) => row[k] < low + 0.1 * (top - low))) for (let p = b; p; p = p.parent) out.add(p);
  return out;
}
function calm(m, list, poses) {
  const n = poses.length;
  const legs = bearing(m, list, poses);
  const free = [...list.entries()].filter(([, b]) => !legs.has(b) || /toe/i.test(b.name));
  const column = (k) => poses.map((pose) => pose[k]);
  // The arms of some lords are no chain but siblings under one root: smoothed alike they stay in their joints.
  const flat = list.some((b) => b.name === 'UpperR' && b.parent.name === 'Root');
  const loose = ([, b]) => flat && b.parent.name === 'Root';
  const shared = Math.max(0, ...free.filter(loose).map(([k]) => need(column(k), n)));
  for (const one of free) {
    const [k] = one;
    const row = soften(column(k), n, loose(one) ? shared : need(column(k), n));
    for (let f = 0; f < n; f++) Object.assign(poses[f][k], { p: row[f].p, q: row[f].q });
  }
}
const UP = new T.Vector3(0, 1, 0);
/** The turn of a joint about the upright, against its middle one. */
function heading(b, middle) {
  const d = b.getWorldQuaternion(new T.Quaternion()).multiply(middle.clone().invert());
  return 2 * Math.atan2(d.y, d.w);
}
/** A chest that rode along on the hips turns against them, `by` times as far. */
function counter(m, list, poses, [name, by]) {
  const b = list.find((x) => x.name === name) ?? fail(m.owner, name);
  const row = poses.slice(1).map((pose) => {
    write(m, list, pose);
    return { p: world(b), q: b.getWorldQuaternion(new T.Quaternion()) };
  });
  const middle = mean(
    row,
    0,
    row.length + 1,
    true,
    [...row.keys()].map((i) => [i, 1]),
  ).q;
  for (const [f, pose] of poses.entries()) {
    write(m, list, pose);
    const turn = Math.atan2(Math.sin(heading(b, middle)), Math.cos(heading(b, middle)));
    twist(b, new T.Quaternion().setFromAxisAngle(UP, -(1 + by) * turn));
    poses[f] = read(list);
  }
}
const places = (m, list, poses) =>
  poses.map((pose) => {
    write(m, list, pose);
    return list.map((b) => world(b).toArray());
  });
const STEPS = /foot|toe|calf|thigh|shin|ankle|leg|hip|pelvis|root/i;
/** Small turns add up along a limb: the end of a finger or a braid still flicks. Its whole limb takes more time. */
function soothe(m, list, poses) {
  const n = poses.length;
  // Hands may hang to the ground. Only what walks is left alone.
  const names = list.map((b) => b.name);
  for (let round = 0; round < 12; round++) {
    const at = twitch(names, places(m, list, poses));
    if (!at) return;
    for (let b = list[names.indexOf(at.joint)], up = 0; b && up < 12 && !STEPS.test(b.name); b = b.parent, up++) {
      const k = list.indexOf(b);
      if (k < 0) break;
      const row = soften(
        poses.map((pose) => pose[k]),
        n,
        1,
      );
      for (let f = 0; f < n; f++) Object.assign(poses[f][k], { p: row[f].p, q: row[f].q });
    }
  }
}
function loop(m, list, name, poses, form) {
  const n = poses.length;
  calm(m, list, poses);
  if (name === 'Walk') {
    if (form.counter) counter(m, list, poses, form.counter);
    const find = (names) => names.map((s) => list.find((b) => b.name === s) ?? fail(m.owner, s));
    if (form.shift) shift(list, poses, find(form.shift));
    if (form.legs) march(m, list, poses, form.legs, { read, write });
  }
  poses[n - 1] = poses[0].map((b) => ({ ...b }));
  if (name === 'Idle') soothe(m, list, poses);
  const fault = wrong(
    name,
    list.map((b) => b.name),
    places(m, list, poses),
  );
  if (fault) throw Error(`${m.owner ?? m.scene.name}: ${name} ${fault}`);
}
function fail(owner, name) {
  throw Error(`${owner} has no ${name}`);
}
/** Where a move begins or ends in the stance, it takes over the corrections of the stance too, within three poses. */
const MEETS = [1, 0.6, 0.2];
function meet(bare, poses, stance) {
  const n = poses.length;
  if (n < 2 * MEETS.length) return;
  for (const end of [0, n - 1]) {
    const alike = bare[end].every((b, k) => degrees(b.q, stance.bare[k].q) < 20);
    if (!alike) continue;
    for (const [d, w] of MEETS.entries()) {
      const f = Math.abs(end - d);
      for (const [k, b] of poses[f].entries()) {
        const { bare: was, pose } = stance;
        const turn = pose[k].q.clone().multiply(was[k].q.clone().invert());
        const shift = pose[k].p.clone().sub(was[k].p);
        b.q = b.q.clone().slerp(turn.multiply(bare[f][k].q), w);
        b.p = b.p.clone().lerp(shift.add(bare[f][k].p), w);
      }
    }
  }
}
function settle(m, clips, play) {
  const list = bones(m);
  const [bare, fitted] = [[], []];
  play((i) => {
    bare[i] = read(list);
  }, true);
  play((i) => {
    fitted[i] = read(list);
  }, false);
  const form = FORMS[m.owner] ?? {};
  const out = [];
  let stance;
  // The stance first: the moves lean on it.
  const order = [...clips].sort((a, b) => (b.name === 'Idle') - (a.name === 'Idle'));
  for (const { name, start, frames } of order) {
    const round = LOOPS.test(name);
    const cut = (all) => all.slice(start, start + frames);
    const poses = frames < 3 ? cut(fitted) : spread(cut(bare), cut(fitted), round);
    if (round) loop(m, list, name, poses, form);
    else if (stance && !/^(Die|Death)$/.test(name)) meet(cut(bare), poses, stance);
    if (name === 'Idle') stance = { bare: bare[start], pose: poses[0] };
    for (const [f, pose] of poses.entries()) out[start + f] = pose;
  }
  return { list, out };
}
/**
 * `play(cb, bare)` runs through every pose of the body, `bare` without the corrections. The result runs through them
 * again with the calmed ones. A weapon in its hand asks for the same poses and gets them.
 */
export function poised(m, clips, play) {
  return (cb) => {
    m.poise ??= settle(m, clips, play);
    const { list, out } = m.poise;
    play((i) => {
      const was = read(list);
      if (out[i]) write(m, list, out[i]);
      cb(i);
      write(m, list, was);
    }, false);
  };
}
/** Clips of `lengths` poses one after another. */
export function inRow(names, lengths) {
  let start = 0;
  return names.map((name, k) => {
    const frames = lengths[k] ?? lengths;
    start += frames;
    return { name, start: start - frames, frames };
  });
}
