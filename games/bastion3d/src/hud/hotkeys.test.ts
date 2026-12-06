// Vitest: every building and soldier has a hotkey, the menu help names the bound keys, no key is hard-coded in UI text.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BUILD_ORDER } from '../data/buildings.ts';
import { TRAIN_ORDER } from '../data/units.ts';
import { buildKey, cameraHelp, commandHelp, hotkey, trainKey } from './hotkeys.ts';

test('one key per build-bar building and per trainable soldier', () => {
  expect(BUILD_ORDER.map(buildKey)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  expect(TRAIN_ORDER.map(trainKey)).toEqual(['Z', 'X']);
});

test('menu help lists the command keys', () => {
  for (const a of ['repair', 'upgrade', 'demolish', 'pause'] as const) expect(commandHelp).toContain(`${hotkey(a)} `);
  expect(commandHelp).toContain('1–7 建造');
});

test('menu help lists the camera keys', () => {
  expect(cameraHelp.split(' · ')[0]).toMatch(/^WASD \/ \S{4} \/ 屏幕边缘 平移$/);
  for (const a of ['camRotLeft', 'camRotRight', 'home', 'focusSelection'] as const)
    expect(cameraHelp).toContain(hotkey(a));
});

test('UI text names keys through the action map, never as literals like （P）', () => {
  const src = new URL('../', import.meta.url);
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /(?<!\.test)\.tsx?$/.test(f));
  const hits = files.filter((f) => /（[A-Z0-9]( |）)/.test(readFileSync(new URL(f, src), 'utf8')));
  expect(hits).toEqual([]);
});
