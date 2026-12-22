// Scout along rotating compass bearings between waves. Unknown terrain is handed to a normal move command.

import { BLD } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { ARMY, PHASE } from '../data/army.ts';
import { RECON as R } from '../data/recon.ts';
import { G } from '../sim/game-state.ts';
import { popUsed, type Soldier } from '../units/units.ts';
import { CAMP, HALF } from '../world/grid.ts';
import { explored } from '../world/vision.ts';
import type { ArmyState } from './army-state.ts';
import { travel } from './commander.ts';
import { issue } from './issue.ts';

export function patrolPoint(side: number, distance: number = R.distance): { x: number; z: number } {
  const angle = (side * Math.PI) / 4;
  const clip = (n: number) => Math.max(-HALF + R.near, Math.min(HALF - R.near, n));
  return { x: clip(CAMP.x + Math.sin(angle) * distance), z: clip(CAMP.z - Math.cos(angle) * distance) };
}
export function scoutReserve(a: ArmyState, s: Soldier, q: number, k: number): boolean {
  if (s.enter >= 0 || q !== ARMY.sortie || k) return false;
  if (
    a.phase !== PHASE.grow ||
    G.time < R.minTime ||
    G.night ||
    a.breach >= 0 ||
    a.push ||
    a.nest >= 0 ||
    (a.camp >= 0 && G.wave > 0) ||
    s.def.key !== 'ranger' ||
    popUsed(s.f) < R.reserve ||
    s.hp < s.def.hp * (1 - ARMY.wound)
  )
    return false;
  const p = patrolPoint((G.seed + G.wave * 3) % 8, G.wave ? R.short : R.distance);
  if (explored(p.x, p.z) || travel(s, p.x, p.z) + R.returnMargin >= G.nextWave - G.time) return false;
  if (s.order.kind === 'move' && s.order.x === p.x && s.order.z === p.z && s.path) return true;
  return !issue({ t: 'order', ids: [s.id], kind: 'move', ...p });
}
const rankOf = (key: string, stage: number) =>
  key.startsWith('F') ? 5 + stage : key === 'T03' ? 4 : key === 'R03' ? 3 : 1;
export function raidTarget(s: Soldier): number {
  let target = -1;
  let best = -1;
  for (const r of G.siege.intel ?? []) {
    const b = BLD[r.id];
    if (
      !b?.alive ||
      !inspectable(b) ||
      !/^[FRT]/.test(r.key) ||
      travel(s, r.x, r.z) + R.returnMargin > G.nextWave - G.time
    )
      continue;
    const rank = rankOf(r.key, r.stage);
    if (rank > best) {
      target = r.id;
      best = rank;
    }
  }
  return target;
}
