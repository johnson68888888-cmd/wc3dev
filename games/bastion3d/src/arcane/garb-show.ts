// What the five archmages wear of their own element, at rest as in the fight: fire off the wings of a cloak, ice about
// a crown, light out of stone, bolts between the spikes of a pauldron, threads and rifts behind a mask.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { voltArc } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import { floatAt } from './gear.ts';
import type { Loom } from './loom.ts';
import { easedTo, HUES, partWay, streamer, VIOLET_BOLT } from './spells.ts';
import { type At, lagOf, lean, motes, steps, tail, type Worn } from './wake.ts';

export type Garb = (l: Loom, w: Worn) => void;
const RING = Math.PI * 2;
/** The archon's violet, dark enough to keep its colour where flames overlap. */
const DEEP: Tint = [0.42, 0.16, 1.25];
const MIST: Tint = [0.2, 0.27, 0.34];
const way = new T.Vector3();
const flicker = (w: Worn, k: number): number => 0.8 + 0.2 * Math.sin(w.now * (6 + (k % 5)) + k * 2.4);

/** Tongues of flame standing off `from`, each `h` metres. */
export function tongues(l: Loom, w: Worn, from: readonly At[], h: number, up: number, back: number): void {
  way.set(...lean(w, up, back));
  for (const [k, p] of from.entries()) {
    const tall = h * (0.65 + 0.7 * dice(k, 651)) * flicker(w, k) * w.on * w.surge;
    l.storm.fire.flame(...p, tall, tall * 0.55, k * 3.7 + w.m.who, 0.9, way);
  }
}
/** Embers that rise off it and are left behind. */
export function cinders(l: Loom, w: Worn, from: readonly At[], n: number, rise: number): void {
  motes(w, from, n, 1.5, 31, ([x, y, z], u, d) =>
    l.storm.fire.spark(x, y + u * rise * (0.6 + d), z, 0.07 + 0.05 * d, 2.8 * (1 - u) * w.on, 0.62, 1.6),
  );
}
const blaze: Garb = (l, w) => {
  const [wing, hem] = [w.b.spots('wing'), w.b.spots('hem')];
  tongues(l, w, wing, 0.8, 1, 0.7);
  tongues(l, w, hem, 0.62, 1, 0.5);
  cinders(l, w, [...wing, ...hem], 16, 1.5);
};
/** Splinters of ice keep turning about her crown, cold falls off her hem, and the ground she stands on freezes. */
const rime: Garb = (l, w) => {
  const { m, now, on } = w;
  const { x, y, z } = w.b.root.position;
  const lag = lagOf(w, 0.12);
  for (let k = 0; k < 9; k++) {
    const turn = (k / 9) * RING + now * 0.55;
    const r = 0.72 + 0.16 * Math.sin(k * 2.1);
    const up = m.kin.tall * 0.86 + 0.16 * Math.sin(k * 1.7) + 0.06 * Math.sin(now * 1.6 + k);
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    const long = (0.34 + 0.2 * dice(k, 661)) * on * (0.7 + 0.3 * w.surge);
    l.ice.put(
      'shard',
      [x + lag[0] + dx * r, y + up, z + lag[2] + dz * r],
      [dx * 0.55, 1, dz * 0.55],
      turn,
      long,
      long * 0.6,
      1.1 * w.surge,
      0,
    );
  }
  const hem = w.b.spots('hem');
  motes(w, hem, 9, 1.7, 47, ([px, py, pz], u, d) => {
    if (on > 0.4)
      l.storm.dust(px, Math.max(groundY(px, pz) + 0.16, py * 0.4 + 0.1), pz, 0.55 + u * 0.8, d * 40, u, MIST);
  });
  motes(w, w.b.spots('collar'), 14, 1.9, 53, ([px, py, pz], u, d) =>
    l.glint([px, py + 0.25 - u * 1.7, pz], 0.16 + 0.16 * d, HUES.frost, 1.5 * Math.sin(Math.PI * u) * on),
  );
  steps(w, 0.95, 2.6, (s, age) =>
    l.rime(s.p[0], s.p[2], 0.95, easedTo(age, -0.1, 0.35) * on, easedTo(age, 1.2, 2.6), s.seed),
  );
};
/** Light stands out of his shoulders and fists like fire from a forge, holds the slab at his back on two cords, and
 *  runs in the ground where he sets his feet. */
const forge: Garb = (l, w) => {
  const [dx, dy, dz] = lean(w, 1, 0.45);
  const { on, surge, now, b, m } = w;
  const shoulder = b.spots('shoulder');
  for (const [k, [x, y, z]] of shoulder.entries()) {
    const long = (0.75 + 0.4 * dice(k, 671)) * flicker(w, k) * on * surge;
    l.storm.jet(x, y - 0.12, z, dx, dy, dz, long, 0.62, DEEP, k * 5 + m.who, 0.3);
  }
  for (const p of b.spots('fist')) l.glint(p, 0.55 * flicker(w, 2), HUES.arcane, 0.7 * on * surge);
  const slab = floatAt(m);
  if (slab)
    for (const side of [-1, 1]) {
      const from = b.at(side < 0 ? 'ClavL' : 'ClavR', 0.1);
      const to: At = [slab[0], slab[1] + 0.5, slab[2]];
      const bow = 0.35 * Math.sin(now * 1.8 + side);
      const cord = (u: number): At => {
        const p = partWay(from, to, u);
        const h = Math.sin(Math.PI * u);
        return [p[0], p[1] + h * 0.35, p[2] + h * bow * 0.3];
      };
      streamer(cord, 9, 0.05, HUES.arcane, 0.85 * on, true);
    }
  motes(w, shoulder, 14, 1.6, 59, ([x, y, z], u, d) =>
    l.glint([x, y + u * 1.4, z], 0.2 + 0.14 * d, HUES.arcane, 1.6 * Math.sin(Math.PI * u) * on),
  );
  steps(w, 0.9, 1.3, (s, age) => {
    if (m.clip === 'Idle') return;
    for (let k = 0; k < 4; k++) {
      const turn = (k / 5) * RING + dice(s.seed + k, 672);
      const far = 0.55 + 0.45 * dice(s.seed + k, 673);
      const [ax, az] = [s.p[0] + Math.cos(turn) * 0.12, s.p[2] + Math.sin(turn) * 0.12];
      const to = [s.p[0] + Math.cos(turn) * far, s.p[2] + Math.sin(turn) * far];
      l.crack([ax, az], to, 0.2, DEEP, 0.6 * on * (1 - easedTo(age, 0.3, 1.3)), s.seed + k);
    }
  });
};
/** Bolts leap between the spikes of his shoulders, run down his arms and find the ground beside him. */
const thunderer: Garb = (l, w) => {
  const { b, now, on, surge, m } = w;
  const [spike, crown] = [b.spots('spike'), b.spots('crown')];
  const beat = Math.floor(now * 5);
  for (let k = 0; k < 7; k++) {
    if (dice(beat + k * 7, 681) > 0.6 + 0.3 * surge) continue;
    const from = spike[Math.floor(dice(beat + k, 682) * spike.length)];
    const to = k % 2 ? crown[k % crown.length] : spike[Math.floor(dice(beat + k, 683) * spike.length)];
    if (from !== to) voltArc(from, to, now, k * 9 + m.who, 0.75, on, VIOLET_BOLT, 0.6);
  }
  for (const s of ['L', 'R'])
    for (let k = 0; k < 2; k++)
      if (dice(beat + k, 686 + s.charCodeAt(0)) < 0.7)
        voltArc(b.at(`Arm${s}`), b.at(`Mid2${s}`), now, k * 5 + s.charCodeAt(0), 0.5, on, VIOLET_BOLT, 0.5);
  const c = now / 0.6 + dice(m.who, 684);
  if (c % 1 < 0.4) {
    const own = Math.floor(c) + m.who;
    const turn = dice(own, 685) * RING;
    const [x, z] = [m.x + Math.cos(turn) * 0.95, m.z + Math.sin(turn) * 0.95];
    const foot: At = [x, groundY(x, z) + 0.05, z];
    voltArc(spike[own % spike.length], foot, now, own, 0.4, on, VIOLET_BOLT, 1);
    l.glint(foot, 0.9, HUES.thunder, 1.1 * on);
  }
  for (const p of spike) l.glint(p, 0.34 * flicker(w, 3), HUES.thunder, 0.8 * on);
  motes(w, spike, 12, 0.8, 67, ([x, y, z], u, d) =>
    l.glint([x, y + u * (0.9 - 1.8 * u), z], 0.2 * (1 - u) + 0.05 * d, HUES.thunder, 2 * (1 - u) * on),
  );
};
/** Pale and dark threads stream from her collar and her fingers; two small rifts stand open behind her shoulders. */
const threaded: Garb = (l, w) => {
  const { b, m, on, now, surge } = w;
  const wind: At = [-Math.sin(m.yaw) * 1.05, -0.12, -Math.cos(m.yaw) * 1.05];
  for (const [k, p] of [...b.spots('collar'), b.at('HandL'), b.at('HandR')].entries()) {
    const pale = k % 2 === 0;
    const line = tail(w, `t${k}`, p, 1.25 + 0.4 * dice(k, 691), wind, 0.16 + 0.16 * dice(k, 692));
    streamer(line, 24, pale ? 0.035 : 0.075, pale ? [0.8, 0.76, 0.66] : [0.4, 0.16, 1.2], 0.8 * on);
  }
  const off = lagOf(w, 0.18);
  for (const [k, side] of [-1, 1].entries()) {
    const [x, y, z] = m.spot(-0.75, m.kin.tall * 0.6 + 0.08 * Math.sin(now * 1.3 + k * 2), side * 0.95);
    const open = on * (0.62 + 0.05 * Math.sin(now * 2 + k) + 0.06 * (surge - 1));
    l.gate([x + off[0], y, z + off[2]], 1.1, 1.9, open, false, k + 3);
  }
  motes(w, b.spots('hem'), 12, 1.7, 71, ([x, y, z], u, d) =>
    l.glint([x, y + u * 1.2, z], 0.2, d > 0.5 ? HUES.pale : HUES.arcane, 1.4 * Math.sin(Math.PI * u) * on),
  );
};
export const ELITE_GARB = { E01S: blaze, E02R: rime, E03R: forge, E04R: thunderer, E05R: threaded } as const;
