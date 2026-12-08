// Formation slots: melee in front rows, ranged behind, counts, single soldier.
import { expect, test } from 'vitest';
import { formationSlots } from './formation-slots.ts';

test('formation slots: melee fill the front row, ranged sit behind it', () => {
  const flags = [false, true, false, true, false, true, false, false, true];
  const slots = formationSlots(flags.length, flags);
  const rows = (melee: boolean): number[] => slots.filter((_, i) => flags[i] === melee).map((s) => s.row);
  expect(Math.max(...rows(true))).toBeLessThan(Math.min(...rows(false)));
  expect(Math.min(...rows(true))).toBe(0);
});

test('formation slots: no two soldiers share a slot, rows hold at most ceil(sqrt n)', () => {
  const n = 11;
  const flags = Array.from({ length: n }, (_, i) => i % 3 === 0);
  const slots = formationSlots(n, flags);
  expect(slots).toHaveLength(n);
  expect(new Set(slots.map((s) => `${s.col},${s.row}`)).size).toBe(n);
  const cols = Math.ceil(Math.sqrt(n));
  const perRow = new Map<number, number>();
  for (const s of slots) perRow.set(s.row, (perRow.get(s.row) ?? 0) + 1);
  for (const c of perRow.values()) expect(c).toBeLessThanOrEqual(cols);
});

test('formation slots: a row is centred and keeps input order left to right', () => {
  const slots = formationSlots(4, [true, true, true, true]);
  expect(slots.map((s) => s.col)).toEqual([-0.5, 0.5, -0.5, 0.5]);
  const three = formationSlots(3, [true, true, true]);
  expect(three.map((s) => s.col)).toEqual([-0.5, 0.5, 0]);
});

test('formation slots: single soldier stands on the point; all-ranged squads still form up from row 0', () => {
  expect(formationSlots(1, [true])).toEqual([{ col: 0, row: 0 }]);
  expect(formationSlots(1, [false])).toEqual([{ col: 0, row: 0 }]);
  expect(Math.min(...formationSlots(5, Array(5).fill(false)).map((s) => s.row))).toBe(0);
});
