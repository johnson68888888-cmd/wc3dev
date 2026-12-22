// The public remaining count controls both the search radius and single-file movement.
// On long sieges the last pack can exceed the usual cleanup threshold.
import { ARMY } from '../data/army.ts';
import { G } from './game-state.ts';
export function lateSweep(): boolean {
  if (!G.finalSpawned || G.waveLeft <= 0 || G.waveLeft > ARMY.sweepLeft * 2) return false;
  const delay = G.waveLeft <= ARMY.sweepLeft ? ARMY.sweepDelay : ARMY.stalledDelay;
  return G.time - G.nextWave >= G.rules.waveGap * delay;
}
