// Exercise real map generation, base founding, wave sources and save restoration, including large dense forests.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { FRONT_RULE, FRONTS, frontAlly, frontBase, frontPoint } from '../data/fronts.ts';
import { NESTS } from '../data/horde-buildings.ts';
import { DEFAULT_MAP, FOREST, type MapSpec } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { MARCH, ZT, ZTYPE } from '../data/zombies.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { marchFactor, marchHop } from '../zombies/front-march.ts';
import { computeSideCells } from '../zombies/wave-sides.ts';
import { astar, fDist, fNext, groundRegion } from './flow.ts';
import { laneOffset, nestGround, OFF_LANE } from './front-grid.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, HALF, N, trees } from './grid.ts';

function verify(m: MapSpec): void {
  const f = FRONTS[m.seed];
  newGame(1, 1, m, { ...DEFAULT_RULES, allies: true, horde: 'full' });
  expect([CAMP.x, CAMP.z]).toEqual(frontBase(m, f));
  const ally = BLD.filter((b) => b.def.key === 'cc')[1];
  const hive = BLD.find((b) => b.def.key === 'hive');
  const [ax, az] = frontAlly(m, f);
  const [hx, hz] = frontPoint(m, f.hive);
  expect(ally).toBeDefined();
  expect(Math.hypot(ally.x - ax, ally.z - az)).toBeLessThan(1);
  expect(hive).toBeDefined();
  expect(Math.hypot((hive?.x ?? 0) - hx, (hive?.z ?? 0) - hz)).toBeLessThan(1);
  expect(LAYER.doc).toBeTruthy();
  computeSideCells();
  const region = groundRegion(cellIdx(CAMP.x, CAMP.z + 5));
  expect(region).toBeGreaterThanOrEqual(0);
  expect(groundRegion(cellIdx(ax, az + 5))).toBe(region);
  for (const lane of f.lanes) {
    const [x, z] = frontPoint(m, lane.via[0]);
    const c = cellIdx(x, z);
    expect(astar(CAMP.x, CAMP.z + 5, x, z)).not.toBeNull();
    expect(fDist[c]).toBeLessThan(Number.POSITIVE_INFINITY);
    expect(groundRegion(c)).toBe(region);
    expect(G.sideCells[lane.side]).toContain(c);
  }
  for (const c of G.sideCells.flat())
    expect(
      f.lanes.some((l) => {
        const [x, z] = frontPoint(m, l.via[0]);
        return Math.max(Math.abs(cellX(c) - x), Math.abs(cellZ(c) - z)) <= FRONT_RULE.spawn + 1;
      }),
    ).toBe(true);
  if (f.pass) checkPass(f.pass);
}
function checkPass(pass: 'east' | 'north'): void {
  for (const b of BLD)
    if (b.def.key === 'nest')
      for (const c of b.cells) {
        expect(pass === 'east' ? cellX(c) : -cellZ(c)).toBeGreaterThanOrEqual(FRONT_RULE.nestBuffer);
      }
  expect(nestGround(cellIdx(CAMP.x, CAMP.z))).toBe(false);
  expect(nestGround(cellIdx(0, 0))).toBe(false);
  for (let i = 0; i < N; i++) {
    const c = pass === 'east' ? i * N + HALF : HALF * N + i;
    expect(gBlock[c]).toBe(Math.abs(i + 0.5 - HALF) > FRONT_RULE.pass ? CELL.cliff : CELL.free);
  }
}
test.each(MAP_PRESETS)('fixed fronts $name keep every start connected in dense forest', ({ map }) => {
  for (const [start] of FRONTS[map.seed].bases.entries())
    verify({ ...map, spawn: 'center', start, size: 'small', weather: 'rain', trees: 'lush' });
});
test.each(['huge', 'vast', 'epic'] as const)(
  'large map %s keeps both fixed mouths',
  (size) => {
    verify({ ...MAP_PRESETS[2].map, spawn: 'center', start: 0, size, trees: 'lush' });
    const sp = ZT[ZTYPE.walker].spd;
    expect(marchFactor(MARCH.full, sp)).toBe(size === 'huge' ? 1 : MARCH[size]);
    expect(marchFactor(MARCH.normal, sp)).toBe(1);
    expect(marchFactor(MARCH.full, ZT[ZTYPE.runner].spd) * ZT[ZTYPE.runner].spd).toBeLessThanOrEqual(MARCH.cap);
    expect(trees.some((t) => !t.dead && t.s < FOREST.minScale)).toBe(true);
    if (size === 'epic') expect(BLD.filter((b) => b.def.key === 'nest')).toHaveLength(NESTS.start);
  },
  30000,
);
test('an army can march from the west slope through the snow pass on the largest map', () => {
  const p = MAP_PRESETS.find((p) => p.map.seed === 6188);
  if (!p) throw Error('Missing snow pass');
  verify({ ...p.map, spawn: 'center', start: 1, size: 'epic', trees: 'lush' });
}, 30000);
test('reloading a campaign restores the selected site after a custom map', () => {
  verify({ ...MAP_PRESETS[0].map, spawn: 'center', start: 3 });
  const save = saveGame();
  const hash = stateHash();
  newGame(1, 1, DEFAULT_MAP);
  loadGame(save);
  expect(stateHash()).toBe(hash);
});

test('the pass opens out on the west bank and the horde fans out without stepping uphill', () => {
  verify({ ...MAP_PRESETS[2].map, spawn: 'center', start: 0, size: 'giant', trees: 'lush' });
  const x = -FRONT_RULE.flare;
  const edge = FRONT_RULE.road + 1;
  expect(laneOffset[cellIdx(0, edge)]).toBe(OFF_LANE);
  expect(laneOffset[cellIdx(x, edge)]).not.toBe(OFF_LANE);
  const c = cellIdx(x, 0);
  const choices = new Set<number>();
  for (let id = 1; id <= 32; id++) {
    const hop = marchHop(c, fNext[c], id);
    expect(fDist[hop]).toBeLessThan(fDist[c]);
    expect(gBlock[hop]).toBe(CELL.free);
    choices.add(hop);
  }
  expect(choices.size).toBeGreaterThan(1);
});
