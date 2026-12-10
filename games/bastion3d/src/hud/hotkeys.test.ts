// Vitest: buildings, soldiers and groups have hotkeys, the menu help names the bound keys, UI text hard-codes no key.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BDEF, BUILD_ORDER } from '../data/buildings.ts';
import { HERO } from '../data/hero.ts';
import { BINDINGS } from '../keymap.ts';
import {
  buildKey,
  cameraHelp,
  cameraHelpLines,
  commandHelp,
  commandHelpLines,
  groupKey,
  hotkey,
  itemKey,
  ORDER_KEYS,
  skillHotkey,
  trainKey,
} from './hotkeys.ts';

test('every carried item slot has a key cap', () => {
  expect(BINDINGS.item).toHaveLength(HERO.slots);
  expect(BINDINGS.item.map((_, i) => itemKey(i)).every((k) => k !== '')).toBe(true);
  expect(new Set(BINDINGS.item).size).toBe(HERO.slots);
});

test('one key per build-bar building and per trainable soldier', () => {
  expect(BUILD_ORDER.map(buildKey)).toEqual([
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
  expect(BDEF.barracks.trains.map((_, i) => trainKey(i))).toEqual(['Z', 'X', 'G', 'Y']);
  expect(BDEF.altar.trains.map((_, i) => trainKey(i))).toEqual(['Z', 'X', 'G', 'Y']);
});

test('control groups take the digits, building goes through the build menu key', () => {
  expect(BINDINGS.group.map((_, n) => groupKey(n)).join('')).toBe('123456789');
  expect(hotkey('groupSet')).toBe('Ctrl+1');
  expect(commandHelp()).toContain(`${hotkey('buildMenu')} 然后 1–0、[、]、\\、;、' 建造`);
  expect(commandHelp()).toContain('Shift+1–9 加入编队');
  expect(commandHelp()).toContain('Ctrl+1–9 重设编队');
});

test('menu help lists the command and order keys', () => {
  for (const a of ['repair', 'upgrade', 'demolish', 'pause'] as const) expect(commandHelp()).toContain(`${hotkey(a)} `);
  for (const [a, name] of ORDER_KEYS) expect(commandHelp()).toContain(`${hotkey(a)} ${name}`);
});

test('every action key is bound once: order keys share no key with the camera or other commands', () => {
  const keys = Object.values(BINDINGS)
    .flat()
    .filter((t) => t.startsWith('key:'));
  const shared = new Set(['key:ShiftLeft', 'key:ShiftRight', ...BINDINGS.group, ...BINDINGS.build]);
  const once = keys.filter((k) => !shared.has(k));
  expect(once.length).toBe(new Set(once).size);
});

test('menu help lists the camera keys', () => {
  expect(cameraHelp().split(' · ')[0]).toBe('↑←↓→ / 屏幕边缘 平移');
  for (const a of ['camRotLeft', 'camRotRight', 'home', 'focusSelection'] as const)
    expect(cameraHelp()).toContain(hotkey(a));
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

test('help line lists join into the help strings, no empty line', () => {
  expect(cameraHelpLines().join(' · ')).toBe(cameraHelp());
  expect(commandHelpLines().join(' · ')).toBe(commandHelp());
  for (const l of [...cameraHelpLines(), ...commandHelpLines()]) expect(l).not.toBe('');
});
