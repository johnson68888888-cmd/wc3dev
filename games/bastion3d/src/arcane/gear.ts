// What floats beside the court and moves by itself: the star goddess's codex, the archon's slab, the nun's scroll,
// the empress's sun disc. Each follows its place softly, and a move may take it elsewhere.

import { lerpAngle } from '@wc3dev/core';
import { beatOf, mageClip } from '../data/arcane.ts';
import { BLACK_SUN, SUNDISC } from '../data/arcane-lord.ts';
import { groundY } from '../world/heights.ts';
import type { Loom, Ware } from './loom.ts';
import type { Mage } from './mage.ts';
import { ghostly, type MageBody, unseen } from './mage-view.ts';
import { REALM } from './realm.ts';
import { easedTo, HUES, partWay, span, streamer } from './spells.ts';

interface Seat {
  at: readonly number[];
  yaw: number;
  pitch: number;
  roll: number;
  size: number;
  heat: number;
  /** How hard it holds to its place: 1 at once. */
  tight: number;
  /** The slab's way round: 0 at his back, 1 before him. */
  way?: number;
}
const WHAT: Partial<Record<Mage['id'], Ware>> = { S03A: 'W02', E03R: 'W05', U06: 'W10', S07: 'W11' };
const places = new WeakMap<Mage, Seat>();
/** Where its floating piece is, if it has one out. */
export function floatAt(m: Mage): [number, number, number] | undefined {
  const s = places.get(m);
  return s && [s.at[0], s.at[1], s.at[2]];
}
const bob = (t: number, k: number): number => Math.sin(t * 1.7 + k) * 0.09;

/** It stands upright at her left, its cover to whoever she faces, farther out than her arms and sleeves ever reach; as
 *  she casts it rises a little and burns. */
function codex(m: Mage, t: number, now: number): Seat {
  const { hits, seconds } = mageClip(m.id, m.clip);
  const cast = hits ? easedTo(t, 0, 0.3) * (1 - easedTo(t, seconds - 0.5, seconds)) : 0;
  return {
    at: m.spot(0.2, 4 + 0.35 * cast + bob(now, 0), -2.6),
    yaw: m.yaw + 0.16 * Math.sin(now * 0.6),
    pitch: 1.36 + 0.06 * Math.sin(now * 0.9),
    roll: 0,
    size: m.clip === 'Arise' ? 0.62 * easedTo(t, 0.55, 0.95) : 0.62,
    heat: 0.5 + 1.5 * cast,
    tight: 0.3,
  };
}
/** Seconds of each move the slab stands before him, and how far and how large. */
const FRONT: Readonly<Record<string, readonly [from: number, until: number, ahead: number, size: number]>> = {
  Law: [0.12, 1.8, 1.9, 1.5],
  Charge: [0.05, 1.6, 1.55, 1.45],
  Ultimate: [0.2, 2.7, 2.6, 1.7],
};
/** It hangs at his back, clear of his arms, and goes over his head to stand before him when he braces. */
function slab(m: Mage, t: number, now: number, dt: number): Seat {
  const [from, until, ahead, size] = FRONT[m.clip] ?? [9, 9, 1.8, 1.45];
  const out = t > from && t < until;
  const was = places.get(m)?.way ?? 0;
  const way = Math.min(1, Math.max(0, was + (out ? dt / 0.26 : -dt / 0.5)));
  const u = way * way * (3 - 2 * way);
  const over = Math.sin(Math.PI * u) ** 0.75 * 2.5;
  return {
    at: m.spot(-1.3 + (ahead + 1.3) * u, 2.25 - 0.5 * u + over + bob(now, 2) * (1 - u), 0),
    yaw: m.yaw + Math.PI * (1 - u),
    pitch: 0,
    roll: 0,
    size: 1.1 + (size - 1.1) * u,
    heat: 0.6 + 1.3 * u,
    tight: 0.45 + 0.4 * u,
    way,
  };
}
function scroll(m: Mage, b: MageBody, _t: number, now: number): Seat {
  const at = partWay(b.at('HandR'), b.at('HandL'), 0.5);
  at[1] += 0.16 + bob(now, 4) * 0.4;
  const sung = m.clip === 'Skill' || m.clip === 'Attack';
  return { at, yaw: m.yaw, pitch: 0.5, roll: 0, size: sung ? 1.15 : 0.95, heat: sung ? 1.7 : 0.3, tight: 0.5 };
}
function disc(l: Loom, m: Mage, t: number, now: number): Seat {
  const home: Seat = {
    at: m.spot(-0.75, 4.75 + bob(now, 1), 1.35),
    yaw: m.yaw,
    pitch: 0,
    roll: now * 0.35,
    size: 0.62,
    heat: 0.4,
    tight: 0.2,
  };
  if (m.clip === 'Attack') return thrown(l, m, t, now, home);
  if (m.clip === 'Ultimate') return crown(m, t, home);
  if (unseen(m, t)) return { ...home, size: 0, tight: 0.5 };
  if (m.clip === 'Arise') return { ...home, size: 0.62 * easedTo(t, 0.8, 1.1), heat: 2.4 };
  return home;
}
/** Out along her line and back again, flat and spinning. */
function thrown(l: Loom, m: Mage, t: number, now: number, home: Seat): Seat {
  const hit = beatOf('S07', 'Attack');
  const u = span(t, hit - 0.06, hit + 0.72);
  if (u <= 0 || u >= 1) return { ...home, heat: u ? 0.8 : 0.4 + 3 * t, tight: 0.35 };
  const far = SUNDISC.far * Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.8;
  const at = m.spot(far, 1.35, Math.sin(Math.PI * 2 * u) * 0.9);
  const line = m.spot(SUNDISC.far + 0.5, 0.14, 0);
  streamer((k) => partWay(m.spot(1, 0.14, 0), line, k), 8, 0.09, HUES.sun, 0.8 * (1 - u), true);
  streamer((k) => m.spot(Math.max(0.6, far - (1 - k) * 4.2 * (u < 0.5 ? 1 : -1)), 1.35, 0), 10, 1.3, HUES.sun, 0.75);
  l.storm.glow(...at, 3, HUES.sun, 0.5);
  return {
    at,
    yaw: m.yaw,
    pitch: Math.PI / 2,
    roll: now * 22,
    size: 0.75 + 0.4 * Math.sin(Math.PI * u),
    heat: 2.6,
    tight: 1,
  };
}
/** It leaves her shoulder for the middle of the field, and the black sun grows out of it; afterwards it is with her
 *  again. */
function crown(m: Mage, t: number, home: Seat): Seat {
  const { x, z } = m.aim;
  const up = easedTo(t, 0.1, BLACK_SUN.lift);
  if (t > BLACK_SUN.land)
    return { ...home, size: 0.62 * easedTo(t, BLACK_SUN.land + 0.8, BLACK_SUN.land + 1.3), tight: 1 };
  const at = partWay(home.at, [x, groundY(x, z) + sunHeight(t), z], up);
  const k = up;
  return {
    at,
    yaw: m.yaw + t * 0.5,
    pitch: (Math.PI / 2) * k,
    roll: t * (1 + 2 * k),
    size: (0.62 + 1.6 * k) * (1 - easedTo(t, 0.75, 1.15)),
    heat: 0.5 + 2.4 * k,
    tight: 1,
  };
}
/** Metres over the ground of the black sun's middle at second `t` of her great move. */
export function sunHeight(t: number): number {
  const { snap, drops, land } = BLACK_SUN;
  const hang = 9.5 + 1.6 * easedTo(t, 0.6, snap);
  const u = span(t, drops, land);
  return hang + (1.1 - hang) * u * u * u;
}
export function drawGear(l: Loom, m: Mage, b: MageBody, t: number, dt: number): void {
  const id = WHAT[m.id];
  if (!id || m.down) {
    places.delete(m);
    return;
  }
  const now = l.time;
  let want: Seat;
  if (id === 'W02') want = codex(m, t, now);
  else if (id === 'W05') want = slab(m, t, now, dt);
  else if (id === 'W10') want = scroll(m, b, t, now);
  else want = disc(l, m, t, now);
  const was = places.get(m);
  // it keeps up at the same pace whatever the frame rate
  const u = want.tight >= 1 ? 1 : 1 - (1 - want.tight) ** (dt * 60);
  const far = !was || Math.hypot(was.at[0] - want.at[0], was.at[2] - want.at[2]) > 9;
  const s = far
    ? want
    : {
        ...want,
        at: partWay(was.at, want.at, u),
        yaw: id === 'W05' ? lerpAngle(was.yaw, want.yaw, u) : want.yaw,
        pitch: was.pitch + (want.pitch - was.pitch) * u,
        size: was.size + (want.size - was.size) * u,
      };
  places.set(m, s);
  const share = m.clip === 'Change' && id === 'W02' ? 1 - span(t, 0.6, 1.1) : 1;
  const pool = m.ghost && id === 'W05' ? l.shade : l.wares[id];
  pool.put(s.at, s.yaw, s.pitch, s.roll, s.size * share * ghostly(m, REALM.time), s.heat);
}
