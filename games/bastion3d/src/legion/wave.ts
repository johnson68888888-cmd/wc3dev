// Attach a produced unit to its authored combat rig.
import { HOST } from '../data/legion.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';

export function enlist(i: number, slot: number): void {
  const unit = HOST[slot - 1];
  const base = ZT[Z.type[i]];
  Z.host[i] = slot;
  Z.hp[i] = Z.mhp[i] = (Z.mhp[i] * unit.hp * Math.min(1, 0.35 * G.diff)) / base.hp;
  Z.sc[i] = Math.min(2.4, unit.height / (Z.type[i] === ZTYPE.fat ? 2.66 : 1.9));
  G.cohorts[Z.id[i]] = { move: -1, ready: [0, 0, 0, 0], reach: 0, hits: [], count: 0, marks: {}, after: [] };
}
