// A short visual lead-in from the recessed threshold. Never delay targetability, orders or hit reactions.
import { BLD_RULES } from '../data/building-rules.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from './units.ts';

const exits = new WeakMap<Soldier, number>();
export function exitDoor(x: number, z: number): void {
  const s = SOL.findLast((u) => u.alive && Math.abs(u.x - x) < 0.001 && Math.abs(u.z - z) < 0.001);
  if (s) exits.set(s, G.time);
}
export function emerging(s: Soldier): number {
  const start = exits.get(s);
  if (start === undefined) return 0;
  const f = (G.time - start) / 0.46;
  if (f < 0 || f >= 1 || s.hp < s.def.hp || s.mode === ANIM.attack || !s.alive) {
    exits.delete(s);
    return 0;
  }
  // The head clears the arch at the edge of the four-cell footprint.
  return BLD_RULES.doorOut * (1 - f) * (1 - f * f);
}
