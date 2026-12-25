// Vitest: buildings, soldiers and groups have hotkeys, UI text hard-codes no key.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { HERO } from '../data/hero.ts';
import { BINDINGS } from '../input/keymap.ts';
import { buildKey, groupKey, hotkey, itemKey, skillHotkey, trainKey } from './hotkeys.ts';

test('every consumable bar slot has a key cap', () => {
  expect(BINDINGS.item).toHaveLength(HERO.potSlots);
  expect(BINDINGS.item.map((_, i) => itemKey(i)).every((k) => k !== '')).toBe(true);
  expect(new Set(BINDINGS.item).size).toBe(HERO.potSlots);
});

test('one key per build slot and per trainable soldier', () => {
  expect(BINDINGS.build.map((_, i) => buildKey(i))).toEqual([
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '0',
    '[',
    ']',
    '\\',
    ';',
    "'",
  ]);
  expect(BDEF.barracks.trains.map((_, i) => trainKey(i))).toEqual(['Z', 'X', 'G', 'Y', 'Shift+Y', 'Shift+G']);
  expect(BDEF.altar.trains.map((_, i) => trainKey(i))).toEqual(['Z', 'X', 'G', 'Y']);
});

test('control groups take the digits, each group key is its number', () => {
  expect(BINDINGS.group.map((_, n) => groupKey(n)).join('')).toBe('123456789');
  expect(hotkey('groupSet')).toBe('Ctrl+1');
});

test('every action key is bound once: order keys share no key with the camera or other commands', () => {
  const keys = Object.values(BINDINGS)
    .flat()
    .filter((t) => t.startsWith('key:'));
  const shared = new Set(['key:ShiftLeft', 'key:ShiftRight', ...BINDINGS.group, ...BINDINGS.build]);
  const once = keys.filter((k) => !shared.has(k));
  expect(once.length).toBe(new Set(once).size);
});

test('UI text names keys through the action map, never as literals like （P）', () => {
  const src = new URL('../', import.meta.url);
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /(?<!\.test)\.tsx?$/.test(f));
  const hits = files.filter((f) => /（[A-Z0-9]( |）)/.test(readFileSync(new URL(f, src), 'utf8')));
  expect(hits).toEqual([]);
});

test('hero skills default to QWER (Q W E D R) and symbol keys render cleanly', () => {
  expect(BINDINGS.skill.map((_, i) => skillHotkey(i))).toEqual(['Q', 'W', 'E', 'D', 'R']);
  expect([hotkey('selectIdle'), hotkey('speedUp'), hotkey('speedDown')]).toEqual(['.', '+', '-']);
});
