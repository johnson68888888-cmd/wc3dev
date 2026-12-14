// Tooltip lines for the wave plaque: a preview of wave k (size, hp, runner / fat shares, sides, boss).

import { WAVE_DEF as W } from '../data/game.ts';
import { G } from '../sim/game-state.ts';
import { fatShare, runnerShare, waveSize } from '../zombies/waves.ts';
import { waveHp } from '../zombies/zombie-power.ts';
import { pctOf } from './format.ts';

/** Preview lines of wave k; once the final wave has started there is nothing left to preview. */
export function waveTipLines(k: number): string[] {
  const waves = G.rules.waves;
  if (k > waves) return ['最终波已来袭'];
  const final = k >= waves;
  const runners = runnerShare(k);
  const fats = fatShare(k);
  const lines = [`僵尸 ${waveSize(k)} 只，生命 ×${(waveHp(k) * G.rules.zombieHp).toFixed(2)}`];
  lines.push(`快跑者 ${pctOf(runners)}，胖子 ${pctOf(fats)}`);
  lines.push(final ? '四面围攻' : k >= W.twoSidesFrom ? '两个方向来袭' : '单个方向来袭');
  if (final) lines.push('尸王随后登场');
  return lines;
}
