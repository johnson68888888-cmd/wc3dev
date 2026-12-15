// Ownership timing at exact simulation boundaries, through save/load and replay.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { IDLE_SECONDS, RETURN_TIMES } from '../data/ai.ts';
import { UDEF } from '../data/units.ts';
import { dummy, findSpot, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { zId, zRemove } from '../zombies/zombies.ts';
import { playerDeputy } from './control-state.ts';

function steps(n: number): void {
  for (let i = 0; i < n; i++) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
}

test('soldier and hero timers differ by default, restarting on the latest command', () => {
  const { hero } = withHero();
  const s = SOL[0];
  playerDeputy().scope = 'all';
  command({ t: 'deputy', on: true });
  command({ t: 'halt', kind: 'stop', ids: [hero.id, s.id] });
  steps(SIM_HZ);
  command({ t: 'halt', kind: 'stop', ids: [s.id] });
  steps(IDLE_SECONDS.soldier * SIM_HZ - 1);
  expect(s.ai).toBe(false);
  steps(1);
  expect([s.ai, hero.ai]).toEqual([true, false]);
  steps((IDLE_SECONDS.hero - IDLE_SECONDS.soldier - 1) * SIM_HZ - 1);
  expect(hero.ai).toBe(false);
  steps(1);
  expect(hero.ai).toBe(true);
});

test.each(RETURN_TIMES)('idle return choice %s is logged and applies at the selected step', (delay) => {
  freshGame();
  command({ t: 'deputy', on: true });
  expect(command({ t: 'deputy', delay })).toBe('');
  expect(CMD.log.at(-1)?.cmd).toEqual({ t: 'deputy', delay });
  const b = placeBuilding('tower', ...findSpot('tower'), true);
  expect(command({ t: 'upgrade', id: b.id })).toBe('');
  const seconds = typeof delay === 'number' ? delay : delay === 'default' ? IDLE_SECONDS.building : 90;
  steps(Math.max(0, seconds * SIM_HZ - 1));
  expect(b.ai).toBe(false);
  steps(1);
  expect(b.ai).toBe(delay !== 'never');
});

test('immediate return waits for a construction site to finish', () => {
  freshGame();
  command({ t: 'deputy', on: true, delay: 0 });
  const b = placeBuilding('tower', ...findSpot('tower'), false);
  expect(command({ t: 'ctl', ids: { buildings: [b.id] }, ai: false })).toBe('');
  steps(1);
  expect(b.ai).toBe(false);
  expect(runSim(30, () => b.done)).toBe(true);
  expect(b.ai).toBe(true);
});

test('a one-step repair gets the full idle interval after completion', () => {
  freshGame();
  command({ t: 'deputy', on: true });
  const b = BLD[0];
  b.hp = b.mhp * 0.99;
  b.hitT = -99;
  expect(command({ t: 'repair', ids: [b.id] })).toBe('');
  steps(1);
  expect(b.rep).toBe(0);
  steps(IDLE_SECONDS.building * SIM_HZ - 1);
  expect(b.ai).toBe(false);
  steps(1);
  expect(b.ai).toBe(true);
});

test('changing the delay applies to elapsed idle time and rejects invalid durations', () => {
  freshGame();
  command({ t: 'deputy', on: true, delay: 'never' });
  const b = BLD[0];
  command({ t: 'ctl', ids: { buildings: [b.id] }, ai: false });
  steps(15 * SIM_HZ - 1);
  expect(command({ t: 'deputy', delay: -1 as 15 })).toBe('badDelay');
  expect(playerDeputy().delay).toBe('never');
  expect(command({ t: 'deputy', delay: 15 })).toBe('');
  steps(1);
  expect(b.ai).toBe(true);
});

test('a training queue must empty before the building starts counting', () => {
  freshGame(true);
  command({ t: 'deputy', on: true });
  const b = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'train', id: b.id, unit: 'ranger' })).toBe('');
  expect(runSim(UDEF.ranger.bt + 1, () => !b.queue.length)).toBe(true);
  steps(IDLE_SECONDS.building * SIM_HZ - 1);
  expect(b.ai).toBe(false);
  steps(1);
  expect(b.ai).toBe(true);
});

test('immediate waits for arrival, target death or stop; hold and patrol remain active', () => {
  freshGame();
  playerDeputy().scope = 'all';
  command({ t: 'deputy', on: true, delay: 0 });
  const [s, p, h] = SOL;
  command({ t: 'order', ids: [s.id], kind: 'move', x: 7, z: 6 });
  command({ t: 'order', ids: [p.id], kind: 'patrol', x: 6, z: 7 });
  command({ t: 'halt', ids: [h.id], kind: 'hold' });
  steps(1);
  expect(s.ai).toBe(false);
  expect(runSim(15, () => s.ai)).toBe(true);
  expect(s.order.kind).toBe('stop');
  const i = dummy(s.x + 1, s.z);
  expect(command({ t: 'attack', ids: [s.id], zid: zId(i) })).toBe('');
  steps(1);
  expect(s.ai).toBe(false);
  zRemove(i);
  steps(1);
  expect([s.ai, p.ai, h.ai]).toEqual([true, false, false]);
  command({ t: 'halt', ids: [p.id, h.id], kind: 'stop' });
  steps(1);
  expect([p.ai, h.ai]).toEqual([true, true]);
});

test('a stale slot cannot return a replacement, and saving the unit scope and timers preserves the hash', () => {
  freshGame();
  playerDeputy().scope = 'all';
  command({ t: 'deputy', on: true });
  const s = SOL[0];
  command({ t: 'halt', ids: [s.id], kind: 'stop' });
  steps(5);
  const save = saveGame();
  const hash = stateHash();
  playerDeputy().held[0].since++;
  expect(stateHash()).not.toBe(hash);
  loadGame(save);
  expect(stateHash()).toBe(hash);
  SOL[0].alive = false;
  const other = uSpawn('ranger', 3, 5);
  expect(other.slot).toBe(s.slot);
  command({ t: 'halt', ids: [other.id], kind: 'hold' });
  steps(IDLE_SECONDS.soldier * SIM_HZ);
  expect(other.ai).toBe(false);
  expect(playerDeputy().held.map((r) => r.id)).toEqual([other.id]);
});

test('a logged manual takeover, return, delay and automatic takeover replay and continue from mid-delay', () => {
  newGame(1, 5);
  expect(command({ t: 'deputy', on: true })).toBe('');
  const ids = { buildings: [BLD[0].id] };
  command({ t: 'ctl', ids, ai: false });
  steps(1);
  command({ t: 'ctl', ids, ai: true });
  expect(command({ t: 'deputy', delay: 30 })).toBe('');
  command({ t: 'cheat', op: { k: 'gold', n: 3000 } });
  command({ t: 'cheat', op: { k: 'wood', n: 3000 } });
  const [x, z] = findSpot('tower');
  expect(command({ t: 'build', key: 'tower', x, z })).toBe('');
  const b = BLD[BLD.length - 1];
  expect(runSim(30, () => b.done)).toBe(true);
  expect(command({ t: 'upgrade', id: b.id })).toBe('');
  steps(3 * SIM_HZ);
  expect(playerDeputy().held).toHaveLength(1);
  const saved = saveGame();
  const mid = stateHash();
  const log = [...CMD.log];
  const at = G.step;
  steps(27 * SIM_HZ);
  expect(b.ai).toBe(true);
  const end = stateHash();
  replayGame(1, 5, log, at);
  expect(stateHash()).toBe(mid);
  steps(27 * SIM_HZ);
  expect(stateHash()).toBe(end);
  loadGame(saved);
  expect(stateHash()).toBe(mid);
  steps(27 * SIM_HZ);
  expect(stateHash()).toBe(end);
});

test('both owner columns contribute to the hash independently', () => {
  freshGame();
  const original = stateHash();
  BLD[0].ai = true;
  expect(stateHash()).not.toBe(original);
  BLD[0].ai = false;
  SOL[0].ai = true;
  expect(stateHash()).not.toBe(original);
});
