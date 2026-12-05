// Vitest: every building and soldier has a hotkey, and the menu help names the bound keys.
import { expect, test } from 'vitest';
import { BUILD_ORDER } from '../data/buildings.ts';
import { TRAIN_ORDER } from '../data/units.ts';
import { buildKey, commandHelp, hotkey, trainKey } from './hotkeys.ts';

test('one key per build-bar building and per trainable soldier', () => {
  expect(BUILD_ORDER.map(buildKey)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  expect(TRAIN_ORDER.map(trainKey)).toEqual(['Z', 'X']);
});

test('menu help lists the command keys', () => {
  for (const a of ['repair', 'upgrade', 'demolish', 'pause'] as const) expect(commandHelp).toContain(`${hotkey(a)} `);
  expect(commandHelp).toContain('1–7 建造');
});
