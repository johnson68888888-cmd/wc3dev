// Win and loss by faction (design/horde-buildings.md 2.4): a faction is out once one of its registry lose rules holds;
// the person at this computer loses when every faction on their side is out, and wins when every enemy is.

import { BLD, type Building } from '../buildings/buildings.ts';
import { FACTION_COUNT, FACTIONS } from '../data/factions.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { HUMAN, isAlly, isEnemy } from './faction.ts';
import { G, gameOver } from './game-state.ts';

/** Ends the game for the human if a side is all out. */
function settle(): void {
  let mine = true;
  let theirs = true;
  for (let f = 0; f < FACTION_COUNT; f++) {
    if (isAlly(HUMAN, f) && !G.out[f]) mine = false;
    if (isEnemy(HUMAN, f) && !G.out[f]) theirs = false;
  }
  if (mine) gameOver(false);
  else if (theirs) gameOver(true);
}

function knockOut(f: number): void {
  if (G.out[f]) return;
  G.out[f] = true;
  settle();
}

/** The boss is on the field (out and not dead). */
const bossUp = (): boolean => G.bossId >= 0 && !G.bossDead;

/** Building b fell (bDestroy, not a quiet removal): its faction is out if b was the last of a 'fallen' rule's keys
 *  (with `boss`, once the boss is also down). */
export function buildingLost(b: Building): void {
  for (const r of FACTIONS[b.f].lose) {
    if (r.kind !== 'fallen' || !r.keys.includes(b.def.key)) continue;
    if (BLD.some((o) => o.alive && o.f === b.f && r.keys.includes(o.def.key))) continue;
    if (r.boss && bossUp()) G.fellAll[b.f] = true;
    else knockOut(b.f);
  }
}

/** The waves are spent: the final wave is out, the boss is dead and no wave zombie is left (G.waveLeft counts them
 *  once the rest holds). */
function wavesSpent(): boolean {
  if (!G.finalSpawned || !G.bossDead || G.spawnQ.length) return false;
  let left = 0;
  for (let i = 0; i < Z.n; i++) if (Z.wave[i] > 0 && Z.state[i] !== ZSTATE.dying) left++;
  G.waveLeft = left;
  return left === 0;
}

/** Each step, after the waves: factions whose 'waves' rule holds, or whose keys all fell and the boss is down, are
 *  out. */
export function outcomeStep(): void {
  if (G.over) return;
  for (let f = 0; f < FACTION_COUNT && !G.over; f++) {
    if (G.fellAll[f] && !bossUp()) knockOut(f);
    for (const r of FACTIONS[f].lose) if (r.kind === 'waves' && !G.out[f] && wavesSpent()) knockOut(f);
  }
}
