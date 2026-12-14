// Status effects: the table's zombie rows map to Z columns; stun and slow run down step by step, slow held while
// stunned; the hero's statuses replace and run down to 0.
import { expect, test } from 'vitest';
import { STATUS, Z_STATUS } from '../data/status.ts';
import { dummy, freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { heroStatusAdd, heroStatusStep, zStatusAdd, zStatusShare } from './status.ts';
import { Z, zRowOf } from './zombies.ts';

test('each zombie status has its left / full columns; a hold names an earlier zombie row', () => {
  Z_STATUS.forEach((k, s) => {
    expect(Z[k]).toBeInstanceOf(Float32Array);
    expect(Z[`${k}Full` as const]).toBeInstanceOf(Float32Array);
    const h = (STATUS[k] as { hold?: string }).hold;
    if (h) expect(Z_STATUS.indexOf(h as (typeof Z_STATUS)[number])).toBeLessThan(s);
  });
});

test('a stun and a slow on one zombie expire at the right step: the slow waits out the stun', () => {
  freshGame();
  const id = Z.id[dummy(40, 40)];
  const row = (): number => zRowOf(id, 0);
  // off step boundaries (float32 columns): the stun runs out on step 11, then the slow needs 6 more
  zStatusAdd(row(), 'stun', 0.52);
  zStatusAdd(row(), 'slow', 0.27);
  zStatusAdd(row(), 'slow', 0.1); // shorter: the running time stays (max)
  expect(zStatusShare(row(), 'slow')).toBe(1);
  let stunEnd = -1;
  let slowEnd = -1;
  for (let n = 1; n <= 30; n++) {
    simStep(1 / SIM_HZ);
    if (stunEnd < 0 && Z.stun[row()] <= 0) stunEnd = n;
    if (slowEnd < 0 && Z.slow[row()] <= 0) slowEnd = n;
    if (n <= 11) expect(Z.slow[row()]).toBeCloseTo(0.27, 6);
  }
  expect(stunEnd).toBe(11);
  expect(slowEnd).toBe(11 + 6);
});

test('hero statuses: a new cast replaces the time; each runs down at its tick, never below 0', () => {
  freshGame();
  heroStatusAdd('bulwark', 3);
  heroStatusAdd('ward', 2);
  heroStatusStep('early', 1);
  expect(G.hero.st.bulwark).toBe(2);
  expect(G.hero.st.ward).toBe(2);
  heroStatusStep('late', 5);
  expect(G.hero.st.ward).toBe(0);
  heroStatusAdd('bulwark', 1);
  expect(G.hero.st.bulwark).toBe(1);
  expect(G.hero.stFull.bulwark).toBe(1);
});
