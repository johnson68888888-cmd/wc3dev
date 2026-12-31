// The last word on how a body moves between its poses, for every rig alike. The corrections of grips, sleeves and
// planted feet (clearance.mjs) were fitted one pose at a time: played in a row they shook the hand that held still.
// Here they are spread over their neighbours, a loop closes and a joint that jumped in one step takes its time. Whoever
// goes on two legs gets the walk of stroll.mjs, as its row in stroll-forms.mjs says, and a hand on a hilt a straight
// wrist (wrist.mjs).
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { twitch, wrong } from './gait-check.mjs';
import { world } from './legs.mjs';
import { hung, stroll } from './stroll.mjs';
import { WALKERS } from './stroll-forms.mjs';
import { bearing as facing, near, unfold, wrists } from './wrist.mjs';

/** Metres a second of whoever wears that body, in the measure of its model. */
function pace(art) {
  const units = readFileSync('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n');
  const u = units.map((l) => JSON.parse(l)).find((one) => one.art === art);
  return u.speed / u.scale[0];
}
/** The way of one round and the footfalls of every body baked here that has a walk of stroll.mjs, for gait.mjs. */
export const rounds = {};
const LOOPS = /^(Idle|Walk)$/;
/** How far a correction spreads, in poses. */
const SPREAD = { loop: 1.6, act: 1.1 };
/** No joint of an idle body turns further from one pose to the next than so many times its usual step, and degrees. */
const CALM = { times: 2.4, least: 4 };

/** Every joint, and whatever carries the skeleton: some clips move the body by a node above it. */
const bones = (m) => {
  const out = [];
  const carries = (b) => b !== m.scene && b.children.some((c) => c.isBone || carries(c));
  m.scene.traverse((b) => {
    if (b.matrixAutoUpdate && (b.isBone || carries(b))) out.push(b);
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
function spread(bare, fitted, loop, list) {
  const n = bare.length;
  const weights = kernel(loop ? SPREAD.loop : SPREAD.act);
  const out = fitted.map((pose) => pose.map((b) => ({ ...b })));
  for (let k = 0; k < bare[0].length; k++) {
    // What carries the skeleton puts the soles on the ground, pose by pose.
    if (!list[k].isBone) continue;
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
/** Every joint that carries one touching the ground. Smoothed on their own they would let the soles slide. */
function bearing(m, list, poses) {
  const high = poses.map((pose) => {
    write(m, list, pose);
    return list.map((b) => world(b).y);
  });
  const all = high.flatMap((row) => row.filter((_, k) => list[k].isBone));
  const [low, top] = [Math.min(...all), Math.max(...all)];
  const out = new Set(list.filter((b) => !b.isBone));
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
function loop(m, list, name, poses) {
  const n = poses.length;
  calm(m, list, poses);
  const how = name === 'Walk' && WALKERS[m.owner];
  if (how)
    rounds[m.owner] = stroll(list, poses, how, pace(m.owner), {
      read: () => read(list),
      write: (pose) => write(m, list, pose),
      meshes: m.parts,
    });
  poses[n - 1] = poses[0].map((b) => ({ ...b }));
  if (name === 'Idle') soothe(m, list, poses);
  const fault = wrong(
    name,
    list.map((b) => b.name),
    places(m, list, poses),
  );
  if (fault) throw Error(`${m.owner ?? m.scene.name}: ${name} ${fault}`);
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
/** The hand on the hilt, pose by pose: the weapon goes with it while the body stands or walks. */
function straighten(m, list, poses, hand, round) {
  for (const pose of poses) {
    write(m, list, pose);
    unfold(hand, round ? 1 : near(hand, hand.rest));
    for (const [k, b] of read(list).entries()) Object.assign(pose[k], b);
  }
}
/** The cloth before the legs in the poses of a stance or a move. The walk has its own. */
function drape(m, list, poses, still) {
  for (const pose of poses) {
    write(m, list, pose);
    hung(list, WALKERS[m.owner], still);
    for (const [k, b] of read(list).entries()) Object.assign(pose[k], b);
  }
}
/** The hand on the hilt all along, and a move that begins and ends in the stance. */
function finish(m, list, { name, bare, poses, round, hand, stance }) {
  if (hand) {
    write(m, list, poses[0]);
    hand.rest ??= facing(hand);
    straighten(m, list, poses, hand, round);
  }
  if (!round && stance && !/^(Die|Death)$/.test(name)) meet(bare, poses, stance);
}
function settle(m, clips, play) {
  const list = bones(m);
  const hand = wrists(m);
  const [bare, fitted] = [[], []];
  play((i) => {
    bare[i] = read(list);
  }, true);
  play((i) => {
    fitted[i] = read(list);
  }, false);
  const out = [];
  let stance;
  const still = new Map();
  // The stance first: the moves lean on it.
  const order = [...clips].sort((a, b) => (b.name === 'Idle') - (a.name === 'Idle'));
  for (const { name, start, frames } of order) {
    const round = LOOPS.test(name);
    const cut = (all) => all.slice(start, start + frames);
    const poses = frames < 3 ? cut(fitted) : spread(cut(bare), cut(fitted), round, list);
    if (round) loop(m, list, name, poses);
    if (WALKERS[m.owner]?.drape && !/^(Walk|Die|Death)$/.test(name)) drape(m, list, poses, still);
    finish(m, list, { name, bare: cut(bare), poses, round, hand, stance });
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
