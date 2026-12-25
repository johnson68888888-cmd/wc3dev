// The soldier's side of what enemies leave on it, once a step: every ailment runs down, and an open wound bleeds.
import { ailmentStep } from './ailments.ts';
import { type Soldier, uDamage } from './units.ts';

const TICK = 0.5;
export function woundStep(s: Soldier, dt: number): void {
  const was = s.bleed;
  ailmentStep(s, dt);
  // each half second still to come is one tick
  if (was > 0 && Math.ceil(was / TICK) !== Math.ceil(s.bleed / TICK)) uDamage(s, s.bleedBy * TICK, 'magic');
}
