// Long-run soak: an 8-minute siege fed fresh zombies each minute; every collection that could grow with game time
// stays bounded (ground loot, command log, event queue, zombie / soldier / projectile stores, run counters).
import { rng, TAU } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { LOOT } from '../data/loot.ts';
import { ZTYPE } from '../data/zombies.ts';
import { siege, siegeStep } from '../dev/siege-fixture.ts';
import { lootRoll } from '../gear/loot.ts';
import { RUN } from '../meta/run-stats.ts';
import { P, PROJ_MAX } from '../units/projectiles.ts';
import { SOL } from '../units/units.ts';
import { MAXZ, Z, zSpawn } from '../zombies/zombies.ts';
import { CMD } from './commands.ts';
import { EV } from './events.ts';
import { G } from './game-state.ts';
import { SIM_HZ } from './sim.ts';

const MINUTES = 8;
const TOP_UP = 3000;
/** Kills per minute the siege itself does not produce: elite rolls on the ground, nobody picks the gear up. */
const ELITES = 75;

function refill(r: () => number): void {
  for (let k = 0; Z.n < TOP_UP; k++) {
    const a = r() * TAU;
    const d = 30 + r() * 30;
    zSpawn(k % 5 === 0 ? ZTYPE.runner : ZTYPE.walker, Math.cos(a) * d, Math.sin(a) * d, true, 1);
  }
}

test(`a siege of ${MINUTES} minutes keeps every collection bounded`, { timeout: 600_000 }, () => {
  siege();
  const r = rng(5);
  const cmdLog0 = CMD.log.length;
  const evCap0 = EV.kind.length;
  const runLen0 = RUN.length;
  const zCap0 = Z.cap;
  let maxDrops = 0;
  let maxEv = 0;
  let maxSol = 0;
  let maxP = 0;
  for (let s = 1; s <= MINUTES * 60 * SIM_HZ; s++) {
    if (s % (60 * SIM_HZ) === 0) {
      refill(r);
      for (let k = 0; k < ELITES; k++) lootRoll('elite', k, 0);
    }
    siegeStep();
    if (s % SIM_HZ === 0) {
      maxDrops = Math.max(maxDrops, G.loot.drops.length);
      maxEv = Math.max(maxEv, EV.kind.length);
      maxSol = Math.max(maxSol, SOL.length);
      maxP = Math.max(maxP, P.n);
    }
  }
  const dropped = G.loot.next - 1;
  console.log(`soak: dropped=${dropped} onGround=${G.loot.drops.length} kills=${G.kills} Z.n=${Z.n} SOL=${SOL.length}`);
  expect(dropped).toBeGreaterThan(LOOT.dropCap); // the run really overflowed the cap
  expect(maxDrops).toBeLessThanOrEqual(LOOT.dropCap);
  expect(CMD.log.length).toBe(cmdLog0);
  expect(maxEv).toBe(evCap0);
  expect(EV.kind.length).toBe(evCap0);
  expect(Z.cap).toBe(zCap0);
  expect(Z.cap).toBe(MAXZ);
  expect(Z.n).toBeLessThanOrEqual(MAXZ);
  expect(maxSol).toBeLessThanOrEqual(SOL.length);
  expect(P.cap).toBe(PROJ_MAX);
  expect(maxP).toBeLessThanOrEqual(PROJ_MAX);
  expect(RUN.length).toBe(runLen0);
});
