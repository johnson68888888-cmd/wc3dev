// Event ids remain unambiguous from the simulation queue to the view's dispatch table.
import { expect, test } from 'vitest';
import { E, EV } from './events.ts';

test('each event reaches the presentation table with its own distinct kind', () => {
  const kinds = Object.values(E);
  expect(new Set(kinds).size).toBe(kinds.length);
  EV.clear();
  for (const kind of kinds) EV.emit(kind, 0, 0, 0);
  expect(Array.from(EV.kind.subarray(0, EV.n))).toEqual(kinds);
  EV.clear();
});
