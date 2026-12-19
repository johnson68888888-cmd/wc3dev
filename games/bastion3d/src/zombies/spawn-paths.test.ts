// Spawn paths: on every map size, water and relief, each wave side has spawn cells whose flow route to the camp
// keeps to the wide passages, so fat zombies and the boss get through; fat zombies walk it; same spec, same passages.
// Small to large maps here; huge and giant maps in spawn-paths-huge / -giant.test.ts, which run beside this one.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { DEFAULT_MAP, MAP_SIZES } from '../data/map.ts';
import { ZOMBIE, ZTYPE } from '../data/zombies.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { uClear } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { cellIdx, cellX, cellZ, gWide } from '../world/grid.ts';
import { firstWave, RELIEFS, SIZES_BY_FILE, spawnRoutes, specsOf, WATERS } from './spawn-paths-check.ts';
import { Z, zSpawn } from './zombies.ts';

test('the spawn-path test files together take every map size', () => {
  expect(Object.values(SIZES_BY_FILE).flat().sort()).toEqual(Object.keys(MAP_SIZES).sort());
});

test.each(specsOf(SIZES_BY_FILE['spawn-paths']))(
  '$size $water $relief seed $seed: every side spawns on a wide route to the camp',
  (spec) => expect(spawnRoutes(spec)).toEqual({ sides: 4, empty: 0, narrow: [] }),
);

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
