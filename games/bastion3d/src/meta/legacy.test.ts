// Legacy rules: a game's shards, vault heirlooms at the vault level growing back one level per night, the start
// command (only before the first step, once, replayed), the record's store / throw-away rules, legacy talents.
import { expect, test } from 'vitest';
import { AFFIX_ROLL } from '../data/affixes.ts';
import { WAVES } from '../data/game.ts';
import { LEGACY, TREE } from '../data/legacy.ts';
import { Q } from '../data/quality.ts';
import { UDEF } from '../data/units.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { heroDef } from '../heroes/hero.ts';
import { CMD, command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { replayGame } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import {
  carryPick,
  dropVault,
  legacy,
  legacyCmd,
  pureRun,
  runEnd,
  settleRun,
  storeCheck,
  storeGear,
  treeBuy,
  treeBuyCheck,
} from './legacy.ts';
import { heirloom, runShards } from './legacy-gear.ts';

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
  expect(command({ t: 'legacy', gear: heirloom(bow(5)), tree: {}, trial: 0 })).toBe('');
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
  expect(command({ t: 'legacy', gear: bow(3), tree: {}, trial: 0 })).toBe('');
  expect(command({ t: 'legacy', gear: null, tree: {}, trial: 0 })).toBe('legacyStart');
  const log = structuredClone(CMD.log);
  freshGame();
  runSim(0.1);
  expect(command({ t: 'legacy', gear: null, tree: {}, trial: 0 })).toBe('legacyStart');
  replayGame(1, 1, log, 60);
  expect(G.hero.items[0]).toEqual(bow(3));
  expect(G.legacy).toBe(true);
});

test('the record: settle shards, store one item per game into free vault slots, throw items away', () => {
  freshGame();
  legacy.value = { v: 1, shards: 5, vault: [], tree: {}, trial: 0, codex: [], paid: [], ach: [] };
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
  runEnd.value = { shards: 0, stored: false, unlocked: 0 };
  legacy.value = { ...legacy.value, vault: [bow(1), bow(2), bow(3)] };
  expect(storeCheck(1)).toBe('传承仓库已满');
  carryPick.value = 2;
  dropVault(0);
  expect(carryPick.value).toBe(1);
  expect(legacy.value.vault.map((g) => g.lv)).toEqual([2, 3]);
});

test('legacy talents: bought with shards up to their cap, applied by the start command, skipped in a pure game', () => {
  freshGame();
  legacy.value = { v: 1, shards: 1000, vault: [], tree: {}, trial: 0, codex: [], paid: [], ach: [] };
  for (let n = 0; n < 6; n++) treeBuy('gold');
  treeBuy('rangers');
  treeBuy('heroHp');
  expect(legacy.value.tree).toEqual({ gold: TREE.gold.cost.length, rangers: 1, heroHp: 1 });
  expect(treeBuyCheck('gold')).toBe('已满级');
  const spent = TREE.gold.cost.reduce((a, b) => a + b, 0) + TREE.rangers.cost[0] + TREE.heroHp.cost[0];
  expect(legacy.value.shards).toBe(1000 - spent);
  pureRun.value = true;
  expect(legacyCmd()).toBe(null);
  pureRun.value = false;
  const start = legacyCmd();
  expect(start?.tree.gold).toBe(TREE.gold.cost.length);
  const gold = wallet(HUMAN).gold;
  const sol = SOL.length;
  expect(command({ t: 'legacy', gear: null, tree: { gold: 9 }, trial: 0 })).toBe('badTree');
  expect(command(start as NonNullable<typeof start>)).toBe('');
  expect(wallet(HUMAN).gold).toBe(gold + TREE.gold.cost.length * TREE.gold.per);
  expect(SOL.length).toBe(sol + 1);
  expect(heroDef().hp).toBeCloseTo(UDEF.hero.hp * (1 + TREE.heroHp.per));
});

test('the hero artifact can not be stored in the vault', () => {
  freshGame();
  legacy.value = { v: 1, shards: 0, vault: [], tree: {}, trial: 0, codex: [], paid: [], ach: [] };
  G.hero.items[0] = { ...bow(8), art: true };
  settleRun(false);
  expect(storeCheck(0)).toBe('神器不能存入传承仓库');
  storeGear(0);
  expect(legacy.value.vault).toEqual([]);
  expect(runEnd.value?.stored).toBe(false);
});

test('a full vault accepts a replacement index and clears carryPick if the replaced slot was picked', () => {
  freshGame();
  legacy.value = {
    v: 1,
    shards: 0,
    vault: [bow(1), bow(2), bow(3)],
    tree: {},
    trial: 0,
    codex: [],
    paid: [],
    ach: [],
  };
  carryPick.value = 1;
  G.hero.items[0] = bow(9);
  settleRun(false);
  expect(storeCheck(0)).toBe('传承仓库已满');
  expect(storeCheck(0, -1)).toBe('请先选择要替换的旧传承装备');
  expect(storeCheck(0, 1)).toBe('');
  storeGear(0, 1);
  expect(legacy.value.vault.map((g) => g.heir ?? g.lv)).toEqual([1, 9, 3]);
  expect(carryPick.value).toBe(-1);
  expect(runEnd.value?.stored).toBe(true);
});
