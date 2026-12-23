// The court's water on the ground: the guard's fan, and the empress's eddy, walls, fallen veil, backflow and whale.
// Every edge the view draws as a warning is the edge used here.
import { hypot } from '@wc3dev/core';
import { beat, courtClip, TIDE, WHALE, whaleAt } from '../data/tide.ts';
import { drag, type Foe, firm, foesNear, shove, slow } from '../units/foes.ts';
import { type Cast, splash } from './court.ts';
import { hurt, stun } from './foes.ts';

/** Place of a foe in a cast's own axes: ahead and to the right. */
function local(c: Cast, q: { x: number; z: number }): [number, number] {
  const [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const [dx, dz] = [q.x - c.x, q.z - c.z];
  return [dx * s + dz * k, -dx * k + dz * s];
}
const once = (c: Cast, list: Foe[], what: (q: Foe) => void): void => {
  for (const q of list)
    if (!c.struck.has(q.key)) {
      c.struck.add(q.key);
      what(q);
    }
};
function finish(c: Cast): void {
  if (c.end < 0) c.end = c.t;
}

const SLAM_AT = beat('T1', 'Slam');
export function slamStep(c: Cast): void {
  const S = TIDE.slam;
  const age = c.t - SLAM_AT;
  if (age < 0 || c.end >= 0) return;
  const [ux, uz] = [Math.sin(c.yaw), Math.cos(c.yaw)];
  if (!c.stage) {
    c.stage = 1;
    c.loose = true;
    splash('boom', c.by, c.x + ux * S.ahead, 0.2, c.z + uz * S.ahead, S.core * 1.4, c.yaw);
    once(c, foesNear(c.f, c.x + ux * S.ahead, c.z + uz * S.ahead, S.core), (q) => {
      hurt(c.by, q, S.dmg);
      stun(c.by, q, S.stun);
      shove(q.key, ux, uz, S.push * 0.5);
    });
  }
  const front = S.ahead + age * S.speed;
  once(
    c,
    foesNear(c.f, c.x, c.z, Math.min(front, S.ahead + S.length)).filter((q) => {
      const [a, b] = local(c, q);
      return a > 1 && Math.abs(Math.atan2(b, a)) <= S.fan;
    }),
    (q) => {
      const d = Math.max(0.1, hypot(q.x - c.x, q.z - c.z));
      hurt(c.by, q, S.wave);
      stun(c.by, q, S.stun);
      shove(q.key, (q.x - c.x) / d, (q.z - c.z) / d, S.push);
    },
  );
  if (front > S.ahead + S.length) finish(c);
}

const PULLS = courtClip('QE', 'Eddy').hits ?? [];
/** One pull, or the last one that shuts the eddy (true). */
function heave(c: Cast): boolean {
  const E = TIDE.eddy;
  c.stage++;
  c.struck.clear();
  const last = c.stage === PULLS.length;
  for (const q of foesNear(c.f, c.x, c.z, last ? E.r * 0.6 : E.r)) {
    hurt(c.by, q, last ? E.shut : E.dmg);
    if (last) stun(c.by, q, E.stun);
    else slow(q.key, 0.9, E.slow);
  }
  splash(last ? 'boom' : 'ring', c.by, c.x, 0.2, c.z, last ? 3.4 : E.r);
  c.loose = true;
  if (last) finish(c);
  return last;
}
export function eddyStep(c: Cast, dt: number): void {
  const E = TIDE.eddy;
  if (c.end >= 0) return;
  if (c.t >= PULLS[c.stage] && heave(c)) return;
  const since = c.stage ? c.t - PULLS[c.stage - 1] : 9;
  if (since > E.time) return;
  for (const q of foesNear(c.f, c.x, c.z, E.r)) {
    const d = hypot(q.x - c.x, q.z - c.z);
    if (d < E.core || firm(q.key)) continue;
    // in, and a little round: the eddy turns
    const [ux, uz] = [(c.x - q.x) / d, (c.z - q.z) / d];
    const speed = Math.min(E.pull * (1 - since / E.time) + 2, (d - E.core * 0.6) / dt);
    drag(q.key, ux * 0.92 - uz * 0.39, uz * 0.92 + ux * 0.39, speed, dt);
  }
}

const CLAP = beat('QE', 'Walls');
/** How far each wall still stands from the middle at second `t` (m). */
export function wallAt(t: number): number {
  const { from, half } = TIDE.walls;
  const u = Math.min(1, Math.max(0, (t - from) / (CLAP - from)));
  return half * (1 - u * u);
}
export function wallsStep(c: Cast): void {
  const W = TIDE.walls;
  if (c.end >= 0 || c.t < W.from) return;
  c.loose = true;
  const gap = wallAt(c.t);
  const [rx, rz] = [-Math.cos(c.yaw), Math.sin(c.yaw)];
  const inside = foesNear(c.f, c.x, c.z, W.length / 2 + W.half).filter((q) => {
    const [a, b] = local(c, q);
    return Math.abs(a) <= W.length / 2 + q.r && Math.abs(b) <= W.half + q.r;
  });
  for (const q of inside) {
    const b = local(c, q)[1];
    const over = Math.abs(b) - gap;
    if (over > 0) shove(q.key, -Math.sign(b) * rx, -Math.sign(b) * rz, Math.min(over, 3));
  }
  if (c.t < CLAP) return;
  once(c, inside, (q) => {
    hurt(c.by, q, W.dmg);
    stun(c.by, q, W.stun);
  });
  splash('boom', c.by, c.x, 0.4, c.z, 4, c.yaw);
  finish(c);
}

/** What is left of her veil comes down round her and washes everybody off. */
export function spillStep(c: Cast): void {
  const V = TIDE.veil;
  if (c.end >= 0 || c.t < 0.28) return;
  for (const q of foesNear(c.f, c.x, c.z, V.r)) {
    const d = Math.max(0.1, hypot(q.x - c.x, q.z - c.z));
    hurt(c.by, q, V.dmg);
    shove(q.key, (q.x - c.x) / d, (q.z - c.z) / d, V.push);
  }
  splash('ring', c.by, c.x, 0.2, c.z, V.r);
  finish(c);
}
/** A full tide mark empties: in, then up. Its own wounds are quiet, so it can never start another. */
export function backflowStep(c: Cast, dt: number): void {
  const C = TIDE.crown;
  if (c.end >= 0) return;
  const list = foesNear(c.f, c.x, c.z, C.r);
  if (c.t < 0.3) {
    for (const q of list) {
      const d = hypot(q.x - c.x, q.z - c.z);
      if (d > 0.4) drag(q.key, (c.x - q.x) / d, (c.z - q.z) / d, C.pull / 0.3, dt);
    }
    return;
  }
  for (const q of list) hurt(c.by, q, C.dmg, true);
  splash('boom', c.by, c.x, 0.3, c.z, 2);
  finish(c);
}

const LOCK = beat('QE', 'Ultimate', 0);
const whale = { along: 0, up: 0, pitch: 0 };
/** The lane starts at the cast's own place, the trench. Suction towards the mouth, the gulp as the jaws pass, the tail
 *  over the near half: each strikes a foe once. */
export function depthsStep(c: Cast, dt: number): void {
  const D = TIDE.depths;
  const w = c.t - LOCK;
  if (w < 0 || c.end >= 0) return;
  c.loose = true;
  whaleAt(w, whale);
  const lane = (near: number, far: number, half: number): Foe[] =>
    foesNear(c.f, c.x + Math.sin(c.yaw) * 12, c.z + Math.cos(c.yaw) * 12, 17).filter((q) => {
      const [a, b] = local(c, q);
      return a >= near - q.r && a <= far + q.r && Math.abs(b) <= half + q.r;
    });
  if (w > 0.8 && w < WHALE.lunge) inhale(c, lane(D.from, D.to, D.half), dt);
  if (w >= WHALE.lunge && c.stage < 2) {
    const jaws = whale.along + WHALE.nose * Math.cos(whale.pitch);
    once(c, lane(D.from, Math.min(D.to, w >= WHALE.bite ? D.to : jaws), D.half), (q) => {
      const b = local(c, q)[1];
      hurt(c.by, q, D.gulp);
      stun(c.by, q, D.stun);
      const side = b < 0 ? -1 : 1;
      shove(
        q.key,
        Math.sin(c.yaw) * 0.6 - Math.cos(c.yaw) * side * 0.8,
        Math.cos(c.yaw) * 0.6 + Math.sin(c.yaw) * side * 0.8,
        D.push,
      );
    });
    if (w >= WHALE.bite) {
      c.stage = 2;
      c.struck.clear();
      splash('boom', c.by, c.x + Math.sin(c.yaw) * 20, 0.5, c.z + Math.cos(c.yaw) * 20, 7, c.yaw);
    }
  }
  if (w < WHALE.slap) return;
  const [x, z] = [c.x + Math.sin(c.yaw) * D.slapAt, c.z + Math.cos(c.yaw) * D.slapAt];
  once(c, foesNear(c.f, x, z, D.slapR), (q) => {
    hurt(c.by, q, D.slap);
    stun(c.by, q, D.stun);
  });
  splash('boom', c.by, x, 0.4, z, 6, c.yaw);
  finish(c);
}
function inhale(c: Cast, list: Foe[], dt: number): void {
  for (const q of list) {
    const [a, b] = local(c, q);
    const d = hypot(a - 5, b);
    if (d < 1.2 || firm(q.key)) continue;
    const [fa, fb] = [(5 - a) / d, -b / d];
    const [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)];
    drag(q.key, fa * s - fb * k, fa * k + fb * s, TIDE.depths.pull, dt);
  }
}
