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

it('a queue created empty still keeps its events', () => {
  const ev = createEvents(0);
  ev.emit(3, 1, 2, 3, 4, 5);
  expect([ev.n, ev.kind[0], ev.v[0], ev.id[0]]).toEqual([1, 3, 4, 5]);
});

it('keeps every column through repeated growth past the default capacity', () => {
  const ev = createEvents();
  const n = 256 * 5 + 3;
  const stamp = (i: number) => [i % 65535, i * 0.5, -i, i + 0.25, i * 2, i - 7] as const;
  for (let i = 0; i < n; i++) ev.emit(...stamp(i));
  expect(ev.n).toBe(n);
  expect(ev.kind.length).toBeGreaterThanOrEqual(n);
  for (let i = 0; i < n; i++) {
    const [k, x, y, z, v, id] = stamp(i);
    expect([ev.kind[i], ev.x[i], ev.y[i], ev.z[i], ev.v[i], ev.id[i]], `event ${i}`).toEqual([k, x, y, z, v, id]);
  }
  ev.clear();
  ev.emit(9);
  expect([ev.n, ev.kind[0], ev.x[0], ev.id[0]]).toEqual([1, 9, 0, -1]);
});
