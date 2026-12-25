// Win and loss by faction (design/horde-buildings.md 2.4): a faction is out once one of its registry lose rules holds;
// the person at this computer loses when every faction on their side is out, and wins when every enemy is.

import { horde } from '../ai/horde-state.ts';
import { finalBossDown, inHell } from '../boss/hell.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { FACTION_COUNT, FACTIONS } from '../data/factions.ts';
import { calamitiesLoom } from '../unsealed/seal.ts';
import { fDist } from '../world/flow.ts';
import { cellIdx } from '../world/grid.ts';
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

/** After a Hell breach only wavesSpent can end the siege, even if both bosses die first. */
const razeBlocked = (): boolean =>
  calamitiesLoom() || G.siege.ruin !== undefined || ((G.bossId >= 0 || inHell()) && !finalBossDown());

/** Building b fell (bDestroy, not a quiet removal): its faction is out if b was the last of a 'fallen' rule's keys
 *  (with `boss`, once the boss is also down). */
export function buildingLost(b: Building): void {
  if (G.rules.endless && b.def.lair) {
    knockOut(b.f);
    return;
  }
  for (const r of FACTIONS[b.f].lose) {
    if (r.kind !== 'fallen' || !r.keys.includes(b.def.key)) continue;
    if (BLD.some((o) => o.alive && o.f === b.f && r.keys.includes(o.def.key))) continue;
    if (r.boss && razeBlocked()) G.fellAll[b.f] = true;
    else knockOut(b.f);
  }
}

/** Zombie i stands where no way leads to the city (a pocket closed by trees, cliffs or water). */
function cutOff(i: number): boolean {
  const c = cellIdx(Z.x[i], Z.z[i]);
  return c >= 0 && fDist[c] === Number.POSITIVE_INFINITY;
}

/** The waves are spent: the final wave is out, the boss is dead and no wave zombie that can reach the city is left
 *  (G.waveLeft counts them once the rest holds). */
function wavesSpent(): boolean {
  if (G.rules.endless) return false;
  if (!G.finalSpawned || G.spawnQ.length || !finalBossDown() || calamitiesLoom()) return false;
  // Finished products may still be queued at their doors while the crowd is full.
  let left = horde()?.industry.jobs.length ?? 0;
  for (let i = 0; i < Z.n; i++) if (Z.wave[i] > 0 && Z.state[i] !== ZSTATE.dying && !cutOff(i)) left++;
  G.waveLeft = left;
  return left === 0;
}

/** Each step, after the waves: factions whose 'waves' rule holds, or whose keys all fell and the boss is down, are
 *  out. */
export function outcomeStep(): void {
  if (G.over) return;
  for (let f = 0; f < FACTION_COUNT && !G.over; f++) {
    if (G.fellAll[f] && !razeBlocked()) knockOut(f);
    const { lose } = FACTIONS[f];
    for (let i = 0; i < lose.length; i++) if (lose[i].kind === 'waves' && !G.out[f] && wavesSpent()) knockOut(f);
  }
}
