// The empress's lesser judgements: the well that draws in, the rifts that open and burst, the weight above her crown.
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { RIFTS } from './acts-lord.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  dustWave,
  easedTo,
  flash,
  HUES,
  iceburst,
  jar,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

const TAU4 = Math.PI * 2;
type S = Parameters<SignShow>[1];
const well: SignShow = (l, s, a) => {
  if (a > 0.62) return;
  const p = [s.x, s.y + 1.5, s.z];
  const on = easedTo(a, 0, 0.15);
  l.eclipse.sun(p, 0.95 * on * (1 + 0.05 * Math.sin(a * 50)) * (1 - 0.6 * easedTo(a, 0.5, 0.6)), a, 1.1 * on);
  for (let k = 0; k < 9; k++) {
    const turn = (k / 9) * TAU4 + a * 6;
    streamer(
      (u) => {
        const out = s.size * (1 - u) * (1 - 0.35 * a) + 0.8;
        const w = turn + u * 2.1;
        return [s.x + Math.cos(w) * out, s.y + 0.25 + 1.2 * u, s.z + Math.sin(w) * out];
      },
      14,
      0.26,
      k % 3 ? HUES.sun : HUES.arcane,
      on * 0.85,
    );
  }
  for (let k = 0; k < 12; k++) {
    const u = (a * 2.2 + dice(k + s.seed, 471)) % 1;
    const turn = dice(k + s.seed, 472) * TAU4 + u * 2;
    const out = s.size * (1 - u);
    l.storm.fire.rock.push(
      s.x + Math.cos(turn) * out,
      s.y + 0.2 + u,
      s.z + Math.sin(turn) * out,
      0.24,
      0.2,
      0.3,
      turn,
      a * 9,
      0,
      0.4,
    );
  }
};
const collapse: SignShow = (l, s, a) => {
  if (a > 2.4) return;
  jar(a, 0.06, 0.3);
  const { x, y, z, size } = s;
  l.storm.glow(x, y + 1.4, z, 7, HUES.sun, 1.5 * flash(a, 0.26));
  l.storm.ring(x, y, z, size, HUES.sun, s.seed, a / 0.4);
  if (a < 0.05) l.storm.fire.field.ring(x, z, 0, size * 0.6, 0.8, 0.5);
  for (let k = 0; k < 9; k++) {
    const turn = (k / 9) * TAU4;
    const way = l.storm.fire
      .at(0, 0)
      .set(Math.cos(turn) * 0.8, 0.8, Math.sin(turn) * 0.8)
      .normalize();
    l.storm.jet(x, y + 0.6, z, way.x, way.y, way.z, 4.2 * easedTo(a, 0, 0.1), 1.3, HUES.sun, s.seed + k, a / 0.5);
  }
  starburst(l, [x, y + 1.2, z], 44, 16, 0.6, HUES.sun, a, s.seed, 0.9, 9);
  dustWave(l, x, z, size * 1.2, 12, a, s.seed, 1.1);
};
/** The two cracks open, dark and thin. They glow up while everybody still has time to step off them. */
function rifts(l: Loom, s: S, heat: number, open: number): void {
  for (const [i, turn] of RIFTS.entries())
    for (let k = 0; k < 6; k++) {
      const [f0, f1] = [(-1 + k / 3) * s.size, (-1 + (k + 1) / 3) * s.size];
      const yaw = s.yaw + turn;
      const o = { x: s.x, z: s.z, yaw };
      const jag = (n: number): number => (n === 0 || n === 6 ? 0 : (dice(n + i * 9 + s.seed, 481) - 0.5) * 0.9);
      const reach = Math.max(0, 1 - Math.abs((f0 + f1) / 2) / s.size);
      const on = Math.min(1, Math.max(0, open * 1.6 - (1 - reach) * 0.6));
      l.crack(
        castAhead(o, f0, jag(k)),
        castAhead(o, f1, jag(k + 1)),
        1.9 * on,
        HUES.sun,
        heat * on,
        s.seed + k + i * 6,
      );
    }
}
const rift: SignShow = (l, s, a) => {
  if (a > 0.62) return;
  rifts(l, s, 0.35 + 0.65 * easedTo(a, 0.25, 0.6), easedTo(a, 0, 0.22));
  jar(a, 0.03);
};
const erupt: SignShow = (l, s, a) => {
  if (a > 3.2) return;
  jar(a, 0.09, 0.35);
  rifts(l, s, 1 - easedTo(a, 0.9, 3.2), 1);
  for (const [i, turn] of RIFTS.entries())
    for (let k = 0; k < 13; k++) {
      const f = (-1 + (k + 0.5) / 6.5) * s.size;
      const [x, z] = castAhead({ x: s.x, z: s.z, yaw: s.yaw + turn }, f, 0);
      const wait = Math.abs(f / s.size) * 0.13;
      const u = (a - wait) / 0.85;
      if (u <= 0 || u >= 1) continue;
      const h = 4.6 * Math.sin(Math.PI * u ** 0.4) * (1.15 - 0.5 * Math.abs(f / s.size));
      const y = groundY(x, z);
      l.storm.fire.flame(x, y, z, h, 1.7, s.seed + k + i * 20, 1);
      l.storm.jet(x, y, z, 0, 1, 0, h * 1.15, 0.9, HUES.sun, s.seed + k, Math.min(0.98, u));
      if (k % 2) starburst(l, [x, y + 0.6, z], 6, 9, 0.45, HUES.sun, a - wait, s.seed + k, 0.8, 12);
      const v = a - wait;
      const w = 0.5 * (1 - easedTo(v, 0.6, 0.85));
      l.storm.fire.rock.push(
        x + (dice(k, 491) - 0.5) * 5 * v,
        y + Math.max(0, 9 * v - 10 * v * v),
        z + (dice(k, 492) - 0.5) * 5 * v,
        w,
        w * 0.7,
        w,
        v * 6,
        v * 5,
        0,
        1.1,
      );
    }
};
/** Ice, leaves and thunder draw together behind her into a disc; it shuts, and she is crowned. */
const gather: SignShow = (l, s, a) => {
  if (a > 0.95) return;
  const [bx, bz] = castAhead(s, -0.75, 1.35);
  const p = [bx, s.y + 4.75, bz];
  const u = easedTo(a, 0, 0.85);
  for (let k = 0; k < 54; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 501), dice(k + s.seed, 502), dice(k + s.seed, 503)];
    const turn = d1 * TAU4 + a * 3 + u * 3;
    const out = (2.4 + 6.5 * d2) * (1 - u) + 1.1;
    const at = [
      p[0] + Math.cos(turn) * out * Math.cos(s.yaw),
      p[1] + Math.sin(turn) * out * (0.6 + 0.4 * u) + (d3 - 0.5) * 3 * (1 - u),
      p[2] - Math.cos(turn) * out * Math.sin(s.yaw),
    ];
    if (k % 3 === 0) l.ice.put('shard', at, [Math.cos(turn), Math.sin(turn), d3], d1 * 9, 0.9, 0.5, 1 + u, 0);
    else if (k % 3 === 1) l.pages.put(at, s.yaw, a * 4, turn, 0.7, 2.4);
    else l.glint(at, 0.9, HUES.thunder, 1.4);
  }
  l.storm.glow(p[0], p[1], p[2], 2 + 4 * u, HUES.sun, 0.9 * u);
};
const crowned: SignShow = (l, s, a) => {
  if (a > 2.2) return;
  const { x, y, z } = s;
  jar(a, 0.13, 0.5);
  l.storm.glow(x, y + 4.4, z, 14, HUES.sun, 1.5 * flash(a, 0.4));
  l.storm.glow(x, y + 4.4, z, 6, HUES.pale, 1.5 * flash(a, 0.2));
  for (let k = 0; k < 3; k++)
    l.storm.ring(
      x,
      y,
      z,
      s.size * (1.1 - k * 0.22),
      k === 1 ? HUES.arcane : HUES.sun,
      s.seed + k,
      (a - k * 0.09) / 0.7,
    );
  for (let k = 0; k < 18; k++) {
    const turn = (k / 18) * TAU4;
    const near = 1.5 + 5 * (1 - Math.exp(-4 * a));
    const far = near + 4.5 * (1 - span(a, 0.1, 0.8));
    streamer(
      (u) => [
        x + Math.cos(turn) * (near + (far - near) * (1 - u)),
        y + 4.4 + Math.sin(turn * 2) * 0.5,
        z + Math.sin(turn) * (near + (far - near) * (1 - u)),
      ],
      4,
      0.3,
      HUES.sun,
      1 - span(a, 0.2, 0.8),
    );
  }
  starburst(l, [x, y + 4, z], 80, 20, 0.7, HUES.sun, a, s.seed, 1.3, 7);
  iceburst(l, [x, y + 4, z], 26, 11, 0.6, a, s.seed, 1.8);
  dustWave(l, x, z, s.size * 1.2, 20, a, s.seed, 1.4);
};
export const EMPRESS_SIGNS: Readonly<Record<string, SignShow>> = {
  well,
  collapse,
  rift,
  erupt,
  gather,
  crowned,
};
