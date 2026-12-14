// Save / load cost at the DESIGN.md scale target (3000 zombies, 50 soldiers, a 2000-command log) and the Save's size.
// Run: npm run bench -- save.bench.
import { serialize } from 'node:v8';
import { machineScale } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { siege } from '../dev/siege-fixture.ts';
import { CMD } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { loadGame, saveGame } from './save.ts';

/** Budget for one saveGame or one loadGame of fresh data, ms, before machineScale. */
const BUDGET_MS = 25;
const SOLDIERS = 50;
const LOG_COMMANDS = 2000;

function scene(): void {
  siege();
  for (let i = 0; i < SOLDIERS; i++) uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 10) - 5, 2 + Math.floor(i / 10));
  CMD.restore(
    Array.from({ length: LOG_COMMANDS }, (_, i) => ({
      step: i,
      cmd: { t: 'build', key: 'wall', x: i % 40, z: i >> 6 },
    })),
  );
  G.step = LOG_COMMANDS;
}

function budgetMs(what: string): number {
  const scale = machineScale();
  console.log(`${what}: budget ${(BUDGET_MS * scale).toFixed(2)} ms (machine scale ${scale.toFixed(2)})`);
  return BUDGET_MS * scale;
}

test('saveGame and loadGame at the siege scale', async ({ bench }) => {
  scene();
  const save = saveGame();
  console.log(`save size: ${(serialize(save).byteLength / 1024).toFixed(0)} KiB (v8 serialized)`);
  const budget = budgetMs('save/load');
  const saveMs = (await bench('saveGame', saveGame).run({ time: 2000 })).latency.p50;
  let fresh = structuredClone(save);
  const refresh = (): void => {
    fresh = structuredClone(save);
  };
  // The measured time excludes the per-run clone in beforeEach (2.5 ms each), so a short window keeps wall time down.
  const owned = bench('loadGame, fresh data (owned)', { beforeEach: refresh }, () => loadGame(fresh, { owned: true }));
  const ownedMs = (await owned.run({ time: 100 })).latency.p50;
  const cloneMs = (await bench('loadGame, cloning', () => loadGame(save)).run({ time: 2000 })).latency.p50;
  console.log(
    `saveGame ${saveMs.toFixed(2)} ms, loadGame owned ${ownedMs.toFixed(2)} ms, ` +
      `loadGame cloning ${cloneMs.toFixed(2)} ms (medians)`,
  );
  expect(saveMs).toBeLessThan(budget);
  expect(ownedMs).toBeLessThan(budget);
}, 60_000);
