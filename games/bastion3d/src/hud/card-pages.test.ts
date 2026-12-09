// Command card slots: the build menu fits every build-bar building plus back, and building pages pack rows cleanly.
import { expect, test } from 'vitest';
import { BDEF, BUILD_ORDER } from '../data/buildings.ts';
import { type CardCmd, cardSlots, packCard } from './card-cmd.ts';

const cmd = (act: string): CardCmd => ({ act, icon: 'build', name: act, key: '', tip: '', run: () => {} });

test('cardSlots: at least 4 × 4, grows by rows so every command plus the last slot fits', () => {
  expect(cardSlots(0)).toBe(16);
  expect(cardSlots(15)).toBe(16);
  expect(cardSlots(16)).toBe(20);
  const n = cardSlots(BUILD_ORDER.length);
  expect(n % 4).toBe(0);
  expect(n).toBeGreaterThan(BUILD_ORDER.length);
});

test('packCard: training buildings fill row 1 (all 4 barracks units), non-training start at slot 0', () => {
  const train = BDEF.barracks.trains.map((k) => cmd(k));
  expect(train).toHaveLength(4);
  const barracks = packCard(train, [false, null, cmd('demolish')]);
  expect(barracks.map((c) => c?.act)).toEqual(['ranger', 'sniper', 'guardsman', 'firebearer', 'demolish']);
  const tower = packCard([], [false, cmd('upgrade'), null, cmd('demolish')]);
  expect(tower.map((c) => c?.act)).toEqual(['upgrade', 'demolish']);
  const partial = packCard([cmd('a'), cmd('b')], [cmd('demolish')]);
  expect(partial.map((c) => c?.act ?? null)).toEqual(['a', 'b', null, null, 'demolish']);
});
