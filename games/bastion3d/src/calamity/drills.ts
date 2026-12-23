// A calamity on show: one thing over and over instead of a free fight.
import { ARENA } from './arena.ts';
import type { Calamity } from './calamity.ts';

/** Out and home again. */
function pace(m: Calamity, dt: number): void {
  const { x, z, yaw } = m.home;
  const far = Math.floor(ARENA.time / 11) % 2 ? -40 : 40;
  m.go(x + Math.sin(yaw) * far, z + Math.cos(yaw) * far, dt);
}
type Drill = (m: Calamity, dt: number) => void;
const ALWAYS: Readonly<Record<string, Drill>> = {
  birth: (m) => m.comeOut(),
  idle: (m) => m.stand(),
  alert: (m) => m.stand('Alert'),
  walk: pace,
  turn: (m, dt) => m.go(m.x + Math.cos(m.yaw) * 5, m.z - Math.sin(m.yaw) * 5, dt),
};
const ONCE: Readonly<Record<string, Drill>> = {
  hurt: (m) => m.begin('Hurt'),
  broken: (m) => m.start(m.nature.broken.move),
  death: (m) => m.fall(),
  awaken: (m) => m.awaken(),
};
export function practise(m: Calamity, drill: string, dt: number): void {
  const go = ALWAYS[drill] ?? (m.rest > 0 ? ALWAYS.idle : ONCE[drill]);
  if (go) go(m, dt);
  else m.approach(drill, dt);
}
