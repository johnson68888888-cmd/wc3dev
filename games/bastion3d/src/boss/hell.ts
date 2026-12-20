// Hell has two independent wave bosses. Their normal saved rows and spawn queue are authoritative.
import { HELL_FATHER } from '../data/father.ts';
import { HELL } from '../data/game.ts';
import { ZRANK } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';

export const inHell = (): boolean => G.diff === HELL.v;

/** A packed row can move on every corpse removal. Searches the live rows only: the rank column's tail is stale. */
export function livingFather(): number {
  const i = Z.n > 0 ? Z.rank.lastIndexOf(ZRANK.father, Z.n - 1) : -1;
  return i >= 0 && Z.state[i] === ZSTATE.active ? i : -1;
}

export function queuedFather(): (typeof G.spawnQ)[number] | undefined {
  if (!inHell() || !G.finalSpawned) return;
  if (G.siege.ruin === undefined) return G.spawnQ.find(isFather);
  const first = G.spawnQ[0];
  return first && isFather(first) ? first : undefined;
}
const isFather = (q: (typeof G.spawnQ)[number]): boolean => q.elite === ZRANK.father;
export function finalBossDown(): boolean {
  return G.bossDead && (!inHell() || (G.finalSpawned && livingFather() < 0 && !queuedFather()));
}

export function fatherEnraged(i: number): boolean {
  return inHell() && Z.hp[i] <= Z.mhp[i] * HELL_FATHER.furyAt;
}

export function fatherPower(i: number): number {
  if (!inHell()) return 1;
  return HELL_FATHER.power * (fatherEnraged(i) ? HELL_FATHER.fury : 1);
}
