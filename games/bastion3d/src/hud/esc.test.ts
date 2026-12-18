// Esc precedence: placement > aim > forge mode > selection > game menu, and Esc inside the menu closes it.
import { expect, test } from 'vitest';
import { type EscState, escStep, hotkeysBlocked } from './esc.ts';

const idle: EscState = {
  gameMenu: false,
  popover: false,
  screen: false,
  drag: false,
  place: false,
  aim: false,
  forge: false,
  drawer: false,
  msgLog: false,
  talent: false,
  buildMenu: false,
  queued: false,
  selected: false,
};

test('Esc cancels placement, then aim, then the selection, and opens the game menu only when nothing is left', () => {
  expect(escStep({ ...idle, place: true, aim: true, selected: true })).toBe('place');
  expect(escStep({ ...idle, aim: true, selected: true })).toBe('aim');
  expect(escStep({ ...idle, forge: true, drawer: true, talent: true, selected: true })).toBe('forge');
  expect(escStep({ ...idle, drawer: true, msgLog: true, selected: true })).toBe('drawer');
  expect(escStep({ ...idle, selected: true })).toBe('select');
  expect(escStep(idle)).toBe('openMenu');
});

test('Esc closes the game menu or a popover first, and does nothing over the start menu or end screen', () => {
  expect(escStep({ ...idle, gameMenu: true, place: true, selected: true })).toBe('closeMenu');
  expect(escStep({ ...idle, screen: true })).toBe('none');
  expect(escStep({ ...idle, popover: true })).toBe('popover');
});

test('panels and a training queue go before the selection', () => {
  expect(escStep({ ...idle, msgLog: true, talent: true, selected: true })).toBe('msgLog');
  expect(escStep({ ...idle, talent: true, selected: true })).toBe('talent');
  expect(escStep({ ...idle, buildMenu: true, queued: true, selected: true })).toBe('buildMenu');
  expect(escStep({ ...idle, queued: true, selected: true })).toBe('queue');
});

test('hotkeys (pause, speed) are blocked while a menu is open; Esc still closes the game menu', () => {
  expect(hotkeysBlocked('', false)).toBe(false);
  expect(hotkeysBlocked('main', false)).toBe(true);
  expect(hotkeysBlocked('settings', false)).toBe(true);
  expect(hotkeysBlocked('', true)).toBe(true);
  expect(escStep({ ...idle, gameMenu: true })).toBe('closeMenu');
});
