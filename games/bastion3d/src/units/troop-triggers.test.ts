// Trigger clocks, summons and arrows in flight through saves, changes of loadout and garrison moves.
import { expect, test } from 'vitest';
import { REALM } from '../arcane/realm.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { garrisonStep } from '../buildings/garrison.ts';
import type { TroopRule } from '../data/army-rules.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, findSpot, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import { setUnitBoost } from './army-boost.ts';
import { P } from './proj-store.ts';
import { stepProjs } from './projectiles.ts';
import { troopBlows } from './troop-blows.ts';
import { fieldHit } from './troop-hit.ts';
import { grantShield, troopShield } from './troop-state.ts';
import { troopEvent } from './troop-trigger.ts';
import { SOL, uSpawn } from './units.ts';

const barrier = { type: 'shield', points: 10, seconds: 0.5 } as const;
const clock = { on: 'hurt', cooldown: 6, every: 2, action: barrier, id: 7 } as const;

test('personal haste never shortens a shared cooldown. Hits during cooldown do not bank charges', () => {
  freshGame(true);
  const s = uSpawn('guardsman', 0, 5);
  const other = uSpawn('guardsman', 1, 5);
  const shared = { ...clock, id: 8, scope: 'kind' as const };
  setUnitBoost('guardsman', { skillHaste: 1, rules: [clock, shared] });
  troopEvent(s, 'hurt');
  troopEvent(other, 'hurt');
  expect(troopShield(s)).toBe(0);
  expect(troopShield(other)).toBe(10);
  troopEvent(s, 'hurt');
  expect(troopShield(s)).toBe(10);
  expect(s.battle?.clocks[0].ready).toBe(G.time + 3);
  expect(G.troopWar.shared[0].ready).toBe(G.time + 6);
  G.time += 2.9;
  for (let n = 0; n < 10; n++) troopEvent(s, 'hurt');
  expect(troopShield(s)).toBe(0);
  G.time += 0.1;
  troopEvent(s, 'hurt');
  expect(troopShield(s)).toBe(0);
  troopEvent(s, 'hurt');
  expect(troopShield(s)).toBe(10);
  expect(G.troopWar.shared[0].count).toBe(0);
  G.time += 3;
  troopEvent(s, 'hurt');
  troopEvent(other, 'hurt');
  expect(G.troopWar.shared[0].fired).toBe(2);
});

test('army limits survive swapping kinds, re-equipping and loading. A new wave only refreshes its own limit', () => {
  freshGame(true);
  const rule: TroopRule = { id: 13, on: 'hurt', scope: 'army', perWave: 1, limit: 2, action: barrier };
  const s = uSpawn('ranger', 0, 5);
  const other = uSpawn('sniper', 1, 5);
  setUnitBoost('ranger', { rules: [rule] });
  troopEvent(s, 'hurt');
  setUnitBoost('ranger');
  setUnitBoost('sniper', { rules: [rule] });
  troopEvent(other, 'hurt');
  expect(other.battle).toBeNull();
  const saved = saveGame();
  const hash = stateHash();
  G.troopWar.shared[0].used = 0;
  expect(stateHash()).not.toBe(hash);
  loadGame(saved);
  expect(stateHash()).toBe(hash);
  const next = SOL[other.slot];
  troopEvent(next, 'hurt');
  expect(troopShield(next)).toBe(0);
  G.wave++;
  troopEvent(next, 'hurt');
  expect(troopShield(next)).toBe(10);
  G.time++;
  G.wave++;
  troopEvent(next, 'hurt');
  expect(troopShield(next)).toBe(0);
});

test('a primary kill every ten unlocks a real lion seal, which still lands after the summoner is gone', () => {
  freshGame(true);
  openGround(0, 10, 12);
  const s = uSpawn('ranger', 0, 7);
  setUnitBoost('ranger', {
    rules: [{ id: 5, on: 'kill', every: 10, scope: 'army', action: { type: 'lion', points: 35 } }],
  });
  for (let k = 0; k < 10; k++) {
    const i = zSpawn(ZTYPE.walker, 0, 13);
    Z.hp[i] = 0;
    Z.state[i] = ZSTATE.dying;
    fieldHit(s, i, 4, 30, s.x, s.z);
    expect(G.troopWar.queue).toHaveLength(k === 9 ? 1 : 0);
  }
  const j = dummy(0, 13);
  Z.stun[j] = 5;
  troopBlows();
  expect(REALM.due.some((d) => d.deed === 'unseal')).toBe(true);
  expect(REALM.signs.some((v) => v.kind === 'seal')).toBe(true);
  s.alive = false;
  runSim(0.5);
  const save = saveGame();
  runSim(3);
  const hash = stateHash();
  expect(REALM.signs.some((v) => v.kind === 'pounced')).toBe(true);
  expect(REALM.signs.some((v) => v.kind === 'ripped')).toBe(true);
  expect(Z.hp[j]).toBeLessThan(1e6);
  expect(G.troopWar.shared[0]).toMatchObject({ count: 0, fired: 1 });
  loadGame(save);
  runSim(3);
  expect(stateHash()).toBe(hash);
});

function twoArchers() {
  freshGame(true);
  const [x, z] = findSpot('tower');
  openGround(x, z, 12);
  const b = placeBuilding('tower', x, z, true);
  setUnitBoost('ranger', { leech: 1, rules: [{ on: 'hit', id: 101, action: barrier, limit: 1 }] });
  const a = uSpawn('ranger', x - 1.1, z);
  const s = uSpawn('ranger', x + 1.1, z);
  a.hp -= 20;
  s.hp -= 20;
  grantShield(s, 2, 5);
  expect(command({ t: 'garrison', ids: [a.id, s.id], id: b.id })).toBe('');
  garrisonStep(0.05);
  expect(b.garN).toBe(2);
  b.garCd[0] = 5;
  b.garCd[1] = 0;
  dummy(x, z + 6);
  garrisonStep(0.05);
  expect(P.n).toBe(1);
  expect(P.perch[0]).toBe(s.id);
  return b;
}

test('an arrow remembers its garrison shooter after another occupant leaves and the game loads', () => {
  const b = twoArchers();
  const was = b.garHp[1];
  expect(command({ t: 'unload', id: b.id, slot: 0 })).toBe('');
  const hash = stateHash();
  const save = saveGame();
  P.perch[0]++;
  expect(stateHash()).not.toBe(hash);
  loadGame(save);
  expect(stateHash()).toBe(hash);
  const tower = BLD[b.id];
  for (let n = 0; n < 20; n++) stepProjs(0.05);
  expect(P.n).toBe(0);
  expect(tower.garHp[0]).toBeGreaterThan(was);
  expect(tower.garCrew?.[0].battle?.clocks[0].fired).toBe(1);
  expect(command({ t: 'unload', id: tower.id })).toBe('');
  const s = SOL.find((u) => u.alive && u.battle?.clocks.length);
  expect(s?.battle?.shield).toBe(10);
  expect(s?.cd).toBeGreaterThan(0);
});

test('an arrow still deals damage when abandoned without transferring leech or hit credits', () => {
  const b = twoArchers();
  const was = b.garHp[0];
  expect(command({ t: 'unload', id: b.id, slot: 1 })).toBe('');
  for (let n = 0; n < 20; n++) stepProjs(0.05);
  expect(Z.hp[0]).toBeLessThan(1e6);
  expect(b.garHp[0]).toBe(was);
  expect(b.garCrew?.[0].battle).toBeNull();
  expect(SOL.some((u) => u.alive && u.battle?.clocks.length)).toBe(false);
});
