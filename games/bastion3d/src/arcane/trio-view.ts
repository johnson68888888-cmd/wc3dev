// Who she was, on screen: two shapes of night behind the empress and to either side. They drift after her; when one of
// them strikes she comes forward and is herself for a moment, then sinks back into shadow.
import { lerpAngle } from '@wc3dev/core';
import * as T from 'three/webgpu';
import { type LordId, mageClip } from '../data/arcane.ts';
import { BLACK_SUN } from '../data/arcane-lord.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { groundY } from '../world/heights.ts';
import { sunHeight } from './gear.ts';
import type { Loom } from './loom.ts';
import type { Mage } from './mage.ts';
import { MageBody, unseen } from './mage-view.ts';
import type { Glow } from './shadow-coat.ts';
import { easedTo, HUES, partWay, span, starburst, streamer } from './spells.ts';
import { phantomAt, type Side, TRIOS } from './trio.ts';

interface Shape {
  readonly body: MageBody;
  readonly side: Side;
  readonly tint: Tint;
  readonly smoke: Tint;
  at?: readonly number[];
  yaw: number;
  here: number;
}
const LAPS = Math.PI * 2;
/** Seconds of the running answer of `side`, and how much she is herself. */
function answering(who: number, side: Side, id: LordId, now: number): { t: number; real: number } | undefined {
  const { seconds, hits } = mageClip(id, 'Attack');
  const hit = hits?.[0] ?? 0.4;
  for (const b of TRIOS.get(who)?.beats ?? []) {
    const t = now - b.at + hit;
    if (b.side === side && t >= 0 && t < seconds)
      return { t, real: easedTo(t, hit - 0.2, hit - 0.03) * (1 - easedTo(t, hit + 0.3, hit + 0.75)) };
  }
  return;
}
/** Her light runs up into the black sun until it is let go. */
function feedSun(l: Loom, s: Shape, m: Mage, now: number): void {
  const on = easedTo(m.t, 0.7, 1.2) * (1 - easedTo(m.t, BLACK_SUN.snap, BLACK_SUN.snap + 0.12));
  const { at } = s;
  if (on < 0.02 || !at) return;
  const { x, z } = m.aim;
  const heart = [x, groundY(x, z) + sunHeight(m.t), z];
  for (let k = 0; k < 3; k++) {
    const way = (u: number): number[] => {
      const p = partWay([at[0], at[1] + 3.4, at[2]], heart, u);
      const turn = u * 7 - now * 5 + (k * LAPS) / 3;
      const r = 0.9 * Math.sin(Math.PI * u);
      return [p[0] + Math.cos(turn) * r, p[1] + Math.sin(turn) * r, p[2] + Math.sin(turn) * r * 0.6];
    };
    streamer(way, 26, 0.2, s.tint, 0.9 * on, true);
    for (let i = 0; i < 3; i++) l.glint(way((now * 1.3 + i / 3 + k * 0.11) % 1), 0.7, s.tint, 1.6 * on);
  }
}
export class Phantoms {
  readonly group = new T.Group();
  private readonly shapes: Shape[];

  constructor() {
    const make = (id: LordId, side: Side, tint: Tint, smoke: Tint, glow: Glow): Shape => {
      const body = new MageBody(id, true, glow);
      body.root.position.y = -60;
      return { body, side, tint, smoke, yaw: 0, here: 0 };
    };
    this.shapes = [
      make('F1', 1, HUES.arcane, [0.09, 0.05, 0.2], [0.62, 0.3, 1.5]),
      make('S03A', -1, HUES.ink, [0.04, 0.09, 0.22], [0.12, 0.48, 1.5]),
    ];
    for (const { body } of this.shapes) this.group.add(body.root);
  }
  frame(l: Loom, bodies: ReadonlyMap<Mage, MageBody>, now: number, dt: number): void {
    const m = [...bodies.keys()].find((o) => o.id === 'S07' && !o.down && TRIOS.has(o.who));
    for (const s of this.shapes) this.show(l, s, m, now, dt);
  }
  private show(l: Loom, s: Shape, m: Mage | undefined, now: number, dt: number): void {
    const there = m && !unseen(m, m.t);
    // they come slowly out of her and are gone in a breath
    s.here += ((there ? 1 : 0) - s.here) * (1 - Math.exp(-dt * (there ? 4.5 : 11)));
    s.body.root.visible = s.here > 0.03;
    if (!s.body.root.visible) {
      s.at = undefined;
      return;
    }
    const act = m && answering(m.who, s.side, s.body.id as LordId, now);
    if (m && there) this.place(s, m, act?.real ?? 0, now, dt);
    if (!s.at) return;
    const { root, power, veil } = s.body;
    root.position.set(s.at[0], s.at[1], s.at[2]);
    root.rotation.y = s.yaw - Math.PI / 2;
    s.body.play(act ? 'Attack' : 'Idle', act?.t ?? now + s.side, dt);
    const real = act?.real ?? 0;
    power.value = 0.8 + 1.1 * real;
    veil.value.set(s.at[1], s.here, real, now);
    root.updateMatrixWorld(true);
    this.trail(l, s, real, now);
    if (m?.clip === 'Ultimate') feedSun(l, s, m, now);
  }
  private place(s: Shape, m: Mage, real: number, now: number, dt: number): void {
    const to = phantomAt(m, s.side);
    to[1] += 0.24 * Math.sin(now * 1.3 + s.side);
    const way = real > 0 ? Math.atan2(m.aim.x - to[0], m.aim.z - to[2]) : m.yaw;
    to[0] += Math.sin(way) * 1.6 * real;
    to[2] += Math.cos(way) * 1.6 * real;
    const was = s.at ?? m.spot(-0.4, 0.5, s.side * 0.6);
    if (!s.at) s.yaw = m.yaw;
    s.at = partWay(was, to, 1 - Math.exp(-dt * (real > 0 ? 14 : 5)));
    s.yaw = lerpAngle(s.yaw, way, 1 - Math.exp(-dt * 12));
  }
  /** Smoke for feet, two ribbons of light off her shoulders, and a burst as she becomes herself. */
  private trail(l: Loom, s: Shape, real: number, now: number): void {
    const at = s.at ?? [0, 0, 0];
    const back = [-Math.sin(s.yaw), -Math.cos(s.yaw)];
    for (let k = 0; k < 9; k++) {
      const v = (now * 0.55 + k / 9) % 1;
      const turn = k * 2.4 + now * 0.7;
      const r = 0.55 * (1 - 0.5 * v);
      const [x, z] = [at[0] + Math.cos(turn) * r + back[0] * v * 0.9, at[2] + Math.sin(turn) * r + back[1] * v * 0.9];
      l.storm.dust(x, at[1] + 0.75 - 1.5 * v, z, 1.1 * s.here, k + s.side * 20, 0.15 + 0.85 * v, s.smoke);
      l.glint([x, at[1] + 0.9 - 1.9 * v, z], 0.3, s.tint, 1.2 * s.here * Math.sin(Math.PI * v));
    }
    for (const w of [-1, 1])
      streamer(
        (u) => {
          const v = 1 - u;
          const wave = Math.sin(now * 2.2 - v * 4 + w) * 0.35 * v;
          const out = w * (0.35 + 0.5 * v) + wave;
          return [
            at[0] + back[0] * (0.2 + 2.6 * v) + back[1] * out,
            at[1] + 3.6 - 1.7 * v + 0.3 * Math.sin(now * 1.7 - v * 3),
            at[2] + back[1] * (0.2 + 2.6 * v) - back[0] * out,
          ];
        },
        16,
        0.13,
        s.tint,
        0.55 * s.here,
      );
    if (real <= 0) return;
    for (let k = 0; k < 14; k++) {
      const turn = (k / 14) * LAPS + now * 2;
      const r = 0.7 + 1.1 * (1 - real);
      l.glint(
        [at[0] + Math.cos(turn) * r, at[1] + 0.8 + (k % 7) * 0.65, at[2] + Math.sin(turn) * r],
        0.4,
        s.tint,
        1.6 * real,
      );
    }
  }
}
/** Two bursts where they step out of her shadow. */
export function arrival(l: Loom, places: readonly (readonly number[])[], a: number, seed: number): void {
  if (a > 1.2) return;
  for (const [k, p] of places.entries())
    starburst(l, p, 34, 9, 0.5, k ? HUES.ink : HUES.arcane, a - 0.12, seed + k, 1 - span(a, 1, 1.2) * 0.2, 2);
}
