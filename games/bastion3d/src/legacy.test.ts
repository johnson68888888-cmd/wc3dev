// Legacy rules: a game's shards, vault heirlooms at the vault level growing back one level per night, the start
// command (only before the first step, once, replayed), and the record's store / throw-away rules.
import { expect, test } from 'vitest';
import { CMD, command } from './commands.ts';
import { AFFIX_ROLL } from './data/affixes.ts';
import { WAVES } from './data/game.ts';
import { LEGACY } from './data/legacy.ts';
import { Q } from './data/quality.ts';
import { G } from './game-state.ts';
import type { Gear } from './gear.ts';
import { carryPick, dropVault, legacy, runEnd, settleRun, storeCheck, storeGear } from './legacy.ts';
import { heirloom, runShards } from './legacy-gear.ts';
import { replayGame } from './sim.ts';
import { freshGame, runSim } from './test-fixtures.ts';

const bow = (lv: number): Gear => ({
  base: 'bow',
  q: Q.purple,
  lv,
  aff: [
    { k: 'dmg', v: 20 },
    { k: 'hp', v: 300 },
  ],
});
const f = (lv: number): number => AFFIX_ROLL.lvBase + AFFIX_ROLL.lvStep * lv;

test('shards: nights survived, kills, the boss and a win', () => {
  freshGame();
  const L = LEGACY;
  G.wave = 4;
  G.kills = 250;
  expect(runShards(false)).toBe(3 * L.perNight + 2 * L.perKills);
  G.bossDead = true;
  expect(runShards(true)).toBe(WAVES * L.perNight + 2 * L.perKills + L.boss + L.win);
});

test('an heirloom drops to the vault level with its values, and remembers its own', () => {
  const h = heirloom(bow(9));
  expect(h.lv).toBe(LEGACY.vaultLv);
  expect(h.heir).toBe(9);
  expect(h.aff[0].v).toBeCloseTo((20 * f(LEGACY.vaultLv)) / f(9), 0);
  expect(heirloom(bow(2)).lv).toBe(2);
});

test('a carried heirloom grows one level each night, up to its own', () => {
  freshGame();
  expect(command({ t: 'legacy', gear: heirloom(bow(5)) })).toBe('');
  const g = G.hero.items[0] as Gear;
  expect(g.lv).toBe(LEGACY.vaultLv);
  for (let n = 0; n < 4; n++) {
    G.nextWave = G.time + 1;
    runSim(60, () => G.night);
    runSim(60, () => !G.night);
  }
  expect(g.lv).toBe(5);
  expect(g.aff[0].v).toBeCloseTo(20, 0);
});

test('the legacy command runs once, before the first step, and replays', () => {
  freshGame();
  expect(command({ t: 'legacy', gear: bow(3) })).toBe('');
  expect(command({ t: 'legacy', gear: null })).toBe('只能在开局时带入');
  const log = structuredClone(CMD.log);
  freshGame();
  runSim(0.1);
  expect(command({ t: 'legacy', gear: null })).toBe('只能在开局时带入');
  replayGame(1, 1, log, 60);
  expect(G.hero.items[0]).toEqual(bow(3));
  expect(G.legacy).toBe(true);
});

test('the record: settle shards, store one item per game into free vault slots, throw items away', () => {
  freshGame();
  legacy.value = { v: 1, shards: 5, vault: [] };
  G.hero.items[0] = bow(8);
  G.hero.items[1] = bow(6);
  expect(storeCheck(0)).toBe('对局结束后才能存入');
  G.wave = 2;
  settleRun(false);
  expect(runEnd.value?.shards).toBe(LEGACY.perNight);
  expect(legacy.value.shards).toBe(5 + LEGACY.perNight);
  storeGear(0);
  expect(legacy.value.vault.map((g) => g.heir)).toEqual([8]);
  expect(storeCheck(1)).toBe('每局只能存入一件');
  runEnd.value = { shards: 0, stored: false };
  legacy.value = { ...legacy.value, vault: [bow(1), bow(2), bow(3)] };
  expect(storeCheck(1)).toBe('传承仓库已满');
  carryPick.value = 2;
  dropVault(0);
  expect(carryPick.value).toBe(1);
  expect(legacy.value.vault.map((g) => g.lv)).toEqual([2, 3]);
});
