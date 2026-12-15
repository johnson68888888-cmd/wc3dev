// Faction tags in the state hash (save/faction-hash.ts sidesHash): a building, soldier or zombie moved to another
// faction, another faction's resources, the player's essence and a faction out before the end all change the hash,
// and a save keeps every tag.
import { beforeEach, expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { loadGame, saveGame } from './save.ts';
import { stateHash } from './state-hash.ts';

beforeEach(() => {
  newGame(1, 5);
  freshGame(true);
});

const changes = (mutate: () => void, undo: () => void): void => {
  const before = stateHash();
  mutate();
  expect(stateHash()).not.toBe(before);
  undo();
  expect(stateHash()).toBe(before);
};

test('faction tags on buildings, soldiers and zombies change the hash', () => {
  const b = placeBuilding('barracks', ...freeNearFp('barracks', 0, 0), true);
  const s = uSpawn('ranger', 2, 2);
  const i = zSpawn(ZTYPE.walker, 4, 4);
  changes(
    () => (b.f = FACTION.neutral),
    () => (b.f = HUMAN),
  );
  changes(
    () => (s.f = FACTION.horde),
    () => (s.f = HUMAN),
  );
  changes(
    () => (Z.f[i] = FACTION.neutral),
    () => (Z.f[i] = FACTION.horde),
  );
});

test("other wallets, the player's essence and a faction out change the hash", () => {
  changes(
    () => (wallet(FACTION.horde).essence = 30),
    () => (wallet(FACTION.horde).essence = 0),
  );
  changes(
    () => (wallet(HUMAN).essence = 1),
    () => (wallet(HUMAN).essence = 0),
  );
  changes(
    () => (G.out[FACTION.neutral] = true),
    () => (G.out[FACTION.neutral] = false),
  );
});

test('a save keeps the faction tags and wallets', () => {
  const b = placeBuilding('barracks', ...freeNearFp('barracks', 0, 0), true, FACTION.neutral);
  const s = uSpawn('ranger', 2, 2, FACTION.horde);
  const i = zSpawn(ZTYPE.walker, 4, 4);
  Z.f[i] = FACTION.neutral;
  wallet(FACTION.horde).essence = 12;
  const before = stateHash();
  const save = saveGame();
  newGame(1, 5);
  loadGame(save);
  expect(stateHash()).toBe(before);
  expect(G.wallet[FACTION.horde].essence).toBe(12);
  expect(BLD[b.id].f).toBe(FACTION.neutral);
  expect(SOL[s.slot].f).toBe(FACTION.horde);
});
