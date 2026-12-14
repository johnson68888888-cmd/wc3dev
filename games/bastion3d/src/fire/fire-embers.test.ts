// Embers (fire-embers.ts): a burning tree throws sparks downwind onto a tree beyond its neighbours; none upwind.
import { beforeEach, expect, test, vi } from 'vitest';
import { FIRE_EMBER } from '../data/fire.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { CELL, gBlock, gFire, N, trees } from '../world/grid.ts';

const wind = vi.hoisted(() => ({ dir: 0, amp: 0 }));
vi.mock('../weather/wind-sim.ts', () => ({ windAt: () => wind }));

const SRC = 40 * N + 40;
const EAST = SRC + 4;
const WEST = SRC - 4;
const TICKS = 60;

/** One burning tree at SRC with a tree 4 cells east and one 4 cells west, all else free. Returns the cells lit. */
function run(amp: number): Set<number> {
  freshGame(true);
  EV.clear();
  trees.length = 0;
  wind.dir = 0;
  wind.amp = amp;
  for (let z = 30; z < 50; z++) for (let x = 30; x < 50; x++) gBlock[z * N + x] = CELL.free;
  for (const c of [SRC, EAST, WEST]) gBlock[c] = CELL.tree;
  const lit = new Set<number>();
  for (let i = 0; i < TICKS; i++) {
    gFire[SRC] = 255;
    runSim(10, undefined, () => {
      for (let k = 0; k < EV.n; k++) if (EV.kind[k] === E.treeIgnited) lit.add(EV.id[k]);
    });
  }
  return lit;
}

beforeEach(() => EV.clear());

test('strong east wind: an ember lights the tree 4 cells east, never the one upwind', () => {
  expect(FIRE_EMBER.min).toBeLessThanOrEqual(4);
  expect(FIRE_EMBER.reach).toBeGreaterThanOrEqual(4);
  const lit = run(1);
  expect(lit.has(EAST)).toBe(true);
  expect(lit.has(WEST)).toBe(false);
});

test('no wind: no ember jumps', () => {
  const lit = run(0);
  expect(lit.has(EAST)).toBe(false);
  expect(lit.has(WEST)).toBe(false);
});
