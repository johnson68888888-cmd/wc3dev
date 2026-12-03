// Tests: action map indexing (trigger -> actions, action -> key codes).
import { expect, it } from 'vitest';
import { type Bindings, indexBindings, keyCodes } from './bindings.ts';

const B = {
  cancel: ['key:Escape', 'mouse:right:press'],
  order: ['mouse:right:press', 'touch:longpress'],
  up: ['key:KeyW', 'key:ArrowUp'],
} as const satisfies Bindings;

it('one trigger can drive several actions, in table order', () => {
  const idx = indexBindings(B);
  expect(idx.get('mouse:right:press')).toEqual(['cancel', 'order']);
  expect(idx.get('touch:longpress')).toEqual(['order']);
  expect(idx.has('wheel')).toBe(false);
});

it('key codes per action', () => {
  const codes = keyCodes(B);
  expect(codes.get('up')).toEqual(['KeyW', 'ArrowUp']);
  expect(codes.has('order')).toBe(false);
});
