// Both Hell bosses can still be fighting at the final wave. Reconstruct their bars on save loads and replay seeks.
import { signal } from '@preact/signals';
import { inHell, livingFather, queuedFather } from '../boss/hell.ts';
import { HELL_FATHER } from '../data/father.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';
import { bossHp, bossShown } from './state.ts';

export const riseIn = signal(0);
export const kingHp = signal(-1);
export const fatherShown = signal(false);

export function updateBossMeter(king: number, alive: boolean): void {
  const final = inHell() && G.finalSpawned;
  const father = final ? livingFather() : -1;
  const q = final && father < 0 ? queuedFather() : undefined;
  const left = q ? Math.max(0, q.t - G.time) : 0;
  riseIn.value = Math.ceil(left);
  kingHp.value = alive ? Z.hp[king] / Z.mhp[king] : -1;
  fatherShown.value = father >= 0 || !!q;
  bossShown.value = alive || fatherShown.value;
  if (father >= 0) bossHp.value = Z.hp[father] / Z.mhp[father];
  else if (q) bossHp.value = 1 - left / HELL_FATHER.delay;
  else if (alive) bossHp.value = kingHp.value;
}
