// Tests: action map indexing (trigger -> actions, action -> key codes) and hotkey labels.
import { expect, it } from 'vitest';
import { type Bindings, indexBindings, keyCodes, keyLabel, keyName } from './bindings.ts';

const B = {
  cancel: ['key:Escape', 'mouse:right:press'],
  order: ['mouse:right:press', 'mouse:middle:tap'],
  up: ['key:KeyW', 'key:ArrowUp'],
  store: ['key:Ctrl+Digit1'],
} as const satisfies Bindings;

it('one trigger can drive several actions, in table order', () => {
  const idx = indexBindings(B);
  expect(idx.get('mouse:right:press')).toEqual(['cancel', 'order']);
  expect(idx.get('mouse:middle:tap')).toEqual(['order']);
  expect(idx.has('wheel')).toBe(false);
});

it('key codes per action', () => {
  const codes = keyCodes(B);
  expect(codes.get('up')).toEqual(['KeyW', 'ArrowUp']);
  expect(codes.has('order')).toBe(false);
  expect(codes.has('store')).toBe(false);
});

it('key labels for hotkey hints', () => {
  expect(keyName('KeyR')).toBe('R');
  expect(keyName('Digit7')).toBe('7');
  expect(keyName('Escape')).toBe('Esc');
  expect(keyName('BracketRight')).toBe(']');
  expect(keyName('Period')).toBe('.');
  expect(keyName('Equal')).toBe('+');
  expect(keyName('Minus')).toBe('-');
  expect(keyName('Numpad7')).toBe('Num7');
  expect(keyName('Space')).toBe('Space');
  expect(keyLabel(B, 'up')).toBe('W');
  expect(keyLabel(B, 'up', 1)).toBe('↑');
  expect(keyLabel(B, 'store')).toBe('Ctrl+1');
  expect(keyLabel(B, 'order')).toBe('');
  expect(keyLabel(B, 'missing')).toBe('');
});
