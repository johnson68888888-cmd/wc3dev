// Tooltip lines for the wave plaque: a preview of wave k (size, hp, runner / fat shares, sides, boss).

import { inHell } from '../boss/hell.ts';
import { HELL_FATHER, KNELL, TIME_BREAK } from '../data/father.ts';
import { HELL, WAVE_DEF as W } from '../data/game.ts';
import { waveLimit } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { calamitiesLoom, lastChapter } from '../unsealed/seal.ts';
import { waveDmg, waveHp } from '../zombies/wave-growth.ts';
import { fatShare, runnerShare, waveSize } from '../zombies/waves.ts';
import { pctOf } from './format.ts';

/** Preview lines of wave k; once the final wave has started there is nothing left to preview. */
export function waveTipLines(k: number): string[] {
  const waves = waveLimit(G.rules);
  if (calamitiesLoom() && lastChapter()) return [t`终章：五灾齐世`, t`拆掉巢穴或打倒出世的灾厄，再清完剩余尸潮获胜。`];
  if (G.siege.ruin !== undefined)
    return [t`主巢已毁，剩余波次一齐进攻`, t`待入场 ${G.spawnQ.length} 只，击败双首领并清完尸潮获胜。`];
  if (k > waves)
    return inHell()
      ? [t`最终波已来袭`, t`永夜葬钟会定住目标周围 ${KNELL.skill.radius} 米的敌军 ${TIME_BREAK.lock} 秒，注意分散。`]
      : [t`最终波已来袭`];
  const final = k >= waves;
  const runners = runnerShare(k);
  const fats = fatShare(k);
  const hp = (waveHp(k) * G.rules.zombieHp).toFixed(2);
  const lines = [t`僵尸 ${waveSize(k)} 只，生命 ×${hp}，攻击 ×${waveDmg(k).toFixed(2)}`];
  lines.push(t`快跑者 ${pctOf(runners)}，胖子 ${pctOf(fats)}`);
  lines.push(final ? t`四面围攻` : k >= W.twoSidesFrom ? t`两个方向来袭` : t`单个方向来袭`);
  if (inHell() && k === HELL.kingWave) lines.push(t`尸王出战，哀恸天父将在第 ${HELL.waves} 波降临`);
  if (final) lines.push(inHell() ? t`开波 ${HELL_FATHER.delay} 秒后，哀恸天父降临` : t`尸王随后登场`);
  if (G.rules.endless) lines.push(t`无尽试炼 · 摧毁主巢获胜。第 13 波起双王可复活。`);
  return lines;
}
