// Wind hits a different target without re-entering normal attack procs. Winter tags belong to this knight.
import { SETS } from '../data/sets.ts';
import { E, EV } from '../sim/events.ts';
import type { Soldier } from '../units/units.ts';
import { Z, ZSTATE, zGather, zHitD2, zHits } from '../zombies/zombies.ts';
import { heroHit } from './legend.ts';
import { setLive } from './sets.ts';

function nearest(x: number, z: number, r: number, skip = -1): number {
  const n = zGather(x, z, r);
  const hits = zHits();
  const d = zHitD2();
  let best = r * r;
  let at = -1;
  for (let j = 0; j < n; j++) {
    const i = hits[j];
    if (i === skip || Z.state[i] === ZSTATE.dying || d[j] > best) continue;
    best = d[j];
    at = i;
  }
  return at;
}
export function windBlade(s: Soldier | undefined, target: number, r = 0): void {
  if (!s || setLive('wind') < 3) return;
  const primary = target < 0 ? nearest(s.x, s.z, r) : target;
  if (primary < 0) return;
  const S = SETS.wind;
  const i = nearest(Z.x[primary], Z.z[primary], S.r, primary);
  if (i < 0) return;
  heroHit(i, s.def.dmg * S.hit, s.def.atkType, true);
  EV.emit(E.relic, Z.x[i], 0, Z.z[i], 1, 2);
}
