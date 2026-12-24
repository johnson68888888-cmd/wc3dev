// What flies: each missile has a body of its own kind and a tail along the way it really came.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import type { Ink } from '../fx/strike-batch.ts';
import { wayOf } from './flight.ts';
import type { Loom } from './loom.ts';
import { type ArcaneShot, REALM, type ShotKind } from './realm.ts';
import { HUES, streamer } from './spells.ts';

type Fly = (l: Loom, s: ArcaneShot, p: readonly number[], way: readonly number[], t: number) => void;
const spare = new T.Vector3();
const back = (way: readonly number[]): T.Vector3 => spare.set(-way[0], -way[1], -way[2]);
/** The last `long` seconds of its way as a ribbon. */
function tail(s: ArcaneShot, t: number, long: number, wide: number, ink: Ink, alpha = 1): void {
  const from = Math.max(0, t - long);
  streamer((u) => wayOf(s, Math.min(1, (from + (t - from) * u) / s.life)), 9, wide, ink, alpha);
}
const fire: Fly = (l, s, p, way, t) => {
  const big = s.kind === 'fireball' ? 2.2 : 1;
  tail(s, t, 0.2, 0.2 * big, [1.7, 0.5, 0.06]);
  for (let k = 0; k < 3; k++)
    l.storm.fire.flame(p[0], p[1], p[2], (0.9 + 0.25 * k) * big, 0.62 * big, s.seed + k * 7, 0.95, back(way));
  l.storm.glow(p[0], p[1], p[2], 1.5 * big, HUES.fire, 0.55);
  l.storm.fire.rock.push(p[0], p[1], p[2], 0.2 * big, 0.2 * big, 0.26 * big, t * 9, t * 13, 0, 1.6);
};
const FLY: Record<ShotKind, Fly> = {
  star(l, s, p, _w, t) {
    tail(s, t, 0.24, 0.24, HUES.star);
    l.glint(p, 1.7, HUES.star, 1.6);
    l.glint(p, 0.8, HUES.arcane, 1);
    for (let k = 0; k < 5; k++) {
      const q = wayOf(s, Math.max(0, (t - 0.05 - k * 0.05) / s.life));
      const off = (dice(k + s.seed, 341) - 0.5) * 0.5;
      l.glint([q[0] + off, q[1] - k * 0.07, q[2] + off], 0.34, HUES.star, 0.9 - k * 0.15);
    }
  },
  chaser(l, s, p, _w, t) {
    tail(s, t, 0.42, 0.34, HUES.arcane);
    tail(s, t, 0.26, 0.2, HUES.star);
    // it burns brighter when it has made up its mind
    const set = s.life - t < s.lock ? 1 : 0;
    l.glint(p, 2.4 + set * 0.8 * Math.abs(Math.sin(t * 40)), HUES.star, 1.6 + set * 0.6);
    l.storm.glow(p[0], p[1], p[2], 1.6, HUES.arcane, 0.6);
  },
  page(l, s, p, way, t) {
    tail(s, t, 0.16, 0.36, HUES.arcane, 0.8);
    l.pages.put(p, Math.atan2(way[0], way[2]) + Math.PI / 2, 0.15, t * 16, [1.1, 1.3, 1.1], 2.2);
  },
  feather(l, s, p, way, t) {
    tail(s, t, 0.2, 0.3, [1.9, 0.52, 0.05]);
    for (let k = -1; k <= 1; k++) {
      const q = [
        p[0] - way[0] * 0.3 * Math.abs(k) - way[2] * k * 0.2,
        p[1],
        p[2] - way[2] * 0.3 * Math.abs(k) + way[0] * k * 0.2,
      ];
      l.storm.fire.flame(q[0], q[1], q[2], 1.5 - Math.abs(k) * 0.4, 0.46, s.seed + k, 1, back(way));
    }
    l.storm.glow(p[0], p[1], p[2], 1.6, HUES.fire, 0.5);
  },
  cone(l, s, p, way, t) {
    tail(s, t, 0.13, 0.22, HUES.frost);
    l.ice.put('shard', p, way, t * 12, 1.5, 0.62, 1.4, 0);
    l.glint(p, 1.1, HUES.frost, 0.7);
  },
  thread(_l, s, p, way, t) {
    const pale = s.bend > 0;
    const from = Math.max(0, t - 0.4);
    const ink: Ink = pale ? [1.5, 1.45, 1.3] : [0.42, 0.2, 1];
    streamer((u) => wayOf(s, (from + (t - from) * u) / s.life), 14, pale ? 0.07 : 0.11, ink, 1, true);
    const cross = 0.42;
    for (const k of [-1, 1])
      streamer(
        (u) => [p[0] - way[2] * k * cross * (1 - u), p[1] + 0.2 * (1 - u), p[2] + way[0] * k * cross * (1 - u)],
        2,
        0.1,
        ink,
        0.9,
      );
  },
  ember: fire,
  fireball: fire,
  icicle(l, s, p, way, t) {
    tail(s, t, 0.1, 0.12, HUES.frost);
    l.ice.put('shard', p, way, t * 14, 0.95, 0.42, 1.2, 0);
  },
  arrow(_l, s, p, way, t) {
    tail(s, t, 0.09, 0.07, HUES.arcane);
    const tip = [p[0] + way[0] * 0.5, p[1] + way[1] * 0.5, p[2] + way[2] * 0.5];
    streamer(
      (u) => [
        p[0] + (tip[0] - p[0]) * (u * 2 - 1),
        p[1] + (tip[1] - p[1]) * (u * 2 - 1),
        p[2] + (tip[2] - p[2]) * (u * 2 - 1),
      ],
      3,
      0.045,
      HUES.pale,
      1,
      true,
    );
  },
  boulder(l, s, p, _w, t) {
    l.storm.fire.rock.push(p[0], p[1], p[2], 0.55, 0.5, 0.6, t * 5 + s.seed, t * 7, 0, 0.7);
    if (t > 0.05) tail(s, t, 0.12, 0.2, [0.9, 0.4, 0.1], 0.4);
  },
  shard(l, s, p, way, t) {
    tail(s, t, 0.12, 0.26, HUES.frost);
    l.ice.put('shard', p, way, t * 10, 1.9, 0.7, 1.5, 0);
  },
};
export function drawShots(l: Loom, lag: number): void {
  for (const s of REALM.shots) {
    const t = Math.max(0.001, s.t - lag);
    const [p, q] = [wayOf(s, Math.min(1, t / s.life)), wayOf(s, Math.max(0, (t - 0.02) / s.life))];
    const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1;
    FLY[s.kind](l, s, p, [(p[0] - q[0]) / d, (p[1] - q[1]) / d, (p[2] - q[2]) / d], t);
  }
}
