// Soul stones: sockets on orange and some purple gear, stones from great kills and fused shards, turning a socket
// through the stock, one bonus per kind, salvage returns the stone.
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { Q } from '../data/quality.ts';
import { STONE, STONE_KEYS, STONES } from '../data/stones.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { heroDef, heroRefresh } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { type Gear, rollGear } from './gear.ts';
import { lootRoll } from './loot.ts';
import { fuseShards } from './stones.ts';

const stock = (): number => STONE_KEYS.reduce((n, k) => n + G.stones[k], 0);
const holed = (): Gear => ({ base: 'ring', q: Q.purple, lv: 5, aff: [{ k: 'dmg', v: 1 }], sock: null });

test('orange gear always has a socket, purple gear some of the time, others never', () => {
  const r = rngStream(9, 'test');
  let purple = 0;
  for (let n = 0; n < 400; n++) {
    expect(rollGear(Q.orange, 8, r).sock).toBe(null);
    expect(rollGear(Q.blue, 8, r).sock).toBeUndefined();
    if (rollGear(Q.purple, 8, r).sock === null) purple++;
  }
  expect(purple / 400).toBeGreaterThan(STONES.purpleSocket - 0.08);
  expect(purple / 400).toBeLessThan(STONES.purpleSocket + 0.08);
});

test('the boss always yields a stone; shards fuse into stones', () => {
  freshGame();
  lootRoll('king', 0, 0);
  expect(stock()).toBe(1);
  lootRoll('walker', 0, 0);
  expect(stock()).toBe(1);
  G.mats.shard = STONES.fuse * 2 + 1;
  fuseShards();
  expect(stock()).toBe(3);
  expect(G.mats.shard).toBe(1);
});

test('a socket turns through the stones in stock and back to empty; kinds do not stack', () => {
  withHero();
  const a = holed();
  const b = holed();
  G.hero.items[0] = a;
  G.hero.items[1] = b;
  heroRefresh();
  expect(command({ t: 'socket', slot: 0 })).toBe('noStone');
  G.stones.fire = 2;
  G.stones.iron = 1;
  const dmg = heroDef().dmg;
  expect(command({ t: 'socket', slot: 0 })).toBe('');
  expect(a.sock).toBe('fire');
  expect(command({ t: 'socket', slot: 1 })).toBe('');
  expect(b.sock).toBe('fire');
  expect(heroDef().dmg).toBe(dmg + (STONE.fire.dmg ?? 0)); // two fire stones: one bonus
  expect(command({ t: 'socket', slot: 1 })).toBe('');
  expect(b.sock).toBe('iron');
  expect(G.stones).toMatchObject({ fire: 1, iron: 0 });
  expect(command({ t: 'socket', slot: 1 })).toBe('');
  expect(b.sock).toBe(null);
  expect(G.stones).toMatchObject({ fire: 1, iron: 1 });
  G.hero.items[2] = { ...holed(), sock: undefined };
  expect(command({ t: 'socket', slot: 2 })).toBe('noSocket');
  expect(command({ t: 'salvage', slot: 0 })).toBe('');
  expect(G.stones.fire).toBe(2);
});
