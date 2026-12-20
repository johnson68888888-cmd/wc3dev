// Tooltip lines for the wave plaque: a preview of wave k (size, hp, runner / fat shares, sides, boss).

import { inHell } from '../boss/hell.ts';
import { HELL_FATHER, KNELL, TIME_BREAK } from '../data/father.ts';
import { HELL, WAVE_DEF as W } from '../data/game.ts';
import { G } from '../sim/game-state.ts';
import { waveDmg, waveHp } from '../zombies/wave-growth.ts';
import { fatShare, runnerShare, waveSize } from '../zombies/waves.ts';
import { pctOf } from './format.ts';

/** Preview lines of wave k; once the final wave has started there is nothing left to preview. */
export function waveTipLines(k: number): string[] {
  const waves = G.rules.waves;
  if (G.siege.ruin !== undefined)
    return ['主巢已毁，剩余波次一齐进攻', `待入场 ${G.spawnQ.length} 只，击败双首领并清完尸潮获胜。`];
  if (k > waves)
    return inHell()
      ? ['最终波已来袭', `永夜葬钟会定住目标周围 ${KNELL.skill.radius} 米的敌军 ${TIME_BREAK.lock} 秒，注意分散。`]
      : ['最终波已来袭'];
  const final = k >= waves;
  const runners = runnerShare(k);
  const fats = fatShare(k);
  const hp = (waveHp(k) * G.rules.zombieHp).toFixed(2);
  const lines = [`僵尸 ${waveSize(k)} 只，生命 ×${hp}，攻击 ×${waveDmg(k).toFixed(2)}`];
  lines.push(`快跑者 ${pctOf(runners)}，胖子 ${pctOf(fats)}`);
  lines.push(final ? '四面围攻' : k >= W.twoSidesFrom ? '两个方向来袭' : '单个方向来袭');
  if (inHell() && k === HELL.kingWave) lines.push(`尸王出战，哀恸天父将在第 ${HELL.waves} 波降临`);
  if (final) lines.push(inHell() ? `开波 ${HELL_FATHER.delay} 秒后，哀恸天父降临` : '尸王随后登场');
  return lines;
}
