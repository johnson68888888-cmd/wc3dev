// Wave plaque tip: numbers come from the wave rules, the sides line flips at twoSidesFrom.

import { expect, test } from 'vitest';
import { HELL, WAVE_DEF as W, WAVES } from '../data/game.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { waveStartMsg } from '../fx/present-logic.ts';
import { newGame } from '../sim/game.ts';
import { fatShare, runnerShare, waveSize } from '../zombies/waves.ts';
import { waveHp } from '../zombies/zombie-power.ts';
import { waveTipLines } from './wave-tip.ts';

const pct = (x: number): string => `${Math.round(x * 100)}%`;

test.each([1, 5, WAVES])('wave %i tip shows size, hp and shares from the rules', (k) => {
  freshGame();
  const text = waveTipLines(k).join('\n');
  expect(text).toContain(`${waveSize(k)} 只`);
  expect(text).toContain(`×${waveHp(k).toFixed(2)}`);
  expect(text).toContain(`快跑者 ${pct(runnerShare(k))}`);
  expect(text).toContain(`胖子 ${pct(fatShare(k))}`);
});

test('sides line flips at twoSidesFrom, final wave attacks from all four with the boss', () => {
  freshGame();
  expect(waveTipLines(W.twoSidesFrom - 1).join()).toContain('单个方向');
  expect(waveTipLines(W.twoSidesFrom).join()).toContain('两个方向');
  const last = waveTipLines(WAVES).join();
  expect(last).toContain('四面');
  expect(last).toContain('尸王');
  expect(waveTipLines(WAVES - 1).join()).not.toContain('尸王');
});

test('Hell previews two distinct boss waves and original themes between them', () => {
  newGame(HELL.v);
  expect(waveTipLines(HELL.kingWave).join()).toContain('尸王出战');
  expect(waveTipLines(HELL.kingWave).join()).not.toContain('四面');
  const final = waveTipLines(HELL.waves).join();
  expect(final).toContain('四面');
  expect(final).toContain('哀恸天父');
  expect(final).not.toContain('尸王');
  const titles = ['尸王降临', '血月奔袭', '巨尸围城'];
  for (const [i, name] of titles.entries())
    expect(waveStartMsg(HELL.kingWave + i, 100, 1, HELL.waves, true)).toContain(name);
});

test('after the final wave started there is no preview', () => {
  freshGame();
  expect(waveTipLines(WAVES + 1)).toEqual(['最终波已来袭']);
});
