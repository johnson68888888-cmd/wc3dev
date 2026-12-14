// Burning zombies panic: steer heading jittered by a stateless hash of (id, time slot); boss unaffected.
import { beforeEach, expect, test } from 'vitest';
import { BURN_PANIC } from '../data/burn-panic.ts';
import { BURN } from '../data/status.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { fNext } from '../world/flow.ts';
import { CELL, cellX, cellZ, gBlock, NN } from '../world/grid.ts';
import { zStatusAdd } from './status.ts';
import { zUpdate } from './zombie-step.ts';
import { Z, type ZType, zIndex, zSpawn, zWake } from './zombies.ts';

const DT = 0.05;

/** A free cell whose flow target is free too, 20+ m from the camp: nothing to attack there. */
function openSpot(): [number, number] {
  for (let c = NN - 1; c >= 0; c--) {
    const nx = fNext[c];
    const x = cellX(c);
    const z = cellZ(c);
    if (nx >= 0 && gBlock[c] === CELL.free && gBlock[nx] === CELL.free && Math.hypot(x, z) > 20) return [x, z];
  }
  throw new Error('no open spot');
}

/**
 * Velocity direction (angle) of one zombie of `type` on the open spot, burning or not, after `steps` steps at time `t`.
 */
function heading(type: ZType, burning: boolean, t = 0, steps = 3): number {
  newGame(1, 5);
  freshGame(true);
  G.time = t;
  const [x, z] = openSpot();
  const i = zSpawn(type, x, z);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zWake(i);
  zIndex();
  for (let n = 0; n < steps; n++) {
    if (burning) zStatusAdd(i, 'burn', BURN.dur);
    zUpdate(DT);
  }
  return Math.atan2(Z.vx[i], Z.vz[i]);
}

beforeEach(() => {
  newGame(1, 5);
  freshGame(true);
});

test('a burning zombie heads differently from its non-burning twin', () => {
  const calm = heading(ZTYPE.walker, false);
  let differs = 0;
  for (let slot = 0; slot < 8; slot++) {
    if (Math.abs(heading(ZTYPE.walker, true, slot * BURN_PANIC.period) - calm) > 0.05) differs++;
  }
  expect(differs).toBeGreaterThan(4);
});

test('same inputs give the same heading', () => {
  expect(heading(ZTYPE.walker, true, 1.3)).toBe(heading(ZTYPE.walker, true, 1.3));
});

test('the jitter changes between time slots and stays within maxTurn', () => {
  const calm = heading(ZTYPE.walker, false, 0, 1);
  const hs = [0, 1, 2, 3, 4, 5].map((k) => heading(ZTYPE.walker, true, k * BURN_PANIC.period, 1));
  expect(new Set(hs.map((h) => h.toFixed(3))).size).toBeGreaterThan(3);
  for (const h of hs) {
    const d = Math.abs(Math.atan2(Math.sin(h - calm), Math.cos(h - calm)));
    expect(d).toBeLessThanOrEqual(BURN_PANIC.maxTurn + 0.3);
  }
});

test('the boss is not affected by burning', () => {
  expect(heading(ZTYPE.boss, true, 0.9)).toBe(heading(ZTYPE.boss, false, 0.9));
});
