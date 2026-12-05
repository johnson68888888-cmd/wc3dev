// Economy and building rules: income tick, houses, placement limits, sawmill trees, wall lines, footprints.
import { expect, test } from 'vitest';
import { bDestroy, footprint, placeBuilding, placeCheck, WALL_LINE_MAX, wallLine } from './buildings.ts';
import { command } from './commands.ts';
import { BDEF } from './data/buildings.ts';
import { ecoRecalc } from './game.ts';
import { G } from './game-state.ts';
import { gClaim } from './grid.ts';
import { findSpot, freeNearFp, freshGame, runSim } from './test-fixtures.ts';

test('income: every 5 s the camp pays +10 gold +5 wood', () => {
  freshGame();
  G.gold = 100;
  G.wood = 100;
  G.ecoT = 5;
  runSim(5.02);
  expect([G.gold, G.wood]).toEqual([110, 105]);
});

test('house: build command pays, adds pop and income only when done', () => {
  freshGame();
  const [x, z] = findSpot('house');
  const w0 = G.wood;
  expect(command({ t: 'build', key: 'house', x, z })).toBe('');
  expect(G.wood).toBe(w0 - BDEF.house.wood);
  ecoRecalc();
  expect(G.popCap).toBe(10);
  runSim(7.2);
  ecoRecalc();
  expect([G.popCap, G.incG]).toEqual([16, 14]);
});

test('placement: not outside territory, not on a building, not without money', () => {
  freshGame();
  const [ox, oz] = freeNearFp('house', 50, 0);
  expect(placeCheck(BDEF.house, footprint(BDEF.house, ox, oz))).toBe('不在领地内');
  const [x, z] = findSpot('house');
  placeBuilding('house', x, z, true);
  expect(placeCheck(BDEF.house, footprint(BDEF.house, x, z))).toBe('被占用');
  const [tx, tz] = findSpot('tower');
  G.gold = 0;
  G.wood = 0;
  expect(command({ t: 'build', key: 'tower', x: tx, z: tz })).not.toBe('');
  expect([G.gold, G.wood]).toEqual([0, 0]);
});

test('sawmill: produces wood near trees, two mills share no tree, demolish frees trees', () => {
  freshGame();
  const gx = Math.cos(0.6) * 25 * 0.68;
  const gz = Math.sin(0.6) * 25 * 0.68;
  const s1 = placeBuilding('saw', ...freeNearFp('saw', gx, gz), true);
  const s2 = placeBuilding('saw', ...freeNearFp('saw', gx + 3.2, gz - 3.2), true);
  expect(s1.woodRate).toBeGreaterThan(0);
  expect(s2.trees.filter((c: number) => s1.trees.includes(c))).toEqual([]);
  expect(s2.trees.every((c: number) => gClaim[c] === s2.id)).toBe(true);
  bDestroy(s1, true);
  expect(s1.trees.length).toBe(0);
  expect(gClaim.indexOf(s1.id)).toBe(-1);
});

test('wall line: 4-connected cells from end to end, capped at WALL_LINE_MAX', () => {
  const out = new Int32Array(WALL_LINE_MAX * 2);
  const n = wallLine(10, 10, 13, 12, out);
  const v = (i: number): number => out[i] as number;
  expect(n).toBe(6);
  expect([v(0), v(1), v(2 * n - 2), v(2 * n - 1)]).toEqual([10, 10, 13, 12]);
  for (let k = 2; k < 2 * n; k += 2) expect(Math.abs(v(k) - v(k - 2)) + Math.abs(v(k + 1) - v(k - 1))).toBe(1);
  expect(wallLine(0, 0, 500, 0, out)).toBe(WALL_LINE_MAX);
});

test('footprint: writes into `out`, replacing its cells', () => {
  const out = footprint(BDEF.house, 0, 0);
  const cells = out.cells;
  expect(footprint(BDEF.wall, 3.5, 3.5, out)).toBe(out);
  expect(out.cells).toBe(cells);
  expect(out.cells).toHaveLength(1);
  expect([out.cx, out.cz]).toEqual([3.5, 3.5]);
});
