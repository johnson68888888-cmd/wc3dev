// Repair rules: cost from missing hp, timed repair, half speed under attack, wall runs, repair-all (worst first).
import { expect, test } from 'vitest';
import { BLD, type Building, bDamage, placeBuilding } from './buildings.ts';
import { command } from './commands.ts';
import { BDEF, BLD_RULES } from './data/buildings.ts';
import { G } from './game-state.ts';
import type { BuildingId } from './ids.ts';
import { damagedBuildings, repairCost, repairTargets } from './repair.ts';
import { freeNearFp, freshGame, runSim } from './test-fixtures.ts';

const ids = (list: Building[]): BuildingId[] => list.map((b) => b.id);

test('repair: costs repairCost × build cost × missing hp, finishes within the house build time', () => {
  freshGame();
  const h = placeBuilding('house', ...freeNearFp('house', -7, 5), true);
  bDamage(h, h.mhp * 0.75, 'chaos');
  const wood = Math.ceil(BDEF.house.wood * BLD_RULES.repairCost * 0.75);
  expect(repairCost(h)).toEqual({ gold: 0, wood });
  const w0 = G.wood;
  expect(command({ t: 'repair', ids: ids(repairTargets(h)) })).toBe('');
  expect(G.wood).toBe(w0 - wood);
  expect(h.rep).toBeGreaterThan(0);
  expect(repairCost(h)).toBeNull();
  runSim(Math.max(BLD_RULES.repairMinT, BDEF.house.bt) + 0.5);
  expect([h.hp, h.rep]).toEqual([h.mhp, 0]);
});

test('repair: refused without money', () => {
  freshGame();
  const h = placeBuilding('house', ...freeNearFp('house', -7, 5), true);
  G.gold = 0;
  G.wood = 0;
  bDamage(h, 100, 'chaos');
  expect(command({ t: 'repair', ids: [h.id] })).toMatch(/^repairShort:/);
  // an undamaged building in the list does not change the reason
  expect(command({ t: 'repair', ids: [h.id, BLD[0].id] })).toMatch(/^repairShort:/);
  expect(h.rep).toBe(0);
});

test('repair: one wall segment repairs its connected run; repair-all includes the command centre', () => {
  freshGame();
  const ws: Building[] = [];
  for (let k = 0; k < 4; k++) ws.push(placeBuilding('swall', -12.5, 8.5 + k, true));
  for (const w of ws) bDamage(w, 300, 'chaos');
  expect(repairTargets(ws[0]).length).toBe(4);
  expect(command({ t: 'repair', ids: ids(repairTargets(ws[0])) })).toBe('');
  expect(ws.every((w) => w.rep > 0)).toBe(true);
  bDamage(BLD[0], 500, 'chaos');
  expect(damagedBuildings()).toContain(BLD[0]);
  expect(command({ t: 'repair', ids: ids(damagedBuildings()) })).toBe('');
  expect(BLD[0].rep).toBeGreaterThan(0);
  runSim(12);
  expect(ws.every((w) => w.hp === w.mhp)).toBe(true);
  expect(BLD[0].hp).toBe(BLD[0].mhp);
});

test('repair: half speed while the building is under attack', () => {
  freshGame();
  const calm = placeBuilding('house', ...freeNearFp('house', -7, 5), true);
  const hit = placeBuilding('house', ...freeNearFp('house', 7, -5), true);
  for (const h of [calm, hit]) bDamage(h, h.mhp * 0.75, 'chaos');
  // let the half-speed window of that damage pass first
  runSim(BLD_RULES.repairHitT);
  const hp0 = calm.hp;
  expect(command({ t: 'repair', ids: [calm.id, hit.id] })).toBe('');
  // a scratch every step keeps `hit` under attack without costing it measurable hp
  runSim(2, undefined, () => bDamage(hit, 1e-9, 'chaos'));
  expect((hit.hp - hp0) / (calm.hp - hp0)).toBeCloseTo(0.5, 1);
});

test('repair-all: most damaged first, as far as the money goes', () => {
  freshGame();
  const hs = [-7, 0, 7].map((x) => placeBuilding('house', ...freeNearFp('house', x, 9), true));
  bDamage(hs[0], hs[0].mhp * 0.3, 'chaos');
  bDamage(hs[1], hs[1].mhp * 0.8, 'chaos');
  bDamage(hs[2], hs[2].mhp * 0.5, 'chaos');
  const cost = (h: Building): number => repairCost(h)?.wood ?? 0;
  G.gold = 0;
  G.wood = cost(hs[1]) + cost(hs[2]);
  expect(command({ t: 'repair', ids: ids(damagedBuildings()) })).toBe('');
  expect(hs.map((h) => h.rep > 0)).toEqual([false, true, true]);
  expect(G.wood).toBe(0);
});
