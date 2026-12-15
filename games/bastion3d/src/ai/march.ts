// Shared single-unit orders. Keep an existing path or target instead of repathing on every thought.
import { HERO_AI as A } from '../data/hero-ai.ts';
import type { SoldierId } from '../sim/ids.ts';
import type { Soldier } from '../units/units.ts';
import { nearestFree } from '../world/flow.ts';
import { blockedAt, cellIdx, cellX, cellZ } from '../world/grid.ts';
import { issue } from './issue.ts';

const ids: SoldierId[] = [];
const order = { t: 'order' as const, ids, kind: 'move' as 'attack' | 'move', x: 0, z: 0 };
const hold = { t: 'halt', ids, kind: 'hold' } as const;
const stop = { t: 'halt', ids, kind: 'stop' } as const;

export function go(s: Soldier, x: number, z: number, attack = false, rest = false): boolean {
  if (!blockedAt(x, z)) return walk(s, x, z, attack, rest);
  const at = cellIdx(x, z);
  const c = at >= 0 ? nearestFree(at) : -1;
  return c >= 0 && walk(s, cellX(c), cellZ(c), attack, rest);
}

function walk(s: Soldier, x: number, z: number, attack: boolean, rest: boolean): boolean {
  ids[0] = s.id;
  const kind = attack ? 'attack' : 'move';
  if ((s.x - x) ** 2 + (s.z - z) ** 2 <= A.arrived ** 2) {
    if (rest) return s.order.kind === 'hold' || !issue(hold);
    if (!attack && s.order.kind !== 'stop') return !issue(stop);
    if (!attack || s.tid !== -1 || s.order.kind === 'stop') return true;
  }
  if (
    s.order.kind === kind &&
    (s.order.x - x) ** 2 + (s.order.z - z) ** 2 <= A.arrived ** 2 &&
    (s.path || s.tid !== -1)
  )
    return true;
  order.kind = kind;
  order.x = x;
  order.z = z;
  return !issue(order);
}
