// Heavy live fire and stable mid-salvo reloading. All boosts and placements stay in test fixtures.
import { expect, test } from 'vitest';
import { BOOST_KINDS } from '../data/unit-boost.ts';
import { stressArmy, stressBoosts, stressEnemies } from '../dev/army-stress.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { setUnitBoost } from './army-boost.ts';
import { P } from './proj-store.ts';
import { SOL, uSpawn } from './units.ts';

function army(): void {
  freshGame(true, 'off');
  const boosts = stressBoosts(true);
  for (const key of BOOST_KINDS) setUnitBoost(key, boosts[key]);
  for (const [kind, x, z] of stressArmy(600, 'storm')) uSpawn(kind, x, z);
  for (const [type, x, z, hp] of stressEnemies(10_000, 'storm')) {
    const i = zSpawn(type, x, z, true, 1);
    Z.hp[i] = Z.mhp[i] = hp;
  }
  zIndex();
  EV.clear();
}

function fight(steps: number): { events: Uint32Array; peak: number; hash: string } {
  const events = new Uint32Array(Math.max(...Object.values(E)) + 1);
  let peak = 0;
  for (let k = 0; k < steps; k++) {
    simStep(1 / SIM_HZ);
    peak = Math.max(peak, EV.n);
    for (let j = 0; j < EV.n; j++) events[EV.kind[j]]++;
    EV.clear();
  }
  return { events, peak, hash: stateHash() };
}

test('10,000 enemies and 600 empowered troops keep the same damage, hits and effects through a live save', () => {
  army();
  expect(Z.n).toBe(10_000);
  expect(SOL.filter((s) => s.alive)).toHaveLength(600);
  const before = fight(60);
  expect(G.troopWar.queue.length).toBeGreaterThan(0);
  expect(P.n).toBeGreaterThan(0);
  const saved = saveGame();
  const after = fight(60);
  expect(Math.max(before.peak, after.peak)).toBeGreaterThan(1024);
  for (const event of [E.zombieHit, E.zombieCrit, E.troopBurst, E.chain, E.rayEnd, E.soldierHit]) {
    expect(after.events[event], String(event)).toBeGreaterThan(0);
  }
  expect(SOL.every((s) => Number.isFinite(s.hp))).toBe(true);
  expect(SOL.filter((s) => s.battle?.stacks).length).toBeGreaterThan(100);
  expect(SOL.filter((s) => s.battle?.shield).length).toBeGreaterThan(100);
  loadGame(saved);
  expect(stateHash()).toBe(before.hash);
  expect(fight(60)).toEqual(after);
});
