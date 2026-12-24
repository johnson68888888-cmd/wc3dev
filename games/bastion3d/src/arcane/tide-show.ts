// Fire and frost as water in the empress's lesser moves: bow waves beside her disc, a surf that runs in to her well and
// breaks out of it, and fire that wells up out of the ground along her cuts.
import { DARKWELL, MOMENT, SUNDISC } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import type { Curtain } from '../fx/melt.ts';
import { gobs } from '../fx/thrown.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import { castAhead, easedTo, flash, HUES, type SignShow, span } from './spells.ts';

type S = Parameters<SignShow>[1];
type Shape = Omit<Curtain, 'x' | 'z' | 'yaw' | 'seed'>;

/** What the disc parts as it flies out, in frost or in fire; as it comes home the fire claps shut behind it. */
export function discTides(l: Loom, s: S, a: number, frost: boolean): void {
  if (a > 1.9) return;
  const { far, turn, home, half } = SUNDISC;
  const [x, z] = castAhead(s, far / 2 + 0.5, 0);
  const line = { x, z, seed: s.seed, rz: far / 2 };
  const parted: Shape = {
    ...{ rx: 0.4 + half * (1 - Math.exp(-3.4 * a)), rz: line.rz, high: 3.4, out: 2.2 },
    ...{ age: a, rise: 0.1, hang: frost ? 0.42 : 0.16, fall: 0.4, run: turn },
  };
  (frost ? l.tide : l.eclipse.fire).curtain({ ...line, ...parted, yaw: s.yaw });
  const b = a - turn;
  const shut = span(b, 0.05, 0.75) ** 0.8;
  l.eclipse.fire.curtain({
    ...line,
    yaw: s.yaw + Math.PI,
    ...{ rx: 0.35 + (SUNDISC.reap - 0.6) * (1 - shut), high: 4.2, out: -1.4, age: b },
    ...{ rise: 0.12, hang: 0.14, fall: 0.36, run: home - turn, seed: s.seed + 4 },
  });
  drops(l, s, b);
  sparks(l, (u) => castAhead(s, u * far, (dice(u * 99, 1355) - 0.5) * 3), 36, b, s.seed);
}
/** Beads off the crest where the two sides meet. */
function drops(l: Loom, s: S, b: number): void {
  l.storm.fire.stand(s.x, s.z, s.yaw);
  const on = { at: (x: number, z: number) => l.storm.fire.at(x, z), melt: l.eclipse.fire };
  const { far, home, turn } = SUNDISC;
  for (let k = 0; k < 5; k++) {
    const f = ((k + 0.5) / 5) * far;
    gobs(on, 0, f, b - (1 - f / far) * (home - turn) - 0.1, 8, 3.6, s.seed + k);
  }
}
/** Breakers from the rim to the heart, each lower and faster than it seems it should be. */
export function wellTides(l: Loom, s: S, a: number): void {
  for (let k = 0; k < 3; k++) {
    const b = a - k * 0.1;
    if (b <= 0) continue;
    const r = 1.4 + (DARKWELL.r - 2 - 1.4) * (1 - span(b, 0, 0.33) ** 1.4);
    l.eclipse.fire.curtain({
      ...{ x: s.x, z: s.z, yaw: 0, rx: r, rz: r, high: 3.4 + 0.4 * k, out: -Math.min(2.2, r * 0.6) },
      ...{ age: b, rise: 0.1, hang: 0.14, fall: 0.18, run: 0, seed: s.seed + k * 3 },
    });
  }
  // shut: what is under the pages shines out between them
  const seam = easedTo(a, 0.42, 0.54);
  if (seam <= 0) return;
  for (let k = 0; k < DARKWELL.cards; k++) {
    const turn = s.yaw + ((k + 0.5) / DARKWELL.cards) * Math.PI * 2;
    const to = castAhead({ x: s.x, z: s.z, yaw: turn }, DARKWELL.blast, 0);
    l.crack([s.x, s.z], to, 1.1 * seam, HUES.sun, seam, s.seed + k);
  }
  l.storm.glow(s.x, s.y + 0.8, s.z, 5 * seam, HUES.sun, 0.7 * seam);
}
/** Out again in two rollers, and a tide of frost before them that stiffens where it stops. */
export function wellBreaks(l: Loom, s: S, a: number): void {
  const { x, z, seed } = s;
  const { fire } = l.eclipse;
  const ran = (b: number): number => 1 - Math.exp(-3.4 * Math.max(0, b));
  const own = { x, z, yaw: 0, run: 0, rise: 0.15, hang: 0.22, fall: 0.5 };
  const near = 1.2 + 4.4 * ran(a);
  const far = 3.4 + 4.6 * ran(a - 0.14);
  fire.curtain({ ...own, rx: near, rz: near, high: 6.4, out: 2.8, age: a, seed });
  fire.curtain({ ...own, rx: far, rz: far, high: 4.4, out: 3, age: a - 0.14, seed: seed + 3 });
  const cold = 5.6 + 4.2 * ran(a - 0.24);
  l.tide.curtain({
    ...own,
    ...{ rx: cold, rz: cold, high: 3, out: 2.6, age: a - 0.24, hang: 0.85, seed: seed + 6 },
  });
  const rim = (u: number): [number, number] => [x + Math.cos(u * 6.283) * far, z + Math.sin(u * 6.283) * far];
  sparks(l, rim, 40, a - 0.1, seed);
  l.storm.fire.stand(x, z, 0);
  gobs({ at: (dx, dz) => l.storm.fire.at(dx, dz), melt: fire }, 0, 0, a, 44, 8, seed);
  for (let k = 0; k < 22; k++) {
    const turn = ((k + 0.6 * dice(k + seed, 1321)) / 22) * Math.PI * 2;
    const r = 5.2 + 1.6 * dice(k + seed, 1322);
    const [px, pz] = [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
    crustPlate(l.storm, px, pz, turn, a - 0.06, 1.1 + 1.3 * dice(k + seed, 1323), k + seed, 0.2, 0.6);
  }
}
/** Sparks that leave a wall of fire and are carried up and off, `at(u)` being its foot at 0..1. */
function sparks(l: Loom, at: (u: number) => readonly [number, number], n: number, a: number, seed: number): void {
  if (a <= 0 || a > 1.5) return;
  for (let k = 0; k < n; k++) {
    const [d1, d2, d3] = [dice(k + seed, 1351), dice(k + seed, 1352), dice(k + seed, 1353)];
    const b = a - 0.35 * d1;
    const life = 0.5 + 0.6 * d2;
    if (b <= 0 || b > life) continue;
    const [x, z] = at((k + d3) / n);
    const rise = 1.2 + (4 + 4 * d2) * (1 - Math.exp(-2.2 * b));
    const p = [x + Math.sin(b * 6 + k) * 0.5, groundY(x, z) + rise, z + Math.cos(b * 5 + k) * 0.5];
    l.glint(p, 0.45 + 0.35 * d3, HUES.fire, 1.6 * (1 - b / life));
  }
}
const SEAMS = 4;
/** The ground has been cut as well: it slips along the lines, and fire wells up out of them. */
export function cutFires(l: Loom, s: S, a: number): void {
  if (a <= 0 || a > 2.2) return;
  for (let k = 0; k < SEAMS; k++) {
    const d = (n: number): number => dice(k + s.seed, 1330 + n);
    const yaw = s.yaw + (k / SEAMS) * Math.PI + 0.3 * d(1);
    const [x, z] = castAhead({ x: s.x, z: s.z, yaw }, 0, (k % 2 ? 1 : -1) * (1 + 4 * d(2)));
    const half = s.size * (0.62 + 0.22 * d(3));
    const line = { x, z, yaw };
    const b = a - k * 0.022;
    l.eclipse.fire.curtain({
      ...line,
      ...{ rx: 0.15 + 0.75 * easedTo(b, 0, 0.6), rz: half, high: 4.6 + 1.6 * d(4), out: 1.9, age: b },
      ...{ rise: 0.12, hang: 0.2, fall: 0.5, run: 0.16, seed: s.seed + k * 5 },
    });
    sparks(l, (u) => castAhead(line, (2 * u - 1) * half, 0), 14, b, s.seed + k);
    const hot = 0.9 * (1 - easedTo(a, 0.7, 2));
    l.crack(castAhead(line, -half, 0), castAhead(line, half, 0), 1.5, HUES.coal, hot, s.seed + k);
    for (let i = 0; i < 8; i++) {
      const j = s.seed + k * 17 + i;
      const side = i % 2 ? 1 : -1;
      const [px, pz] = castAhead(line, (((i >> 1) + 0.5) / 2 - 1) * half * 0.9, side * 1.5);
      const away = Math.atan2(pz - z, px - x);
      crustPlate(l.storm, px, pz, away, b - 0.03, 1 + 1.3 * dice(j, 1341), j, 0.22, 0.7);
      if (i < 4) l.storm.dust(px, groundY(px, pz) + 0.6 + b, pz, 2 + 2 * b, j, 0.1 + b * 0.8);
    }
  }
  l.storm.glow(s.x, s.y + 1.5, s.z, MOMENT.r * 0.7, HUES.sun, 0.5 * flash(a, 0.25));
}
