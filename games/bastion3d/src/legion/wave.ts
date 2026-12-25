// Attach a produced unit to its authored combat rig.
import { HOST } from '../data/legion.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';

export function enlist(i: number, slot: number): void {
  // the colony's own troops: a share of their health by the difficulty
  Z.hp[i] = Z.mhp[i] = (Z.mhp[i] * HOST[slot - 1].hp * Math.min(1, 0.35 * G.diff)) / ZT[Z.type[i]].hp;
  embody(i, slot);
}
/** The actor a champion or a leader of the crowd fights as; its rank goes on deciding its health and its bounty. */
export function enthrone(i: number, id: 'C01' | 'C02'): void {
  embody(i, HOST.findIndex((h) => h.id === id) + 1);
}
function embody(i: number, slot: number): void {
  const unit = HOST[slot - 1];
  Z.host[i] = slot;
  Z.sc[i] = Math.min(2.4, unit.height / (Z.type[i] === ZTYPE.fat ? 2.66 : 1.9));
  G.cohorts[Z.id[i]] = { move: -1, ready: [0, 0, 0, 0], reach: 0, hits: [], count: 0, marks: {}, after: [] };
}
