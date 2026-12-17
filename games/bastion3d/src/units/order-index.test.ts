// A single-id command must follow live ownership, including after a slot is reused or a save loaded.
import { expect, test } from 'vitest';
import { FACTION } from '../data/factions.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { orderedSoldiers, releaseSoldier, uSpawn } from './units.ts';

test('single-id lookup follows slot reuse and load, group commands retain slot order', () => {
  freshGame(true);
  const a = uSpawn('ranger', 4, 5);
  const b = uSpawn('sniper', 5, 5);
  const save = saveGame();
  const hash = stateHash();
  expect(orderedSoldiers([a.id], FACTION.ally)).toHaveLength(0);
  expect(orderedSoldiers([b.id, a.id, b.id])).toEqual([a, b]);
  releaseSoldier(a);
  expect(orderedSoldiers([a.id])).toHaveLength(0);
  const c = uSpawn('ranger', 6, 5);
  expect(c.slot).toBe(a.slot);
  expect(orderedSoldiers([c.id])[0]).toBe(c);
  expect(orderedSoldiers([a.id])).toHaveLength(0);
  loadGame(save);
  expect(orderedSoldiers([a.id])[0]?.id).toBe(a.id);
  expect(orderedSoldiers([c.id])).toHaveLength(0);
  expect(stateHash()).toBe(hash);
});
