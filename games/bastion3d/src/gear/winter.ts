// Mark expiry uses the sim clock. Only the knight and his summons read it, never a tower or allied soldier.
import { SETS } from '../data/sets.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';
import { setLive } from './sets.ts';
export function winterHit(i: number, dmg: number, summon = false): number {
  if (G.hero.kind !== 'lichking' || (!summon && Z.winter[i] <= G.time) || setLive('winter') < 3) return dmg;
  const bonus = Z.winter[i] > G.time;
  if (summon) Z.winter[i] = G.time + SETS.winter.dur;
  return bonus ? dmg * SETS.winter.mul : dmg;
}
