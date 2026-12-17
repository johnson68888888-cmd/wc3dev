// Automation is opt-in, saved, deterministic, and constrained by pickup and slot protections.
import { expect, test } from 'vitest';
import { SALVAGE, UPGRADE } from '../data/forge.ts';
import { BAG0, POT0 } from '../data/hero.ts';
import { GEAR_AUTO as A } from '../data/loot.ts';
import { Q } from '../data/quality.ts';
import { runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { GearOptions } from '../sim/loot-state.ts';
import type { Gear } from './gear.ts';
import { dropGear } from './loot.ts';
import { track } from './upgrade.ts';

const bow = (): Gear => ({ base: 'bow', q: Q.green, lv: 3, aff: [{ k: 'dmg', v: 4 }] });

const options: GearOptions = { radius: A.radii[0], cap: A.caps[2], reserve: A.reserves[1], priority: 0 };
const apply = (o = options, q = -1) => command({ t: 'lootAuto', q, options: o });

test('automatic nearby pickup prioritizes rarity and ignores put-downs and distant drops', () => {
  const { hero } = withHero();
  dropGear(bow(), hero.x, hero.z);
  dropGear({ ...bow(), q: Q.blue }, hero.x + 1, hero.z);
  dropGear(bow(), hero.x, hero.z, true);
  dropGear(bow(), hero.x + A.radii[2] + 2, hero.z);
  expect(apply()).toBe('');
  runSim(A.period);
  expect(G.hero.items[0]).toMatchObject({ q: Q.blue });
  runSim(2 * A.period);
  expect(G.loot.drops).toHaveLength(2);
  expect(G.hero.items[BAG0]).toMatchObject({ q: Q.green });
});
test('full bags still permit pickup salvage but spare old and protected gear', () => {
  const { hero } = withHero();
  G.hero.items[0] = bow();
  for (let i = BAG0; i < POT0; i++) G.hero.items[i] = bow();
  expect(apply({ ...options, cap: 0 }, Q.green)).toBe('');
  const scrap = G.mats.scrap;
  for (const g of [
    bow(),
    { ...bow(), keep: true },
    { ...bow(), art: true },
    { ...bow(), ink: { index: 1, choices: [] } },
  ])
    dropGear(g, hero.x, hero.z);
  runSim(A.period * 4);
  expect(G.loot.drops).toHaveLength(3);
  expect(G.mats.scrap).toBe(scrap + SALVAGE[Q.green].scrap);
  expect(G.hero.items[BAG0]).toEqual(bow());
  dropGear(bow(), hero.x, hero.z);
  const id = G.loot.drops.at(-1)?.id;
  if (!id) throw Error('missing drop');
  expect(command({ t: 'pickup', drop: id })).toBe('');
  expect(G.mats.scrap).toBe(scrap + 2 * SALVAGE[Q.green].scrap);
});
test('upgrade priority and reserve survive save/load and never route spending to spare gear', () => {
  withHero();
  G.hero.items[0] = bow();
  G.hero.items[3] = { ...bow(), base: 'mail' };
  G.hero.items[BAG0] = { ...bow(), base: 'helm' };
  G.mats.scrap = options.reserve + UPGRADE.cost[0].scrap;
  const before = stateHash();
  expect(apply({ ...options, priority: 1 })).toBe('');
  expect(stateHash()).not.toBe(before);
  const save = saveGame();
  runSim(A.period * 3);
  expect(track()[3]).toBe(1);
  expect(track()[0]).toBe(0);
  expect(G.mats.scrap).toBe(options.reserve);
  const hash = stateHash();
  loadGame(save);
  runSim(A.period * 3);
  expect(stateHash()).toBe(hash);
});
test('reject malformed options and stop automatic upgrades at the worn quality cap', () => {
  withHero();
  for (const change of [{ cap: 99 }, { priority: -1 }, { reserve: -1 }, { radius: Number.POSITIVE_INFINITY }])
    expect(apply({ ...options, ...change })).not.toBe('');
  expect(G.loot.options.cap).toBe(0);
  G.hero.items[0] = bow();
  G.mats.scrap = 1000;
  expect(apply()).toBe('');
  runSim(A.period * UPGRADE.max);
  expect(track()[0]).toBe(UPGRADE.caps[Q.green]);
});
