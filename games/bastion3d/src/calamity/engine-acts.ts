// What the runaway god-body's moves do when they land, and which of them he picks. Every wave counts a victim once.
import {
  CHARGE_THRICE,
  ENGINE,
  type EngineMove,
  engineClip,
  FURY,
  GRIP,
  HEARTBEATS,
  PLATES_OFF,
  passAt,
  RECOIL,
  SPIKES,
} from '../data/calamity-engine.ts';
import { after, deed, omen } from './arena.ts';
import type { Calamity } from './calamity.ts';
import { floorY } from './lens.ts';
import { alivePrey, dragPrey, holdPrey, mangle, type Prey, preyNear, thickOf, throwPrey, tossPrey } from './prey.ts';
import { inStrip } from './strip.ts';

/** What the acts need of him. */
export interface Raging extends Pick<Calamity, keyof Calamity> {
  grip: number;
  both: boolean;
  readonly struck: Set<number>;
  run: number;
  readonly gap: number;
  push(ahead: number): void;
}
const { dmg: D } = ENGINE;
const away = (p: Prey, x: number, z: number): [number, number] => {
  const d = Math.hypot(p.x - x, p.z - z) || 1;
  return [(p.x - x) / d, (p.z - z) / d];
};
interface Strip {
  from: number;
  to: number;
  half: number;
}
const inLane = (m: Raging, { from, to, half }: Strip): Prey[] =>
  preyNear(m.x, m.z, to + 2).filter((p) => inStrip(p, m.x, m.z, m.yaw, from, to, half));

function fury(m: Raging, k: number): void {
  const [x, y, z] = m.spot(engineClip('Fury').at?.[k] ?? [9, 0, 0]);
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  if (k === 0) {
    omen('jab', x, y + floorY(x, z), z, m.yaw, 1);
    for (const p of inLane(m, FURY.jab)) {
      throwPrey(p, s, c, FURY.jab.push);
      tossPrey(p, 0.8);
      mangle(p, D * FURY.jab.share);
    }
  } else if (k === 1) {
    omen('upheave', m.x, floorY(m.x, m.z), m.z, m.yaw, 1);
    for (const p of inLane(m, FURY.rip)) {
      tossPrey(p, FURY.rip.toss);
      mangle(p, D * FURY.rip.share);
    }
  } else {
    omen('hammer', x, floorY(x, z), z, m.yaw, 1);
    for (const p of preyNear(x, z, FURY.slam.r)) {
      tossPrey(p, FURY.slam.toss);
      throwPrey(p, ...away(p, x, z), 1.6);
      mangle(p, D * FURY.slam.share);
    }
  }
}
/** Where the spikes stand round (x, z). */
export const spikeSpots = (x: number, z: number, yaw: number): [number, number][] =>
  [0, 1, 2].map((i) => {
    const turn = yaw + Math.PI + (i * Math.PI * 2) / 3;
    return [x + Math.sin(turn) * SPIKES.r, z + Math.cos(turn) * SPIKES.r];
  });
function spikes(m: Raging, k: number): void {
  const { x, z } = m.aim;
  if (k) {
    omen('noose', x, floorY(x, z), z, m.yaw, 1);
    for (const p of preyNear(x, z, SPIKES.r * 0.94)) {
      dragPrey(p, x, z, 2.5, 1);
      tossPrey(p, SPIKES.toss);
      mangle(p, D * SPIKES.crush);
    }
    return;
  }
  const from = m.spot(engineClip('Spikes').at?.[0] ?? [6, 10, 3]);
  m.own(omen('spikes', x, floorY(x, z), z, m.yaw, 1, [from[0], from[1] + floorY(from[0], from[2]), from[2], m.gap]));
  for (const [i, [px, pz]] of spikeSpots(x, z, m.yaw).entries())
    after(m, SPIKES.flight + i * 0.035, spikeLands, px, pz, i === 2 ? [x, z] : undefined);
}
/** With the last of them the sinews shut in whoever stands between them, round `middle`. */
const spikeLands = deed('spike-lands', (_m: Raging, x: number, z: number, middle?: [number, number]) => {
  for (const p of preyNear(x, z, SPIKES.bite)) mangle(p, D * SPIKES.share);
  if (middle) for (const p of preyNear(...middle, SPIKES.r)) holdPrey(p, SPIKES.hold);
});
/** Turns him for pass `k` and measures how far it goes. */
function dash(m: Raging, k: number): void {
  const { mark } = m;
  const to = mark && alivePrey(mark) ? thickOf(mark) : m.aim;
  const [dx, dz] = [to.x - m.x, to.z - m.z];
  m.yaw = Math.atan2(dx, dz) + CHARGE_THRICE.askew[k];
  m.run = Math.min(CHARGE_THRICE.most, Math.max(CHARGE_THRICE.least, Math.hypot(dx, dz) + CHARGE_THRICE.past));
  m.struck.clear();
  const [a, b] = CHARGE_THRICE.passes[k];
  m.own(omen('dash', m.x, floorY(m.x, m.z), m.z, m.yaw, k + 1, [m.run, (b - a) / m.rate]));
}
/** `k`: the pass now going on, `u`..`v` of its way in this step. */
function ramOn(m: Raging, k: number, step: number): void {
  m.push(step);
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  for (const p of preyNear(m.x, m.z, step + CHARGE_THRICE.half + 3)) {
    if (m.struck.has(p.key) || !inStrip(p, m.x, m.z, m.yaw, -step - 1.5, 2.5, CHARGE_THRICE.half)) continue;
    m.struck.add(p.key);
    const side = (p.x - m.x) * c - (p.z - m.z) * s > 0 ? 1 : -1;
    throwPrey(p, s * 0.5 + c * side, c * 0.5 - s * side, CHARGE_THRICE.push);
    tossPrey(p, 2.6);
    mangle(p, D * CHARGE_THRICE.shares[k]);
  }
}
function swing(m: Raging): void {
  const at = m.spot([1, 0, -4.4]);
  omen('dig', at[0], floorY(at[0], at[2]), at[2], m.yaw, 1);
  for (const p of preyNear(m.x, m.z, CHARGE_THRICE.swing)) {
    throwPrey(p, ...away(p, m.x, m.z), 1.6);
    mangle(p, D * CHARGE_THRICE.lash);
  }
}
/** Between two passes he comes round his claw, and past the way he came. */
function ram(m: Raging, was: number, dt: number): void {
  const step = dt * m.rate;
  for (const [k, [a, b]] of CHARGE_THRICE.passes.entries()) {
    if (was < a && m.t >= a) dash(m, k);
    if (was < b && m.t >= b) swing(m);
    const spans = Math.min(m.t, b) - Math.max(was, a);
    if (spans > 0) ramOn(m, k, (m.run * spans) / (b - a));
    const next = CHARGE_THRICE.passes[k + 1]?.[0];
    if (next && passAt(m.t) < 0 && m.t > b && m.t < next) m.yaw += (Math.PI * 0.94 * step) / (next - b);
  }
}
function overload(m: Raging, k: number): void {
  const y = floorY(m.x, m.z);
  if (!k) m.own(omen('blowoff', m.x, y, m.z, m.yaw, PLATES_OFF.r, [m.gap]));
  else omen('homing', m.x, y, m.z, m.yaw, 1);
  for (const p of preyNear(m.x, m.z, PLATES_OFF.r)) {
    if (k) dragPrey(p, m.x, m.z, 2, 1);
    else throwPrey(p, ...away(p, m.x, m.z), PLATES_OFF.push);
    tossPrey(p, k ? 1 : 1.6);
    mangle(p, D * (k ? PLATES_OFF.home : PLATES_OFF.share));
  }
}
/** Out of the lane to the nearer side, and up. */
function heave(p: Prey, x: number, z: number, yaw: number, by: number): void {
  const side = (p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw) > 0 ? 1 : -1;
  throwPrey(p, Math.cos(yaw) * side, -Math.sin(yaw) * side, by);
  tossPrey(p, HEARTBEATS.toss);
}
type Lane = { x: number; z: number; yaw: number; share: number; back: boolean; struck: Set<number> };
/** One stretch of the lane, from `near` on; each is struck once. */
function stretch({ x, z, yaw, share, back, struck }: Lane, near: number, long: number): void {
  for (const p of preyNear(x, z, HEARTBEATS.to + 2)) {
    if (struck.has(p.key) || !inStrip(p, x, z, yaw, near, near + long, HEARTBEATS.half)) continue;
    struck.add(p.key);
    heave(p, x, z, yaw, back ? 1 : 2.4);
    mangle(p, D * (p.kind === 'wall' && !back ? HEARTBEATS.wall : share));
  }
}
/** What stands in the lane is struck as the shell, or the blast coming back, gets there. */
function plough(m: Raging, share: number, over: number, back: boolean): void {
  const lane: Lane = { x: m.x, z: m.z, yaw: m.yaw, share, back, struck: new Set() };
  const parts = 8;
  const long = (HEARTBEATS.to - HEARTBEATS.from) / parts;
  for (let i = 0; i < parts; i++)
    after(m, (over * (i + 0.5)) / parts, ploughOn, lane, HEARTBEATS.from + long * (back ? parts - 1 - i : i), long);
}
const ploughOn = deed('beats-plough', (_m: Raging, lane: Lane, near: number, long: number) =>
  stretch(lane, near, long),
);
function beats(m: Raging, k: number): void {
  const [x, y, z] = [m.x, floorY(m.x, m.z), m.z];
  if (k < 2) {
    m.own(omen(k ? 'lane' : 'throb', x, y, z, m.yaw, 1));
    for (const p of preyNear(...ahead(m, 9), HEARTBEATS.r)) {
      tossPrey(p, HEARTBEATS.jolt);
      if (!k) holdPrey(p, HEARTBEATS.daze);
    }
  } else if (k === 2) {
    omen('slug', x, y, z, m.yaw, 1);
    plough(m, HEARTBEATS.share, HEARTBEATS.flight, false);
  } else {
    // he has been thrown back meanwhile; the lane has not
    m.push(RECOIL.far);
    omen('echo', m.x, floorY(m.x, m.z), m.z, m.yaw, 1);
    plough(m, HEARTBEATS.echo, HEARTBEATS.back, true);
    m.push(-RECOIL.far);
  }
}
const ahead = (m: Raging, d: number): [number, number] => {
  const [x, , z] = m.spot([d, 0, 0]);
  return [x, z];
};
const mark = (m: Raging, kind: 'stamp' | 'hammer', p: readonly number[], size: number): void => {
  const [x, , z] = m.spot(p);
  omen(kind, x, floorY(x, z), z, m.yaw, size);
};
function birth(m: Raging, k: number): void {
  const [x, y, z] = m.spot(engineClip('Birth').at?.[k] ?? [0, 0, 0]);
  if (k === 3) omen('rearmed', x, y, z, m.yaw, 1);
  else if (k === 4) mark(m, 'hammer', [6.7, 0, 0], 1.7);
  else if (k === 5) omen('uproar', m.x, floorY(m.x, m.z), m.z, m.yaw, 1);
}
const LANDS: Readonly<Record<string, (m: Raging, k: number) => void>> = {
  Fury: fury,
  Spikes: spikes,
  Overload: overload,
  Beats: beats,
  Birth: birth,
};
export const landWrath = (m: Raging, k: number): void => LANDS[m.clip]?.(m, k);

const crossed = (m: Raging, was: number, at: number): boolean => was < at && m.t >= at;
export function duringWrath(m: Raging, was: number, dt: number): void {
  if (m.clip === 'Ram') ram(m, was, dt);
  if (m.clip === 'Beats') {
    if (crossed(m, was, 0.42)) for (const side of [2.6, -3]) mark(m, 'stamp', [2, 0, side], 1.6);
    const spans = Math.min(m.t, RECOIL.from + RECOIL.over) - Math.max(was, RECOIL.from);
    if (spans > 0) m.push((-RECOIL.far * spans) / RECOIL.over);
    if (crossed(m, was, 2.74)) mark(m, 'stamp', [3, 0, 2], 2);
  }
  if (m.clip !== 'Death') return;
  if (crossed(m, was, 1.55)) mark(m, 'stamp', [0, 0, 2.6], 1.6);
  if (crossed(m, was, 3.45)) mark(m, 'hammer', [6, 0, 0], 1.1);
}
const WORTH = { man: 1, hero: 3, giant: 3, wall: 0.6 } as const;
const worth = (list: Prey[]): number => list.reduce((n, p) => n + WORTH[p.kind], 0);

/** The best of what is ready, by whom it would catch. A full grip is kept for a skill, not for a punch. */
export function chooseWrath(m: Raging, foe: Prey): EngineMove | undefined {
  const d = m.distance(foe);
  const can = (move: EngineMove) => m.waits(move) <= 0;
  if (can('Overload') && worth(preyNear(m.x, m.z, PLATES_OFF.r * 0.8)) >= 4) return 'Overload';
  if (Math.abs(m.bearing(foe)) > 0.4) return undefined;
  const crowd = worth(preyNear(foe.x, foe.z, 9));
  if (can('Beats') && d > 6 && d < HEARTBEATS.to * 0.7 && crowd >= 5) return 'Beats';
  if (can('Spikes') && d > SPIKES.near * 0.7 && d < SPIKES.far && (crowd >= 3 || m.grip >= GRIP.full)) return 'Spikes';
  if (can('Ram') && d > 9 && d < CHARGE_THRICE.most) return 'Ram';
  return d < FURY.reach ? 'Fury' : undefined;
}
