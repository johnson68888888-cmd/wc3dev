// Exact weighted buckets plus real boss drops, replay-safe pickup and non-retroactive wishes.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { LEGEND_POOL, SIGNATURE } from '../data/legend.ts';
import { Q } from '../data/quality.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { rollGear } from './gear.ts';
import { lootRoll } from './loot.ts';

test('wish takes three equal buckets, every other orange takes one', () => {
  withHero('iron');
  expect(command({ t: 'wish', key: 'mirror' })).not.toBe('');
  expect(command({ t: 'wish', key: 'rift' })).toBe('');
  const n = LEGEND_POOL.iron.length + 2;
  const rolls = Array.from(
    { length: n },
    (_, i) =>
      rollGear(
        Q.orange,
        8,
        Object.assign(() => (i + 0.5) / n, { state: rng(i).state }),
      ).leg,
  );
  for (const k of LEGEND_POOL.iron) expect(rolls.filter((x) => x === k)).toHaveLength(k === 'rift' ? 3 : 1);
});
test('boss holds three distinct signatures including the wish across save until one claim', () => {
  withHero('blademaster');
  command({ t: 'wish', key: 'mirror' });
  lootRoll('king', 1, 2);
  expect(G.loot.drops).toHaveLength(1);
  const row = G.loot.offers[0];
  expect(row.keys).toContain('mirror');
  expect(new Set(row.keys).size).toBe(3);
  for (const k of row.keys) expect(SIGNATURE.blademaster).toContain(k);
  const claim = { t: 'wish', key: 'mirror', offer: row.id } as const;
  const save = saveGame();
  expect(command(claim)).toBe('');
  expect(G.loot.drops.at(-1)?.gear.leg).toBe('mirror');
  const h = stateHash();
  expect(command(claim)).not.toBe('');
  loadGame(save);
  expect(command(claim)).toBe('');
  expect(stateHash()).toBe(h);
  for (let n = 0; n < 80; n++) lootRoll('midBoss', 1, 2);
  expect(G.loot.offers.length).toBeGreaterThan(1);
  for (const o of G.loot.offers) expect(o.keys).toContain('mirror');
});
