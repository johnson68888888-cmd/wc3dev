// A single-id command must follow live ownership, including after a slot is reused or a save loaded.
import { expect, test } from 'vitest';
import { controlApply, controlCheck } from '../ai/control.ts';
import { playerDeputy } from '../ai/control-state.ts';
import { FACTION } from '../data/factions.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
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

test('army takeover restarts one timer per id and a waiting corpse keeps the first reusable slot', () => {
  freshGame(true);
  playerDeputy().scope = 'all';
  command({ t: 'deputy', on: true });
  const troops = Array.from({ length: 4097 }, (_, i) => uSpawn('ranger', i % 37, i % 13));
  const ids = troops.map((s) => s.id).reverse();
  ids.push(troops[31].id, troops[32].id, troops[4095].id);
  expect(orderedSoldiers(ids).map((s) => s.slot)).toEqual(troops.map((s) => s.slot));
  const cmd = { t: 'ctl' as const, ids: { units: ids }, ai: false };
  expect(controlCheck(cmd)).toBe('');
  controlApply(cmd);
  G.step += 5;
  command({ t: 'halt', ids, kind: 'stop' });
  expect(playerDeputy().held).toHaveLength(troops.length);
  expect(playerDeputy().held.every((row) => row.since === G.step)).toBe(true);
  controlApply({ ...cmd, ai: true });
  expect(playerDeputy().held).toHaveLength(0);
  releaseSoldier(troops[31]);
  troops[31].dying = true;
  releaseSoldier(troops[65]);
  expect(uSpawn('ranger', 0, 0).slot).toBe(troops[65].slot);
  expect(controlCheck(cmd)).not.toBe('');
  troops[31].dying = false;
  expect(uSpawn('ranger', 0, 0).slot).toBe(troops[31].slot);
  expect(orderedSoldiers(ids)).toHaveLength(troops.length - 2);
});
