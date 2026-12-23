// What the second form carries through his moves: claws, himself as a star, the one sword, the field in his hands, and
// the sun between his wings.
import { END, INVERT, STARFALL, VERDICT } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { type Aura, CORE_AT, gather, HANDS, lightTrail, on, TIPS, way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import type { Emperor } from './emperor.ts';
import type { Body } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { BLUE, type Place3, part, SOLAR, STARLIGHT } from './tones.ts';
import { PALE, voltArc } from './volt.ts';

const both = (b: Body): Place3 => part(on(b, HANDS[0]), on(b, HANDS[1]), 0.5);
const claw =
  (hand: 0 | 1): Aura =>
  (s, f, b) => {
    const p = on(b, HANDS[hand]);
    s.glow(...p, 2.2, STARLIGHT, 0.9 * way(f.t, 0.1, 0.5) * (1 - way(f.t, 0.6, 0.75)));
    lightTrail(s, b, 'claw', p, 1.4, f.t > 0.4 && f.t < 0.7 ? 1 : 0, 0.1);
  };
/** On the ground where he will come down: its light grows, and what is loose on it begins to shake. */
function doomed(s: Tempest, f: Emperor): void {
  const { x, z } = f.aim;
  const y = groundY(x, z);
  const u = way(f.t, 0.9, STARFALL.strike);
  s.glow(x, y + 0.4, z, 3 + 6 * u, SOLAR, 0.5 * u * u);
  // it melts from the middle before he is there
  s.cosmos.glass(x, z, 1.5 + 7 * u, 0.25 + 0.5 * u * u, 0.85 * way(f.t, 0.9, 1.3));
  for (let i = 0; i < 26; i++) {
    const far = 10 * Math.sqrt(dice(i, 1));
    const [gx, gz] = [x + Math.cos(i * 2.4) * far, z + Math.sin(i * 2.4) * far];
    const hop = u * (0.5 + 1.6 * dice(i, 2)) * Math.abs(Math.sin(s.time * (9 + 5 * dice(i, 3)) + i));
    const big = 0.14 + 0.22 * dice(i, 4);
    s.fire.rock.push(gx, groundY(gx, gz) + hop, gz, big, big, big, i, hop * 2, i, 0);
  }
  camShake(0.02 * u * u);
}
const dive: Aura = (s, f, b) => {
  const p = on(b, CORE_AT.J3);
  if (f.t < STARFALL.leave) {
    gather(s, [f.x, groundY(f.x, f.z) + 1, f.z], 7, way(f.t, 0.05, 0.45), 22);
    return;
  }
  if (f.t < 0.9) s.beam([p[0], p[1] - 14, p[2]], p, 2.6, STARLIGHT, 3, 0.2);
  if (f.t > 0.9 && f.t < STARFALL.strike) doomed(s, f);
  if (f.t < 2 || f.t > STARFALL.strike) return;
  // the star, and he in the middle of it
  s.cosmos.sun(p[0], p[1] - 0.5, p[2], 4.6, s.time, 1, 0.32);
  s.glow(...p, 9, SOLAR, 1.1);
  for (let i = 0; i < 9; i++) {
    const [wx, wz] = [(dice(i, 2) - 0.5) * 0.35, (dice(i, 3) - 0.5) * 0.35];
    s.jet(
      p[0] + wx * 5,
      p[1] + 1,
      p[2] + wz * 5,
      wx,
      1,
      wz,
      15 + 9 * dice(i, 4),
      3.4,
      i % 3 ? SOLAR : STARLIGHT,
      i,
      0.2,
    );
  }
};
/** Which way the sword points at `t`: radians up from straight ahead. */
function swing(t: number, high: number): number {
  const back = 1.62 + 0.42 * way(t, 1.5, 1.98);
  const low = -Math.asin(Math.min(0.9, (high - 0.4) / VERDICT.blade));
  const u = way(t, 1.99, VERDICT.falls);
  return back + (low - back) * u ** 1.7;
}
/** The four wings give up their light, feather by feather. */
function feed(s: Tempest, f: Emperor, b: Body, h: Place3): void {
  const fed = way(f.t, 0.35, 1.5);
  if (f.t >= 1.9) return;
  for (const [k, a] of TIPS.J3.entries()) {
    const p = on(b, a);
    s.glow(...p, 2.4, STARLIGHT, 0.8 * (1 - fed) + 0.2);
    for (let i = 0; i < 7; i++) {
      const v = (s.time * 1.5 + i / 7 + k * 0.13) % 1;
      const q = part(p, h, v);
      s.glow(q[0], q[1] + 2.4 * Math.sin(Math.PI * v), q[2], 0.5 + 0.7 * v, STARLIGHT, 1.7 * fed);
    }
  }
}
/** The sword goes out in motes that rise off it. */
function motes(s: Tempest, tip: (t: number, d: number) => Place3, t: number, long: number, gone: number): void {
  for (let i = 0; i < 44; i++) {
    const [x, y, z] = tip(t, long * dice(i, 41));
    const up = gone * (1 + 5 * dice(i, 42));
    s.glow(
      x + (dice(i, 43) - 0.5) * 3,
      y + up,
      z + (dice(i, 44) - 0.5) * 3,
      0.5 + 0.7 * dice(i, 45),
      STARLIGHT,
      1.7 * (1 - gone),
    );
  }
}
const verdict: Aura = (s, f, b) => {
  const h = both(b);
  feed(s, f, b, h);
  if (f.t < VERDICT.drawn) return;
  const broken = way(f.t, 2.85, 3.15);
  if (broken >= 1) return;
  const long = VERDICT.blade * way(f.t, VERDICT.drawn, 1.45) ** 0.6;
  const [fx, fz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
  const high = h[1] - groundY(f.x, f.z);
  const tip = (t: number, d: number): Place3 => {
    const a = swing(t, high);
    return [h[0] + fx * Math.cos(a) * d, h[1] + Math.sin(a) * d, h[2] + fz * Math.cos(a) * d];
  };
  const end = tip(f.t, 1);
  const heat = 0.55 + 1.3 * (1 - way(f.t, 1.3, 1.7)) + 1.2 * way(f.t, 1.9, 2.1) * (1 - way(f.t, 2.3, 2.7));
  s.relics.verdict.put(
    tip(f.t, long * 0.42),
    [h[0] - end[0], h[1] - end[1], h[2] - end[2]],
    f.yaw + Math.PI / 2,
    long,
    0.6 * long * (1 - broken),
    heat,
  );
  if (f.t < 1.5) s.glow(...tip(f.t, long), 4, STARLIGHT, 1.3);
  for (const [i, d] of [0.96, 0.86, 0.76, 0.66, 0.56].entries())
    lightTrail(s, b, `edge${i}`, tip(f.t, long * d), 3.4 * d, f.t > 1.99 && f.t < 2.2 ? 1 : 0, 0.13);
  if (broken > 0) motes(s, tip, f.t, long, broken);
  camShake(0.025 * way(f.t, 1.2, 1.95) * (f.t < 2 ? 1 : 0));
};
const invert: Aura = (s, f, b) => {
  const u = way(f.t, 0.2, 2.4);
  const gone = way(f.t, INVERT.down, INVERT.down + 0.3);
  for (const [k, a] of HANDS.entries()) {
    const p = on(b, a);
    s.glow(...p, 1.3 + 0.9 * u, BLUE, (0.5 + 0.7 * u) * (1 - gone));
    lightTrail(s, b, `palm${k}`, p, 2, f.t > 2.5 && f.t < 2.85 ? 1 : 0, 0.12);
  }
  if (f.t > INVERT.lift && f.t < INVERT.down) camShake(0.02 * u);
};
/** The stars on their way into the sun: long threads from all over the sky, more and faster. */
function drawnIn(s: Tempest, p: Place3, u: number): void {
  for (let i = 0; i < 46; i++) {
    const v = (s.time * (0.35 + 0.75 * u) + dice(i, 1)) % 1;
    const far = 3 + 25 * (1 - v) ** 1.4;
    const turn = i * 2.4 + v * 1.7;
    const tilt = -0.35 + 1.5 * dice(i, 2);
    const at = (r: number): Place3 => [
      p[0] + Math.cos(turn) * Math.cos(tilt) * r,
      p[1] + Math.sin(tilt) * r * 0.8,
      p[2] + Math.sin(turn) * Math.cos(tilt) * r,
    ];
    const q = at(far);
    s.glow(...q, 0.55 + 0.5 * v, STARLIGHT, 1.9 * v * u);
    if (i % 3 === 0) s.beam(at(far + 1 + 5 * v), q, 0.4, STARLIGHT, i, 1 - 0.75 * v * u);
  }
}
/** Where he had the sun when he began to bring it down, for each of his bodies. */
const held = new WeakMap<Body, Place3>();
/** Radians it has turned by `t`: slowly in his hand, hard on the ground, hardest before the last blow. */
const spun = (t: number): number => 0.7 * t + 9 * way(t, END.cast, END.land) + 26 * way(t, END.land, END.burst) ** 1.35;
/** What it tears out of the ground and flings back past him and to both sides. */
function grind(s: Tempest, f: Emperor, x: number, z: number, u: number): void {
  const [dx, dz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
  const g = groundY(x, z);
  s.fire.field.ring(x, z, 0, 3.6, 0, 1, 0.9, 1);
  for (let i = 0; i < 64; i++) {
    const v = (s.time * (1.1 + 0.7 * dice(i, 1)) + dice(i, 2)) % 1;
    const a = v * 0.95;
    const side = dice(i, 3) * 2 - 1;
    const back = 5 + 11 * dice(i, 4);
    const out = side * 13;
    const up = 7 + 12 * dice(i, 5);
    const [px, pz] = [
      x + dz * (side * 4 + out * a) - dx * (1 + back * a),
      z - dx * (side * 4 + out * a) - dz * (1 + back * a),
    ];
    const y = g + 0.4 + up * a - 14 * a * a;
    if (y < g) continue;
    if (i % 2) s.glow(px, y, pz, 0.5 + 0.8 * dice(i, 6), SOLAR, 2 * (1 - v));
    else {
      const big = 0.3 + 0.8 * dice(i, 7) ** 2;
      s.fire.rock.push(px, y, pz, big, big * 0.7, big, i + a * 9, a * 7, i, 1 - v);
    }
  }
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const [px, pz] = [x + dz * side * 4.2, z - dx * side * 4.2];
    const lean = 0.5 + 0.7 * dice(i, 8);
    const flick = (s.time * 3.1 + dice(i, 9)) % 1;
    s.jet(
      px,
      g,
      pz,
      dz * side - dx * lean,
      0.55 + 0.4 * dice(i, 10),
      -dx * side - dz * lean,
      (6 + 6 * u) * (0.6 + 0.4 * flick),
      2.4,
      SOLAR,
      i,
      0.15 + 0.5 * flick,
    );
    s.dust(px - dx * 4 * flick, g + 1 + 3 * flick, pz - dz * 4 * flick, 3 + 4 * flick, i, 0.1 + 0.8 * flick);
  }
}
/** Under his palm: down from over his head, over the ground, and into it. */
function borne(s: Tempest, f: Emperor, b: Body, from: Place3): void {
  const [x, z] = [f.x + Math.sin(f.yaw) * END.arm, f.z + Math.cos(f.yaw) * END.arm];
  const g = groundY(x, z);
  const u = way(f.t, END.land, END.burst);
  const last = way(f.t, END.burst - 0.08, END.burst);
  const p = part(from, [x, g + END.sun * (0.9 - 0.3 * u - 0.35 * last), z], way(f.t, END.cast, END.land) ** 1.4);
  const r = END.sun * (1 + 0.1 * u);
  s.cosmos.sun(...p, r, s.time, 1.15 + 0.35 * u);
  s.cosmos.roll(f.yaw, spun(f.t), 0.25 + 0.75 * way(f.t, END.cast, END.land + 0.2));
  s.glow(...p, r * 2.7, SOLAR, 0.35 + 0.3 * u);
  const h = on(b, HANDS[0]);
  s.glow(...h, 3, STARLIGHT, 0.9);
  for (let k = 0; k < 4; k++) voltArc(h, part(p, h, 0.3 + 0.1 * k), s.time, 7 + k * 5, 1.1, 0.9, PALE);
  if (f.t < END.land) return;
  grind(s, f, x, z, u);
  camShake(0.03 + 0.04 * u);
}
const finish: Aura = (s, f, b) => {
  const heart = on(b, CORE_AT.J3);
  if (f.t < END.night) gather(s, heart, 9, way(f.t, 0.1, END.night), 30, 1.2);
  if (f.t < 1.6 || f.t > END.burst) return;
  if (f.t > END.cast) {
    borne(s, f, b, held.get(b) ?? heart);
    return;
  }
  const u = way(f.t, 1.6, 4.3);
  const h = on(b, HANDS[0]);
  // it only ever grows, a jump with every gulp of stars
  const gulp = Math.max(0, Math.sin(f.t * (5 + 3 * u))) ** 3;
  const r = 0.4 + (END.sun - 0.4) * u ** 0.85 + 0.22 * gulp * u * (1 - u);
  const p: Place3 = [h[0], h[1] + r + 0.5, h[2]];
  held.set(b, p);
  s.cosmos.sun(...p, r, s.time, 1 + 0.2 * u + 0.2 * gulp);
  s.cosmos.roll(f.yaw, spun(f.t), 0.25 * u);
  s.glow(...p, 2.5 * r + 1, SOLAR, 0.3 + 0.2 * u);
  drawnIn(s, p, way(f.t, 1.6, 2.6) * (1 - way(f.t, 4.2, 4.5)));
  s.glow(...h, 1.6 + u, SOLAR, 0.6 + 0.6 * u);
  for (const a of TIPS.J3) {
    const q = on(b, a);
    s.glow(...q, 1.2 + u, SOLAR, 0.3 + 0.5 * u);
    if (u > 0.1) voltArc(q, part(p, q, 0.25), s.time, 11 * a[1], 0.5, 0.3 * u, PALE);
  }
  camShake(0.025 * way(f.t, END.press, END.cast));
};
const born: Aura = (s, f, b) => {
  for (const [k, a] of TIPS.J3.entries()) {
    const p = on(b, a);
    lightTrail(s, b, `tip${k}`, p, 2.6, f.t > 0.78 && f.t < 1.5 ? 1 : 0, 0.22);
    s.glow(...p, 2.6, STARLIGHT, 1.2 * (1 - way(f.t, 0.9, 1.8)));
  }
  const p = on(b, CORE_AT.J3);
  s.glow(...p, 5 + 12 * out3(way(f.t, 0.6, 0.92)), STARLIGHT, 1.4 * (1 - way(f.t, 0.92, 1.5)));
};
export const SECOND_AURAS: Record<string, Aura> = {
  Attack: claw(0),
  AttackL: claw(1),
  Dive: dive,
  Verdict: verdict,
  Invert: invert,
  End: finish,
  Born: born,
};
