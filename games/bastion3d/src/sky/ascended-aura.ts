// The light the second form carries through his moves: claws, the falling star, four swords, the torn sky, the night.
import { END, TEAR } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { type Aura, CORE_AT, gather, HANDS, lightTrail, MAW, on, out, shaft, TIPS, way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import { hoop } from './boss-show.ts';
import { maw } from './dragon-show.ts';
import { BLUE, type Place3, STARLIGHT } from './tones.ts';
import { PALE, voltArc } from './volt.ts';

const claw =
  (hand: 0 | 1): Aura =>
  (s, f, b) => {
    const p = on(b, HANDS[hand]);
    s.glow(...p, 2.4, BLUE, 0.9 * way(f.t, 0.1, 0.5) * (1 - way(f.t, 0.7, 0.9)));
    lightTrail(s, b, 'claw', p, 1.9, f.t > 0.38 && f.t < 0.8 ? 1 : 0, 0.14);
  };
const dive: Aura = (s, f, b) => {
  const p = on(b, HANDS[0]);
  const u = way(f.t, 0.35, 1.8);
  const g = groundY(f.aim.x, f.aim.z);
  // the head he calls opens over the crowd, and comes down with him
  const size = 15 * out3(way(f.t, 0.7, 1.25) * 1.4);
  const drop = way(f.t, 1.86, 2.05) ** 2;
  if (f.t < 2.05) maw(s, f.aim.x, f.aim.z, f.yaw, 15 * (1 - drop), size, 0.5 + u);
  if (f.t < 1.86) {
    gather(s, p, 13, u, 46, 1.3);
    hoop(p, s.time * 1.5, 1.2 + 2.6 * (1 - u), 0.14, [0.5, 1.1, 2.1], u, s.time * 4, 3);
    // the ground under him knows
    for (let k = 0; k < 2; k++)
      s.ring(f.aim.x, g, f.aim.z, 10 * (1 - 0.55 * ((f.t * 1.4 + k / 2) % 1)), BLUE, k, 0.75 - 0.45 * u);
    return;
  }
  if (f.t > 2.12) return;
  const h = on(b, CORE_AT.J3);
  const [dx, dy, dz] = [h[0] - p[0], h[1] - p[1] + 1.5, h[2] - p[2]];
  const d = Math.hypot(dx, dy, dz) || 1;
  s.glow(...p, 5, BLUE, 1.2);
  for (let i = 0; i < 5; i++) {
    const [wx, wz] = [(dice(i, 2) - 0.5) * 0.8, (dice(i, 3) - 0.5) * 0.8];
    s.jet(...p, dx / d + wx, dy / d + 0.2, dz / d + wz, 7 + 4 * dice(i, 4), 1.4, i % 4 ? BLUE : STARLIGHT, i, 0.15);
  }
};
const swords: Aura = (s, f, b) => {
  for (const [k, a] of TIPS.J3.entries()) {
    const due = 0.8 + k * 0.15;
    const p = on(b, a);
    if (f.t < due) gather(s, p, 3.2, way(f.t, 0.15, due), 8, 0.9);
    else s.glow(...p, 5, BLUE, 1.6 * (1 - way(f.t, due, due + 0.25)));
  }
  const pull = way(f.t, 1.3, 2.05);
  if (pull > 0 && pull < 1) voltArc(on(b, HANDS[0]), on(b, HANDS[1]), s.time, 3, 1, pull, PALE);
};
const rend: Aura = (s, f, b) => {
  const p = on(b, MAW.J3);
  if (f.t < TEAR.from) gather(s, p, 7, way(f.t, 0.15, TEAR.from), 26);
  const v = way(f.t, TEAR.from, TEAR.to);
  const edge = (u: number): Place3 => {
    const q = out(f, [f.x, 0, f.z], TEAR.r, f.yaw + TEAR.half * (1 - 2 * u));
    q[1] = groundY(f.x, f.z) + 4;
    return q;
  };
  if (v > 0 && f.t < TEAR.to + 0.12) shaft(s, p, edge(v), 1.7, 1 - way(f.t, TEAR.to, TEAR.to + 0.12));
  if (f.t < 1.75 || f.t > TEAR.shut + 0.05) return;
  // he takes hold of both ends
  const u = way(f.t, 1.75, 2.3);
  for (const [k, a] of HANDS.entries()) {
    const h = on(b, a);
    for (let i = 0; i < 1; i++)
      voltArc(h, edge(k ? i * 0.12 : 1 - i * 0.12), s.time, k * 9 + i, 0.9, 0.5 + 0.5 * u, PALE);
    s.glow(...h, 2.8, BLUE, 1.1 * u);
  }
};
const finish: Aura = (s, f, b) => {
  const p = on(b, CORE_AT.J3);
  if (f.t < END.night) gather(s, p, 9, way(f.t, 0.1, END.night), 30, 1.2);
  if (f.t > END.burst + 0.1) return;
  const u = way(f.t, END.still, END.shut);
  const { x, z } = f.focus;
  const mid: Place3 = [x, groundY(x, z) + END.high, z];
  for (const [k, a] of HANDS.entries()) {
    const h = on(b, a);
    s.glow(...h, 1.6 + 2.6 * u, BLUE, 0.4 + 0.9 * u);
    if (u > 0) for (let i = 0; i < 2; i++) voltArc(h, mid, s.time, k * 11 + i * 5, 0.5 + 0.6 * u, 0.3 + 0.7 * u, PALE);
  }
  for (const a of TIPS.J3) s.glow(...on(b, a), 1.3 + 1.6 * u, BLUE, 0.35 + 0.8 * u);
  if (f.t > END.press) camShake(0.03 * way(f.t, END.press, END.burst));
};
const born: Aura = (s, f, b) => {
  for (const [k, a] of TIPS.J3.entries()) {
    const p = on(b, a);
    lightTrail(s, b, `tip${k}`, p, 2.6, f.t > 0.78 && f.t < 1.5 ? 1 : 0, 0.22);
    s.glow(...p, 2.6, BLUE, 1.2 * (1 - way(f.t, 0.9, 1.8)));
  }
  const p = on(b, CORE_AT.J3);
  s.glow(...p, 5 + 12 * way(f.t, 0.6, 0.92), BLUE, 1.7 * (1 - way(f.t, 0.92, 1.5)));
};
export const SECOND_AURAS: Record<string, Aura> = {
  Attack: claw(0),
  AttackL: claw(1),
  Dive: dive,
  Swords: swords,
  Rend: rend,
  End: finish,
  Born: born,
};
