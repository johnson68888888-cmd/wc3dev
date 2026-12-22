// Keep returning detachments off the dispatch list until they have reached shelter and recovered.
import { ARMY as A } from '../data/army.ts';
import { HEAL } from '../data/camp-heal.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import type { ArmyState } from './army-state.ts';
import { go } from './march.ts';

type Party = ArmyState['patrol'];
function stillOut(p: Party, id: number) {
  return p.ids.includes(id) || p.hunt.ids.includes(id) || p.far.id === id || p.far.wing.includes(id);
}

export function rotateField(a: ArmyState, plan: (a: ArmyState) => void): void {
  const p = a.patrol;
  const returning = p.returning;
  const before = [...p.ids, ...p.hunt.ids, ...p.far.wing, p.far.id];
  for (let i = returning.length - 1; i >= 0; i--) {
    const s = SOL.find((u) => u.id === returning[i] && u.alive && u.ai && u.f === HUMAN && !u.dying);
    if (!s || rested(a, s)) returning.splice(i, 1);
  }
  plan(a);
  for (const id of before) {
    if (id < 0 || stillOut(p, id) || returning.includes(id)) continue;
    const s = SOL.find((u) => u.id === id && u.alive && u.ai && u.f === HUMAN);
    if (s && !rested(a, s)) returning.push(id);
  }
}
function rested(a: ArmyState, s: Soldier) {
  if (G.finalSpawned || a.breach >= 0) return true;
  const d = Math.hypot(s.x - CAMP.x, s.z - CAMP.z);
  if (s.hp >= s.def.hp * A.returnHealth) return d <= A.pressureRange;
  return d <= HEAL.r && a.sides.some((v) => v.pressure > 0 && v.distance < A.reserveRange ** 2);
}
export function restAtKeep(a: ArmyState, s: Soldier): boolean {
  if (a.breach >= 0 || G.finalSpawned || !a.patrol.returning.includes(s.id)) return false;
  const angle = (s.slot * Math.PI) / 4;
  go(s, CAMP.x + Math.cos(angle) * (HEAL.r - 1), CAMP.z + Math.sin(angle) * (HEAL.r - 1), false, true);
  return true;
}
