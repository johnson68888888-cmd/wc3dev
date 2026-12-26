// Never path around unseen guards. Use the unobstructed side of the nearest visible threat ahead.
import { RECON as R } from '../data/recon.ts';
import { canHit, HUMAN } from '../sim/faction.ts';
import type { Soldier } from '../units/units.ts';
import { HALF } from '../world/grid.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import { issue } from './issue.ts';

function skirt(s: Soldier, x: number, z: number): { x: number; z: number } | undefined {
  const n = zGather(s.x, s.z, R.avoid);
  const hits = zHits();
  const dx = x - s.x;
  const dz = z - s.z;
  let pick = -1;
  let best = R.avoid ** 2;
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (!zInSight(i) || Z.state[i] === ZSTATE.dying || !canHit(HUMAN, Z.f[i])) continue;
    const u = Z.x[i] - s.x;
    const v = Z.z[i] - s.z;
    const d = u * u + v * v;
    if (d >= best || dx * u + dz * v <= 0) continue;
    best = d;
    pick = i;
  }
  if (pick < 0) return;
  const sign = (Z.x[pick] - s.x) * dz > (Z.z[pick] - s.z) * dx ? 1 : -1;
  const l = R.sidestep / Math.hypot(dx, dz);
  const u = s.x + l * (dx / 2 - dz * sign);
  const v = s.z + l * (dz / 2 + dx * sign);
  if (Math.max(Math.abs(u), Math.abs(v)) < HALF - 1) return { x: u, z: v };
  return undefined;
}

export function scoutMove(s: Soldier, x: number, z: number): boolean {
  if (s.order.kind === 'move' && Math.hypot(s.order.x - x, s.order.z - z) < 1 && s.path) return true;
  return !issue({ t: 'order', ids: [s.id], kind: 'move', x, z });
}
/** Onwards to (x, z), round whatever stands in the way. */
export function scoutWalk(s: Soldier, x: number, z: number): boolean {
  const round = skirt(s, x, z);
  return round ? scoutMove(s, round.x, round.z) : scoutMove(s, x, z);
}
