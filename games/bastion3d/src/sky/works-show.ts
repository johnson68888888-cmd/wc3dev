// Fire, steam and current of the halls and power plants, on the spots of their models where it would really leave.
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { BAYS, bayOpen, repairing } from './shifts.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE, CINDER, fade } from './tones.ts';
import { drawIn } from './tower-show.ts';
import { crawl, PALE, voltArc } from './volt.ts';
import { during, type Plant, SEAT, welding } from './works.ts';
import { YARD } from './yard.ts';

type P3 = readonly [number, number, number];
const STEAM: Tint = [0.46, 0.48, 0.5];
const LEAF: Tint = [0.3, 1.5, 0.75];

/** A column of vapour from `p`, `n` puffs drifting up at `speed` and swelling to `size`. */
function plume(s: Tempest, p: P3, n: number, speed: number, size: number, seed: number, tint: Tint, k: number): void {
  if (k <= 0.05) return;
  for (let i = 0; i < n * Math.min(1, k); i++) {
    const u = (s.time * speed * 0.16 + i / n) % 1;
    const sway = Math.sin(s.time * 0.4 + u * 3 + seed) * u * 0.8;
    const h = u * (3 + speed * 1.6);
    s.dust(p[0] + sway + u * 1.1, p[1] + h, p[2] + sway * 0.4, size * (0.35 + u), seed + i * 3, 0.08 + u * 0.9, tint);
  }
}
/** Welding: a white point, a fan of sparks that fall and bounce, a breath of smoke. */
function weld(s: Tempest, p: P3, seed: number, k = 1): void {
  if (k <= 0) return;
  const beat = 0.6 + 0.4 * dice(Math.floor(s.time * 24), seed);
  s.glow(p[0], p[1], p[2], 1.5 * beat, [0.7, 1.2, 2], 1.6 * k);
  s.glow(p[0], p[1], p[2], 0.4, [2, 2, 2], 2 * k);
  for (let i = 0; i < 26; i++) {
    const life = 0.45 + 0.45 * dice(i + seed, 41);
    const a = (s.time + dice(i + seed, 42) * 3) % life;
    const turn = dice(i + seed + Math.floor((s.time + dice(i + seed, 42) * 3) / life) * 7, 43) * 6.283;
    const v = 1 + 2.6 * dice(i + seed, 44);
    const y = p[1] + (1.6 + dice(i, 45)) * a - 6 * a * a;
    s.fire.spark(
      p[0] + Math.cos(turn) * v * a,
      y,
      p[2] + Math.sin(turn) * v * a,
      0.08,
      3.4 * k * (1 - a / life),
      0.9,
      1.4,
    );
  }
  plume(s, p, 4, 3, 0.7, seed, STEAM, 0.7 * k);
}
const run = (w: Plant): number => Math.min(1, w.power);

const SHOW: Partial<Record<Plant['m']['id'], (s: Tempest, w: Plant) => void>> = {
  B01B(s, w) {
    const seat = w.m.spot(SEAT);
    if (welding(w)) {
      // the drill throws an arc across the last hand's breadth onto the seam
      const seam = w.m.spot([SEAT[0] + 0.95 + Math.sin(w.t * 5) * 0.2, SEAT[1] + 0.95, SEAT[2] - 0.7]);
      voltArc(w.m.tip('drill', [-0.15, -2.5, 0.1]), seam, s.time, 5, 0.6, run(w), PALE);
      weld(s, seam, 5, run(w));
    }
    if (welding(w)) s.glow(seat[0], seat[1] + 1, seat[2], 4, BLUE, 0.25 * run(w));
    // the ring over the rail hums as a new piece comes through
    const c = w.m.spot([-5, 3.4, -0.5]);
    crawl(c[0], c[1], c[2], 2.5, s.time, 7, 4, 0.7 * run(w));
    for (const z of [3.9, -3.9]) plume(s, w.m.spot([-5.6, 2.6, z]), 5, 3, 1.1, z, STEAM, 0.7 * run(w));
  },
  B02(s, w) {
    const k = w.m.charge;
    const top = w.m.tip('crystal', [0, 0.3, 0]);
    s.glow(...top, 4 + 4 * k, BLUE, run(w) * (0.25 + 0.6 * k));
    crawl(...top, 1.7 + 0.5 * k, s.time, 3, 2 + Math.round(8 * k), run(w) * (0.4 + 0.6 * k));
    drawIn(s, top, 5, k, 20);
    // veins of light climb the shrine and meet in the stone
    for (let i = 0; i < 6; i++) {
      const u = (w.t * 0.42 + i / 6) % 1;
      const a = i * 1.047;
      const r = 4.2 * (1 - u) ** 0.7 + 0.5;
      const p = w.m.spot([-0.56 * u + Math.cos(a) * r, 1.4 + u * 12, Math.sin(a) * r]);
      s.glow(p[0], p[1], p[2], 0.9, BLUE, run(w) * Math.sin(u * Math.PI));
    }
    const u = (w.t % 6) / 6;
    if (u < 0.75 || u > 0.87 || !run(w)) return;
    const a = (u - 0.75) * 6;
    const g = w.m.spot([0, 0, 0]);
    s.beam(top, [top[0], top[1] + 26, top[2]], 3, BLUE, 5, a / 0.72);
    s.ring(g[0], g[1], g[2], 4 + a * 17, BLUE, 3, a / 0.72);
  },
  B03: shrine,
  B04C(s, w) {
    for (const [k, z, x] of [
      [0, 0, 1.2],
      [1, 5.4, 0.9],
      [2, -5.4, 0.9],
    ] as const) {
      const on = bayOpen(w.t, k);
      if (on <= 0) continue;
      const u = (w.t % (BAYS.every * 3)) - k * BAYS.every;
      const p = w.m.spot([x - 1.2, 3.4, z]);
      s.glow(p[0], p[1], p[2], 3.4, BLUE, 0.3 * on);
      // pressure let go on both sides of the leaf
      for (const side of [-1, 1])
        for (const up of [1.4, 7.4]) {
          const q = w.m.spot([x, up, z + side * 1.5]);
          const a = u - 0.05;
          for (let i = 0; i < 4 && a > 0 && a < 1.3; i++)
            s.dust(
              q[0] + side * a * 1.2,
              q[1] - a * 0.4 + i * 0.2,
              q[2] + a * 1.4,
              0.5 + a * 1.7,
              i + k * 9 + up,
              0.15 + a * 0.6,
              STEAM,
            );
        }
    }
  },
  B05(s, w) {
    const a = w.act;
    const hub = w.m.spot([4.5, 4.1, 0]);
    if (a < 0) {
      s.glow(...hub, 1.8, BLUE, 0.3 * run(w));
      return;
    }
    // each lock that gives way throws sparks from its rim
    for (const [at, r] of [
      [0.9, 0.8],
      [1.7, 1.6],
      [2.4, 2.5],
      [2.9, 2.5],
    ]) {
      const b = a - at;
      if (b < 0 || b > 0.45) continue;
      for (let i = 0; i < 14; i++) {
        const t = i * 0.449;
        const p = w.m.spot([4.6 + b * 2, 4.1 + Math.sin(t) * (r + b * 2) - b * b * 6, Math.cos(t) * (r + b * 2)]);
        s.fire.spark(p[0], p[1], p[2], 0.12, 4 * fade(b, 0.45), 0.8, 1.3);
      }
      s.glow(...hub, r * 2.4, BLUE, 1.2 * fade(b, 0.3));
    }
    crawl(hub[0], hub[1], hub[2], 1.9, s.time, 4, 7, during(a, 0.2, 2.6) * fade(a, 3.6));
    const open = during(a, 3, 4.4);
    const deep = w.m.spot([2, 3.6, 0]);
    s.glow(...deep, 6 * open, AMBER, 0.75 * open);
    s.glow(...deep, 4 * open, BLUE, 0.5 * open);
    for (let i = 0; i < 16 && open > 0.2; i++) {
      const u = (s.time * 0.35 + dice(i, 51)) % 1;
      const p = w.m.spot([1.5 + u * 4.5, 2 + 3.4 * dice(i, 52) + u, (dice(i, 53) - 0.5) * 3.6]);
      s.glow(p[0], p[1], p[2], 0.24, i % 3 ? AMBER : BLUE, open * Math.sin(Math.PI * u) * 1.4);
    }
  },
  P01(s, w) {
    const k = w.power;
    const top = w.m.spot([-3.65, 7.35, 0.6]);
    for (let i = 0; i < 14 && k > 0.05; i++) {
      const u = (s.time * 0.3 * Math.min(1.5, k) + i / 14) % 1;
      s.fire.smoke(
        top[0] + u * u * 3.4,
        top[1] + u * 6.5,
        top[2] + Math.sin(i * 2 + u * 3) * u,
        1 + u * 3.4,
        i * 7,
        0.3 + u * 0.68,
      );
    }
    plume(s, w.m.spot([-3.65, 6.65, -1.3]), 14, 3.4 + k, 4.2, 33, STEAM, k);
    for (const [i, x] of [-1.35, 0.85, 3.15].entries()) {
      // the valves blow off in turn
      const u = (w.t * 0.55 + i / 3) % 1;
      if (u > 0.3 || k < 0.1) continue;
      const p = w.m.spot([x, 5.6, 0]);
      s.jet(p[0], p[1], p[2], 0, 1, 0, 2.2 * k, 0.7, STEAM, i, u / 0.3);
      for (let j = 0; j < 3; j++)
        s.dust(p[0], p[1] + 1 + u * 6 + j * 0.4, p[2], 0.7 + u * 3, i * 7 + j, 0.2 + u * 2, STEAM);
    }
    for (const x of [-1.2, 1.55])
      for (const side of [-1, 1]) {
        const p = w.m.spot([x, 0.55, side * 2.3]);
        s.glow(p[0], p[1], p[2], 1.9, CINDER, run(w) * (0.5 + 0.15 * Math.sin(s.time * 9 + x)));
        s.fire.flame(p[0], p[1] - 0.35, p[2], 0.8 * run(w), 0.7, x + side, 0.6);
      }
  },
  P02(s, w) {
    const c = w.m.tip('core', [0, 0, 0]);
    const k = run(w);
    s.glow(...c, 2.6 + 3.4 * w.m.charge, BLUE, k * (0.5 + w.m.charge));
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + w.t * 0.9;
      const rim = w.m.spot([0, 6.75 + Math.sin(a) * 2.1, 0.12 + Math.cos(a) * 2.1]);
      if (dice(Math.floor(s.time * 7) + i * 5, 55) < 0.6 * k) voltArc(rim, c, s.time, i * 9, 0.6, 0.9 * k);
    }
    for (const side of [-1, 1]) {
      const post = w.m.spot([0, 7.6, side * 4.3]);
      crawl(post[0], post[1], post[2], 0.6, s.time, side, 3, k * 0.7);
      if (w.m.charge > 0.4) voltArc(post, w.m.spot([0, 6.75, side * 2.3]), s.time, side * 5, 1, w.m.charge, PALE);
    }
  },
  P03(s, w) {
    if (!repairing(w)) return;
    weld(s, w.m.tip('foreL', [2.2, -2, 1.4]), 9, run(w));
    const p = w.m.tip('foreR', [1.05, -2.3, -2.9]);
    crawl(p[0], p[1], p[2], 0.45, s.time, 3, 5, run(w));
    s.glow(...p, 1.4, LEAF, 0.8 * run(w));
  },
  P04(s, w) {
    const over = w.m.charge;
    const c = w.m.tip('crystal', [0, 0.5, 0]);
    s.glow(...c, 1.8 + 3.4 * over, over > 0.3 ? PALE_LIGHT : BLUE, run(w) * (0.4 + 0.7 * over));
    for (let k = 0; k < 6; k++) {
      const now = Math.max(over, 1 - Math.min(1, Math.abs(((w.t * 1.6 - k + 9) % 6) - 1)));
      const p = w.m.tip(`coil${k}`, COIL[k]);
      s.glow(...p, 1.6, BLUE, now * run(w) * 0.9);
      if (now > 0.55) voltArc(p, c, s.time, k * 7, 0.5 + over * 0.5, now * run(w), over > 0.5 ? PALE : undefined);
    }
    if (over < 0.3) return;
    crawl(c[0], c[1], c[2], 2.7, s.time, 60, 12, over, PALE);
    const beat = (w.t * 0.55) % 1;
    const g = w.m.spot([0, 0, 0]);
    s.ring(g[0], g[1], g[2], 3 + beat * 8, BLUE, 2, beat);
    s.beam(c, [c[0], c[1] + 15, c[2]], 1.3 * over, BLUE, 5, 0.25 + 0.4 * beat);
  },
  P05(s, w) {
    const k = run(w);
    const [a, b] = [w.m.tip('clawR', [0, 1.75, -0.05]), w.m.tip('clawL', [0, 1.75, 0.05])];
    voltArc(a, b, s.time, 3, 0.7, k);
    crawl(...w.m.spot([0, 6.2, 0]), 0.75, s.time, 5, 5, k);
    s.glow(...w.m.spot([0, 6, 0]), 2.4, BLUE, 0.5 * k);
  },
  P06(s, w) {
    const p = w.m.tip('orb', [0, 0.5, 0]);
    s.glow(...p, 4.4, BLUE, 0.45 * run(w));
    crawl(p[0], p[1], p[2], 2.1, s.time, 5, 4, 0.6 * run(w));
    if (YARD.dome?.up) s.beam(p, [p[0], w.m.root.position.y + 9.4, p[2]], 1.1, BLUE, 4, 0.55);
  },
};
const PALE_LIGHT: Tint = [0.8, 1.2, 2];
/** The bright end of each coil of the overload plant, in its own axes. */
const COIL: readonly P3[] = [
  [1.6, 0.9, 0],
  [0.8, 1.1, 1.3],
  [-0.8, 1.1, 1.4],
  [-1.7, 1.1, 0],
  [-0.7, 1.1, -1.4],
  [0.8, 1, -1.8],
];
/** The dragon's shrine: motes to the heart, then the wings are thrown wide and a pillar stands over it. */
function shrine(s: Tempest, w: Plant): void {
  const c = w.m.tip('core', [0, 0, 0]);
  const a = w.act;
  s.glow(...c, 5, BLUE, 0.35 * run(w));
  crawl(c[0], c[1], c[2], 1.9, s.time, 3, 3, 0.6 * run(w));
  if (a < 0) {
    drawIn(s, c, 8, 0.2 * run(w), 11);
    return;
  }
  const k = during(a, 0.2, 2.5) * (a < 2.5 ? 1 : 0);
  drawIn(s, c, 14, k, 11);
  drawIn(s, c, 9, k, 71, AMBER);
  s.glow(...c, 4 + 9 * k * k, BLUE, 1.1 * k);
  for (const side of [-1, 1])
    for (let i = 0; i < 4 && k > 0.1; i++) {
      const wing = w.m.tip(side > 0 ? 'wingR' : 'wingL', [0, 1.5 + i * 2, side * (1.5 + i * 1.7)]);
      voltArc(
        wing,
        c,
        s.time,
        i * 11 + side,
        1,
        k * (0.4 + 0.6 * dice(Math.floor(s.time * 8) + i, 57)),
        i % 2 ? PALE : undefined,
      );
    }
  const b = a - 2.5;
  if (b < 0 || b > 3.6) return;
  const g = w.m.spot([2, 0, 0]);
  s.beam(c, [c[0], c[1] + 60, c[2]], 7 * fade(b, 3.6), BLUE, 5, Math.min(0.9, b / 3.6));
  s.beam(c, [c[0], c[1] + 60, c[2]], 3 * fade(b, 3.6), AMBER, 9, Math.min(0.9, b / 3.6));
  s.glow(...c, 18 * fade(b, 0.8), BLUE, 1.5 * fade(b, 0.8));
  s.ring(g[0], g[1], g[2], 4 + 30 * (1 - Math.exp(-b * 2.4)), BLUE, 3, b / 1.2);
  s.ring(g[0], g[1], g[2], 2 + 24 * (1 - Math.exp(-b * 1.7)), AMBER, 8, b / 1.5);
  crawl(c[0], c[1], c[2], 3.4, s.time, 61, 10, fade(b, 3), PALE);
}
export function drawWork(s: Tempest, w: Plant): void {
  if (w.power > 0.02 || w.act >= 0) SHOW[w.m.id]?.(s, w);
}
