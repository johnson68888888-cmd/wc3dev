// Tests: event columns grow and clear without losing data.
import { expect, it } from 'vitest';
import { createEvents } from './events.ts';

it('emits past capacity and clears', () => {
  const ev = createEvents(2);
  for (let i = 0; i < 5; i++) ev.emit(7, i, 0, -i, i * 2, i + 100);
  expect(ev.n).toBe(5);
  expect([...ev.x.subarray(0, 5)]).toEqual([0, 1, 2, 3, 4]);
  expect(ev.id[4]).toBe(104);
  expect(ev.kind[3]).toBe(7);
  ev.clear();
  expect(ev.n).toBe(0);
});
