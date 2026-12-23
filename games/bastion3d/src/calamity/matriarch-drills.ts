// The matriarch on show: one thing over and over instead of a free fight.
import { BITE, type MatriarchMove, SIPHON, SPIT } from '../data/calamity-matriarch.ts';
import { ARENA } from './arena.ts';
import type { Matriarch, MatriarchDrill } from './matriarch.ts';
import { comeOut } from './matriarch-birth.ts';

/** Out and home again. */
function pace(m: Matriarch, dt: number): void {
  const { x, z, yaw } = m.home;
  const far = Math.floor(ARENA.time / 11) % 2 ? -40 : 40;
  m.go(x + Math.sin(yaw) * far, z + Math.cos(yaw) * far, dt);
}
const NEAR: Partial<Record<MatriarchMove, number>> = { Bite: BITE.reach * 0.9, Sweep: 99, Siphon: SIPHON.reach * 0.8 };
function approach(m: Matriarch, move: MatriarchMove, dt: number): void {
  const { mark } = m;
  const { x, z } = m.home;
  if (!mark || Math.hypot(x - m.x, z - m.z) > 30) m.back(dt);
  else if (move === 'Frenzy' && m.frenzy > 0) m.hunt(dt);
  else if (m.distance(mark) > (NEAR[move] ?? SPIT.far)) m.go(mark.x, mark.z, dt);
  else if (move !== 'Sweep' && m.face(mark.x, mark.z, dt) > 0.08) m.go(mark.x, mark.z, dt);
  else m.start(move);
}
type Drill = (m: Matriarch, dt: number) => void;
const ALWAYS: Partial<Record<MatriarchDrill, Drill>> = {
  birth: comeOut,
  idle: (m) => m.stand(),
  alert: (m) => m.stand('Alert'),
  walk: pace,
  turn: (m, dt) => m.go(m.x + Math.cos(m.yaw) * 5, m.z - Math.sin(m.yaw) * 5, dt),
};
const ONCE: Partial<Record<MatriarchDrill, Drill>> = {
  hurt: (m) => m.begin('Hurt'),
  broken: (m) => m.start('Siphon'),
  death: (m) => m.fall(),
};
export function practise(m: Matriarch, drill: Exclude<MatriarchDrill, 'free'>, dt: number): void {
  const go = ALWAYS[drill] ?? (m.rest > 0 ? ALWAYS.idle : ONCE[drill]);
  if (go) go(m, dt);
  else approach(m, drill as MatriarchMove, dt);
}
