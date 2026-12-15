// Economy and building rules: income tick, houses, placement limits, sawmill trees, wall lines, footprints.
import { expect, test } from 'vitest';
import { bDestroy, footprint, placeBuilding } from '../buildings/buildings.ts';
import { sawPreview, sawWoodRate } from '../buildings/sawmill.ts';
import { placeCheck } from '../buildings/tech.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { findSpot, freeNearFp, freshGame, runSim } from '../dev/test-fixtures.ts';
import { gClaim } from '../world/grid.ts';
import { command } from './commands.ts';
import { HUMAN } from './faction.ts';
import { ecoRecalc } from './game.ts';
import { G, wallet } from './game-state.ts';

test('income: every economy tick the camp pays its income', () => {
  freshGame();
  wallet(HUMAN).gold = 100;
  wallet(HUMAN).wood = 100;
  G.ecoT = ECO_TICK;
  runSim(ECO_TICK + 0.02);
  expect([wallet(HUMAN).gold, wallet(HUMAN).wood]).toEqual([100 + BDEF.cc.ig, 100 + BDEF.cc.iw]);
});

test('house: build command pays, adds pop and income only when done', () => {
  freshGame();
  const [x, z] = findSpot('house');
  const w0 = wallet(HUMAN).wood;
  expect(command({ t: 'build', key: 'house', x, z })).toBe('');
  expect(wallet(HUMAN).wood).toBe(w0 - BDEF.house.wood);
  ecoRecalc();
  expect(G.popCap[HUMAN]).toBe(BDEF.cc.pop);
  runSim(BDEF.house.bt + 0.2);
  ecoRecalc();
  expect([G.popCap[HUMAN], G.income[HUMAN].gold]).toEqual([BDEF.cc.pop + BDEF.house.pop, BDEF.cc.ig + BDEF.house.ig]);
});

test('placement: not outside territory, not on a building, not without money', () => {
  freshGame();
  const [ox, oz] = freeNearFp('house', 50, 0);
  expect(placeCheck(HUMAN, BDEF.house, footprint(BDEF.house, ox, oz))).toBe('outTerr');
  const [x, z] = findSpot('house');
  placeBuilding('house', x, z, true);
  expect(placeCheck(HUMAN, BDEF.house, footprint(BDEF.house, x, z))).toBe('occupied');
  const [tx, tz] = findSpot('tower');
  wallet(HUMAN).gold = 0;
  wallet(HUMAN).wood = 0;
  expect(command({ t: 'build', key: 'tower', x: tx, z: tz })).not.toBe('');
  expect([wallet(HUMAN).gold, wallet(HUMAN).wood]).toEqual([0, 0]);
});

test('sawmill: produces wood near trees, two mills share no tree, demolish frees trees for the neighbour', () => {
  freshGame();
  const gx = Math.cos(0.6) * 25 * 0.68;
  const gz = Math.sin(0.6) * 25 * 0.68;
  const s1 = placeBuilding('saw', ...freeNearFp('saw', gx, gz), true);
  const s2 = placeBuilding('saw', ...freeNearFp('saw', gx + 3.2, gz - 3.2), true);
  expect(s1.woodRate).toBeGreaterThan(0);
  expect(s2.trees.filter((c: number) => s1.trees.includes(c))).toEqual([]);
  expect(s2.trees.every((c: number) => gClaim[c] === s2.id)).toBe(true);
  const had = s2.trees.length;
  bDestroy(s1, true);
  expect(s1.trees.length).toBe(0);
  expect(gClaim.indexOf(s1.id)).toBe(-1);
  // the neighbour takes over the freed trees in its reach, up to its cap
  expect(s2.trees.length).toBeGreaterThan(had);
  expect(s2.trees.length).toBe(Math.min(BLD_RULES.sawTrees, sawPreview(s2.x, s2.z, s2.id)));
  expect(s2.woodRate).toBe(sawWoodRate(s2.trees.length));
});

test('sawmill yield: one wood per treesPerWood trees; trees past the cap and wood past sawWood do not count', () => {
  const R = BLD_RULES;
  expect(sawWoodRate(R.treesPerWood - 1)).toBe(0);
  expect(sawWoodRate(R.treesPerWood * 2)).toBe(2);
  expect(sawWoodRate(R.sawTrees * 3)).toBe(Math.min(R.sawWood, R.sawTrees / R.treesPerWood));
});

test('footprint: writes into `out`, replacing its cells', () => {
  const out = footprint(BDEF.house, 0, 0);
  const cells = out.cells;
  expect(footprint(BDEF.wall, 3.5, 3.5, out)).toBe(out);
  expect(out.cells).toBe(cells);
  expect(out.cells).toHaveLength(1);
  expect([out.cx, out.cz]).toEqual([3.5, 3.5]);
});

test('demolish: a site under construction refunds everything, a finished building a part', () => {
  freshGame();
  const [x, z] = findSpot('house');
  const site = placeBuilding('house', x, z);
  expect(site.done).toBe(false);
  const [g0, w0] = [wallet(HUMAN).gold, wallet(HUMAN).wood];
  expect(command({ t: 'demolish', id: site.id })).toBe('');
  expect([wallet(HUMAN).gold - g0, wallet(HUMAN).wood - w0]).toEqual([
    Math.floor(BDEF.house.gold * BLD_RULES.cancelRefund),
    Math.floor(BDEF.house.wood * BLD_RULES.cancelRefund),
  ]);
  const done = placeBuilding('house', x, z, true);
  const [g1, w1] = [wallet(HUMAN).gold, wallet(HUMAN).wood];
  expect(command({ t: 'demolish', id: done.id })).toBe('');
  expect([wallet(HUMAN).gold - g1, wallet(HUMAN).wood - w1]).toEqual([
    Math.floor(BDEF.house.gold * BLD_RULES.refund),
    Math.floor(BDEF.house.wood * BLD_RULES.refund),
  ]);
});
