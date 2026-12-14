// Spawn paths: on every map size, water and relief, each wave side has spawn cells whose flow route to the camp
// keeps to the wide passages, so fat zombies and the boss get through; fat zombies walk it; same spec, same passages.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { DEFAULT_MAP, MAP_CHOICES, MAP_SIZES, type MapSize, type MapSpec } from '../data/map.ts';
import { ZOMBIE, ZTYPE } from '../data/zombies.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { uClear } from '../units/units.ts';
import { fDist, fNext } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, gWide } from '../world/grid.ts';
import { Z, zSpawn } from './zombies.ts';

const SIZES = Object.keys(MAP_SIZES) as MapSize[];
const WATERS = Object.keys(MAP_CHOICES.water.options) as MapSpec['water'][];
const RELIEFS = Object.keys(MAP_CHOICES.relief.options) as MapSpec['relief'][];
const SEEDS = [1, 2, 3, 4, 5, 6];
const SPECS: MapSpec[] = SIZES.flatMap((size) =>
  WATERS.flatMap((water) =>
    RELIEFS.flatMap((relief) => SEEDS.map((seed) => ({ ...DEFAULT_MAP, seed, size, water, relief }))),
  ),
);

/** Starts a game on m and its first wave: G.sideCells holds the spawn cells. */
function firstWave(m: MapSpec): void {
  newGame(1, 3, m);
  command({ t: 'callWave' });
  simStep(1 / SIM_HZ);
  EV.clear();
}

/** Cells on the flow route from c that are neither wide nor the camp's buildings (0: the whole route is wide). */
function narrowOnRoute(c: number): number {
  let bad = 0;
  for (let at = c, k = 0; fDist[at] > 0 && k < 100000; at = fNext[at], k++)
    if (at < 0) return Number.POSITIVE_INFINITY;
    else if (!gWide[at] && gBlock[at] !== CELL.building) bad++;
  return bad;
}

test.each(SPECS)('$size $water $relief seed $seed: every side spawns on a wide route to the camp', (spec) => {
  firstWave(spec);
  expect(G.sideCells.length).toBe(4);
  for (const cells of G.sideCells) {
    expect(cells.length).toBeGreaterThan(0);
    for (const c of cells) expect(narrowOnRoute(c), `cell ${c}`).toBe(0);
  }
});

test.each(RELIEFS.flatMap((relief) => WATERS.map((water) => ({ relief, water }))))(
  'fat zombies from every side pass the camps and sleepers to the camp ($water $relief)',
  ({ relief, water }) => {
    firstWave({ ...DEFAULT_MAP, seed: 3, size: 'small', water, relief });
    expect(G.camps.length).toBeGreaterThan(0);
    uClear();
    G.spawnQ.length = 0;
    for (const b of BLD) if (b) b.hp = b.mhp = Number.MAX_SAFE_INTEGER;
    const fats = new Set<number>();
    for (const cells of G.sideCells)
      for (const u of [0.25, 0.75]) {
        const c = cells[Math.floor(u * cells.length)];
        fats.add(Z.id[zSpawn(ZTYPE.fat, cellX(c), cellZ(c))]);
      }
    const near = new Set<number>();
    for (let s = 0; s < 200 * SIM_HZ && near.size < fats.size; s++) {
      simStep(1 / SIM_HZ);
      EV.clear();
      for (let i = 0; i < Z.n; i++)
        if (fats.has(Z.id[i]) && fDist[cellIdx(Z.x[i], Z.z[i])] < ZOMBIE.wakeFlow) near.add(Z.id[i]);
    }
    expect(near.size).toBe(fats.size);
  },
);

test('the same spec opens the same wide passages', () => {
  const wide = (seed: number): string => {
    newGame(1, 1, { ...DEFAULT_MAP, seed, size: 'small', relief: 'highland', water: 'lakes' });
    return gWide.join('');
  };
  const a = wide(9);
  expect(wide(10)).not.toBe(a);
  expect(wide(9)).toBe(a);
});
