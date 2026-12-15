// Repair rules: cost from missing hp, timed repair, half speed under attack, wall runs, repair-all (worst first).
import { expect, test } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type Cost } from '../data/buildings.ts';
import { freeNearFp, freshGame, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { wallet } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { BLD, type Building, bDamage, placeBuilding } from './buildings.ts';
import { damagedBuildings, investedCost, needsRepair, repairCost, repairQuote, repairTargets } from './repair.ts';

const ids = (list: Building[]): BuildingId[] => list.map((b) => b.id);

test('repair: costs repairCost × build cost × missing hp, finishes within the house build time', () => {
  freshGame();
  const h = placeBuilding('house', ...freeNearFp('house', -7, 5), true);
  bDamage(h, h.mhp * 0.75, 'chaos');
  const wood = Math.ceil(BDEF.house.wood * BLD_RULES.repairCost * 0.75);
  expect(repairCost(h)).toEqual({ gold: 0, wood });
  const w0 = wallet(HUMAN).wood;
  expect(command({ t: 'repair', ids: ids(repairTargets(h)) })).toBe('');
  expect(wallet(HUMAN).wood).toBe(w0 - wood);
  expect(h.rep).toBeGreaterThan(0);
  expect(repairCost(h)).toBeNull();
  runSim(Math.max(BLD_RULES.repairMinT, BDEF.house.bt) + 0.5);
  expect([h.hp, h.rep]).toEqual([h.mhp, 0]);
});

test('repair: refused without money', () => {
  freshGame();
  const h = placeBuilding('house', ...freeNearFp('house', -7, 5), true);
  wallet(HUMAN).gold = 0;
  wallet(HUMAN).wood = 0;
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
  wallet(HUMAN).gold = 0;
  wallet(HUMAN).wood = cost(hs[1]) + cost(hs[2]);
  expect(command({ t: 'repair', ids: ids(damagedBuildings()) })).toBe('');
  expect(hs.map((h) => h.rep > 0)).toEqual([false, true, true]);
  expect(wallet(HUMAN).wood).toBe(0);
});

/** The pre-W-186 implementation: allocates a Cost per building. */
function oldCost(b: Building): Cost | null {
  if (!b.alive || !b.done || b.rep > 0) return null;
  const miss = 1 - b.hp / b.mhp;
  if (miss < BLD_RULES.repairMin) return null;
  const c = investedCost(b);
  const gold = Math.ceil(c.gold * BLD_RULES.repairCost * miss);
  const wood = Math.ceil(c.wood * BLD_RULES.repairCost * miss);
  return { gold, wood: gold + wood ? wood : 1 };
}

function oldQuote(list: readonly Building[]): { gold: number; wood: number; n: number } {
  let gold = 0;
  let wood = 0;
  for (const b of list) {
    const c = oldCost(b);
    gold += c?.gold ?? 0;
    wood += c?.wood ?? 0;
  }
  return { gold, wood, n: list.length };
}

function wallField(count: number): Building[] {
  const ws: Building[] = [];
  for (let z = 0; ws.length < count && z < 60; z++) {
    for (let x = 0; ws.length < count && x < 60; x++) {
      const w = placeBuilding(x % 2 ? 'swall' : 'wall', -30 + x + 0.5, -30 + z * 2 + 0.5, true);
      if (w) ws.push(w);
    }
  }
  return ws;
}

test('repair: needsRepair / quote match the allocating implementation on 600 walls', () => {
  freshGame();
  const ws = wallField(600);
  expect(ws.length).toBe(600);
  ws.forEach((w, i) => {
    if (i % 3 === 0) bDamage(w, w.mhp * (0.05 + (i % 17) / 20), 'chaos');
    if (i % 50 === 0) w.rep = 5;
  });
  const old = BLD.filter((b) => oldCost(b));
  expect(old.length).toBeGreaterThan(100);
  expect(damagedBuildings()).toEqual(old);
  expect(repairQuote(damagedBuildings())).toEqual(oldQuote(old));
  expect(repairQuote(BLD)).toEqual(oldQuote(BLD));
  for (const b of BLD) {
    expect(needsRepair(b)).toBe(oldCost(b) !== null);
    expect(repairCost(b)).toEqual(oldCost(b));
  }
});

test('repair: undamaged buildings never reach the cost tables', () => {
  freshGame();
  const ws = wallField(600);
  let defReads = 0;
  const read = (w: Building): Building['def'] => {
    defReads++;
    return w.def;
  };
  const probes = ws.map((w) => Object.create(w, { def: { get: () => read(w) } }) as Building);
  expect(probes.filter(needsRepair)).toEqual([]);
  expect(repairQuote(probes)).toEqual({ gold: 0, wood: 0, n: 600 });
  expect(defReads).toBe(0);
});
