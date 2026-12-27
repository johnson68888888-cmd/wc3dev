// Spell history keeps a cast's onset, interruptions and expirations across worker turns.
import { expect, test } from 'vitest';
import { REALM, sign } from '../arcane/realm.ts';
import { ARENA, omen } from '../calamity/arena.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { note, WAR } from '../sky/war.ts';
import { RealmsWriter, readRealms } from './realms.ts';
import { restoreStrokes, StrokeHistory } from './strokes.ts';

test('a rolling strip survives expiry, in-place compaction, reset and mismatched history', () => {
  const w = new StrokeHistory<object>();
  const a = {};
  const b = {};
  const c = {};
  const d = {};
  const batch = [a, b, c];
  expect(w.diff(batch).keep).toBe(0);
  batch.shift();
  batch.push(d);
  const edit = w.diff(batch);
  expect(edit).toEqual({ from: 1, keep: 2 });
  expect(restoreStrokes([a, b, c], [d], edit)).toEqual(batch);
  expect(() => restoreStrokes([a], [d], edit)).toThrow('Lost');
  expect(w.diff([b, d, c]).keep).toBe(0);
  expect(w.diff([]).keep).toBe(0);
  expect(w.diff([b]).keep).toBe(0);
});

test('an interrupted spell keeps its original onset, and repeated strokes only cross the channel once', () => {
  freshGame(true);
  const w = new RealmsWriter();
  note('muzzle', 1, 2, 3, 4, 5, [6, 7]);
  sign('domeup', 8, 9, 10);
  const a = omen('drag', 11, 12, 13, 14, 15);
  const first = structuredClone(w.write());
  a.cut = a.at + 0.4;
  const second = structuredClone(w.write());
  expect(second.sky.war.notes).toHaveLength(0);
  expect(second.arcane.realm.signs).toHaveLength(0);
  expect(second.calamity.arena.omens).toHaveLength(0);
  const full = structuredClone([WAR.notes, REALM.signs, ARENA.omens]);
  readRealms(first);
  const before = ARENA.omens.at(-1);
  expect(before?.cut).toBeUndefined();
  readRealms(second);
  expect(ARENA.omens.at(-1)).toBe(before);
  expect([WAR.notes, REALM.signs, ARENA.omens]).toEqual(full);
});
