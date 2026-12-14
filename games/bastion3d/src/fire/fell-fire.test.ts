// A burning tree felled by something else (sawmill, lich) leaves no hidden fire source (grid.ts fellTree clears gFire).
import { beforeEach, expect, test } from 'vitest';
import { FIRE } from '../data/fire.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { CELL, fellTree, gBlock, gFire, N, trees } from '../world/grid.ts';
import { burnTicks, lightTree } from './fire-spread.ts';

beforeEach(() => EV.clear());

/** A standing tree with the most standing trees among its 8 neighbours. */
function crowdedTree(): { c: number; nb: number[] } {
  let best = { c: -1, nb: [] as number[] };
  for (const t of trees) {
    const nb: number[] = [];
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const nc = t.c + dz * N + dx;
        if ((dx || dz) && gBlock[nc] === CELL.tree) nb.push(nc);
      }
    if (nb.length > best.nb.length) best = { c: t.c, nb };
  }
  return best;
}

test('a burning tree felled by other means stops burning: no spread, no fire left on the cell', () => {
  freshGame(true);
  G.map = { ...G.map, weather: 'clear' };
  const { c, nb } = crowdedTree();
  expect(nb.length).toBeGreaterThan(0);
  lightTree(c, burnTicks());
  expect(gFire[c]).toBeGreaterThan(0);
  fellTree(c);
  expect(gFire[c]).toBe(0);
  EV.clear();
  const ignited: number[] = [];
  runSim(FIRE.burn * 3, undefined, () => {
    for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.treeIgnited) ignited.push(EV.id[i]);
    expect(gFire[c]).toBe(0);
  });
  expect(ignited).toEqual([]);
  for (const nc of nb) expect(gFire[nc]).toBe(0);
});
