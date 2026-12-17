// Hell has two independent wave bosses. Their normal saved rows and spawn queue are authoritative.
import { HELL_FATHER } from '../data/father.ts';
import { HELL } from '../data/game.ts';
import { ZRANK } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';

export const inHell = (): boolean => G.diff === HELL.v;

/** A packed row can move on every corpse removal. Ignore the stale tail of the rank column. */
export function livingFather(): number {
  const i = Z.rank.indexOf(ZRANK.father);
  return i >= 0 && i < Z.n && Z.state[i] === ZSTATE.active ? i : -1;
}

export function queuedFather(): (typeof G.spawnQ)[number] | undefined {
  return inHell() && G.finalSpawned ? G.spawnQ.find(isFather) : undefined;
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
