// How the matriarch leaves her nest: her eyes come up to its mouth, she stops, and three pulls of her claws drag the
// whole of her into the open, where she screams.
import { ARENA } from './arena.ts';
import type { Matriarch } from './matriarch.ts';
import { NEST, nestAge } from './nest.ts';

const LOOKS = 0.9;
export const LUNGES = 1.4;
const PULLS = 3;
export const HEAVE = 0.52;
/** Metres she creeps before she stops, and in all. */
const [CREEP, WHOLE] = [6, 34];

/** Metres out of the dark at age `a`: a pull is a jerk that dies away before the next. */
function wayOut(a: number): number {
  if (a < LUNGES) return CREEP * Math.min(1, a / LOOKS);
  const u = (a - LUNGES) / HEAVE;
  const k = Math.min(PULLS, Math.floor(u));
  return CREEP + ((WHOLE - CREEP) * (k + (k < PULLS ? 1 - (1 - (u - k)) ** 2.2 : 0))) / PULLS;
}
export function climbOut(m: Matriarch, dt: number): void {
  const { state } = NEST;
  if (state !== 'out') {
    m.stand(state === 'wait' ? 'Alert' : 'Idle');
    return;
  }
  const a = nestAge(ARENA.time);
  const by = wayOut(a) - wayOut(Math.max(0, a - dt));
  m.x += Math.sin(m.yaw) * by;
  m.z += Math.cos(m.yaw) * by;
  m.walked += by;
  if (a > LUNGES + HEAVE * PULLS) {
    m.drill = 'free';
    m.begin('Frenzy');
  } else m.stand(by > 0.001 ? 'Walk' : 'Alert');
}
