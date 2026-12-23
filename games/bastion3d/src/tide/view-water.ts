// Water that is nobody's cast: drips and wet trails, the foot of the veil, the marks, and the splash of every hit.

import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { type Member, type Splash, TIDES } from './court.ts';
import { BALM, LUME, RED, SPUME, type Spray } from './spray.ts';

const s0 = (m: Member): number => m.s.id * 1.3;
/** The empress and her floating kin leave the ground damp. */
export function trail(s: Spray, m: Member, x: number, z: number): void {
  if (m.id === 'QE') s.wet(x, z, 0, 1.5, 0.16, 0.2, 0.4);
  if (m.id !== 'JA' && m.id !== 'QE') return;
  const t = s.time.value;
  const y = groundY(x, z);
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.55 + i / 4) % 1;
    const turn = i * 2.4 + s0(m) + Math.floor(t * 0.55 + i / 4);
    const h = (m.id === 'QE' ? 3.6 : 1.5) * (1 - u * u);
    s.drop(x + Math.cos(turn) * 0.7, y + h, z + Math.sin(turn) * 0.7, 0, -2 - u * 5, 0, 0.12, 0.8, SPUME);
  }
}

/** Where the veil meets the ground it splashes without end. */
export function foot(s: Spray, x: number, z: number): void {
  const t = s.time.value;
  s.wet(x, z, 1.9, 3.5, 0.75, 0.7, 0.3);
  for (let i = 0; i < 16; i++) {
    const u = (t * 1.5 + i / 16) % 1;
    const turn = i * 2.4 + Math.floor(t * 1.5 + i / 16);
    const [px, pz] = [x + Math.cos(turn) * 2.75, z + Math.sin(turn) * 2.75];
    s.gout(px, groundY(px, pz), pz, 0.9, 0.8, i, u);
  }
}

type Show = (s: Spray, e: Splash, a: number, y: number) => void;
const heal: Show = (s, e, a, y) => {
  s.ring(e.x, e.z, a, 0.25, 0.9, 0.7, 0.22, e.serial);
  for (let i = 0; i < 9; i++) {
    const u = a * 0.9 - i * 0.05;
    if (u <= 0 || u > 1) continue;
    const turn = i * 2.4 + u * 4;
    s.melt.gob(e.x + Math.cos(turn) * 0.55, y + u * 2.3, e.z + Math.sin(turn) * 0.55, 0, 3, 0, 0.15 * (1 - u), 0.6);
    s.halo(e.x + Math.cos(turn) * 0.55, y + u * 2.3, e.z + Math.sin(turn) * 0.55, 0.7, 0.6 * (1 - u), BALM);
  }
};
/** Chips of the broken plate, and the light that stays on the crack. */
const sunder: Show = (s, e, a, y) => {
  for (let i = 0; i < 9; i++) {
    const turn = e.yaw + i * 2.4;
    const v = 2.2 + (i % 4);
    const h = e.y + (3.5 + (i % 3) * 1.6) * a - 8.5 * a * a;
    if (h > 0 && a < 0.9)
      s.stones.push(
        e.x + Math.cos(turn) * v * a,
        y + h,
        e.z + Math.sin(turn) * v * a,
        0.2,
        0.09,
        0.16,
        turn,
        a * 9,
        a * 7,
        0,
      );
  }
  s.halo(e.x, y + e.y, e.z, 2.4, 0.9 * Math.exp(-a * 7), RED);
};
const block: Show = (s, e, a, y) => {
  const [dx, dz] = [Math.sin(e.yaw) * 2.4, Math.cos(e.yaw) * 2.4];
  s.scatter(e.x + dx, y + 1.9, e.z + dz, a, 7, 4, 3, 0.16, e.serial);
  s.halo(e.x + dx, y + 1.9, e.z + dz, 1.8, 0.45 * Math.exp(-a * 9), LUME);
};
const SPLASH: Partial<Record<Splash['kind'], Show>> = {
  burst: (s, e, a, y) => s.burst(e.x, y + (e.n < 1 ? e.y : 0), e.z, a, e.n * 1.25, e.serial, e.n >= 1),
  ring: (s, e, a) => {
    if (e.by === 'QE') s.ring(e.x, e.z, a, 0.8, e.n, 1.2, 0.3, e.serial);
  },
  heal,
  sunder,
  block,
};
export function splashes(s: Spray, lag: number, sees: (e: Splash) => boolean): void {
  for (const e of TIDES.splashes) {
    const a = TIDES.time - e.at - lag;
    if (a > 0 && a <= 2 && sees(e)) SPLASH[e.kind]?.(s, e, a, groundY(e.x, e.z));
  }
}
/** One pearl of water per tide mark circles whoever carries it. */
export function marks(s: Spray, lag: number): void {
  const t = s.time.value;
  for (const [key, m] of TIDES.marks) {
    const q = m.until - lag > TIDES.time ? foe(key) : undefined;
    if (!q) continue;
    const y = groundY(q.x, q.z) + q.y + 0.75;
    for (let i = 0; i < m.n; i++) {
      const turn = t * 3 + (i * 6.283) / m.n;
      const r = q.r + 0.32;
      s.melt.gob(
        q.x + Math.cos(turn) * r,
        y + Math.sin(t * 5 + i) * 0.08,
        q.z + Math.sin(turn) * r,
        0,
        1,
        0,
        0.2,
        0.92,
      );
      s.halo(q.x + Math.cos(turn) * r, y, q.z + Math.sin(turn) * r, 0.7, m.n === 3 ? 0.7 : 0.25);
    }
  }
}
