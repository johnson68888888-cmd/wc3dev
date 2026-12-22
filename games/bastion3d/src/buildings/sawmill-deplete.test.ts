// Sawmill depletion: output comes out of the claimed trees, empty trees are felled and replaced, the stock is saved.
import { expect, test } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { ecoRecalc, gameUpdate, newGame, sawDeplete } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { CELL, fellTree, gBlock, gClaim, gCut, trees } from '../world/grid.ts';
import { placeBuilding } from './buildings.ts';

function sawAtForest() {
  freshGame();
  G.rules = { ...G.rules, woodPerTree: BLD_RULES.woodPerTree };
  const gx = Math.cos(0.6) * 25 * 0.68;
  const gz = Math.sin(0.6) * 25 * 0.68;
  return placeBuilding('saw', ...freeNearFp('saw', gx, gz), true);
}

test('a full depot stops felling trees until there is room for another delivery', () => {
  const saw = sawAtForest();
  const first = saw.trees[0];
  expect(saw.woodRate).toBeGreaterThan(0);
  G.ecoT = 0;
  gameUpdate(0.05);
  expect(gCut[first]).toBe(0);
  wallet(HUMAN).wood = 1499;
  G.ecoT = 0;
  gameUpdate(0.05);
  expect(gCut[first]).toBe(1);
  expect(wallet(HUMAN).wood).toBe(1500);
});

test('a tick takes the wood produced out of the first claimed tree', () => {
  const s = sawAtForest();
  const first = s.trees[0];
  expect(s.woodRate).toBeGreaterThan(0);
  sawDeplete();
  expect(gCut[first]).toBe(s.woodRate);
  expect(gBlock[first]).toBe(CELL.tree);
});

test('an empty tree is felled and released, the mill claims the next free tree in reach', () => {
  const s = sawAtForest();
  const n = s.trees.length;
  const first = s.trees[0];
  const events: number[] = [];
  EV.clear();
  gCut[first] = BLD_RULES.woodPerTree - 1;
  sawDeplete();
  expect(gBlock[first]).toBe(CELL.free);
  expect(gClaim[first]).toBe(-1);
  expect(trees.some((t) => t.c === first)).toBe(false);
  expect(s.trees.includes(first)).toBe(false);
  expect(s.trees.length).toBeGreaterThanOrEqual(Math.min(n, BLD_RULES.sawTrees));
  expect(s.trees.every((c) => gClaim[c] === s.id && gBlock[c] === CELL.tree)).toBe(true);
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.treeFelled) events.push(EV.id[i]);
  expect(events).toEqual([first]);
});

test('a sawmill whose trees are used up stops producing', () => {
  const s = sawAtForest();
  for (let i = 0; i < 5000 && s.woodRate > 0; i++) sawDeplete();
  expect(s.woodRate).toBe(0);
  expect(s.trees.length).toBeLessThan(BLD_RULES.treesPerWood);
  ecoRecalc();
  expect(G.income[HUMAN].wood).toBe(BDEF.cc.iw);
});

test('save and load keep the remaining stock and the felled trees', () => {
  const s = sawAtForest();
  const first = s.trees[0];
  gCut[first] = BLD_RULES.woodPerTree - 1;
  sawDeplete();
  const mid = s.trees[0];
  sawDeplete();
  const cut = gCut[mid];
  const save = saveGame();
  newGame(1);
  loadGame(save);
  expect(gCut[mid]).toBe(cut);
  expect(gBlock[first]).toBe(CELL.free);
  expect(trees.some((t) => t.c === first)).toBe(false);
});

test('a new game on the same map brings the felled trees back', () => {
  const s = sawAtForest();
  const first = s.trees[0];
  gCut[first] = BLD_RULES.woodPerTree - 1;
  sawDeplete();
  expect(gBlock[first]).toBe(CELL.free);
  newGame(1);
  expect(gBlock[first]).toBe(CELL.tree);
  expect(gCut[first]).toBe(0);
});

test('a new game on the same map clears the stock of a partly cut tree', () => {
  const s = sawAtForest();
  sawDeplete();
  expect(gCut[s.trees[0]]).toBeGreaterThan(0);
  newGame(1);
  expect(gCut.every((v) => v === 0)).toBe(true);
});

test('a new game after loading a save with a felled tree matches a fresh new game', () => {
  newGame(1);
  const fresh = { trees: trees.length, block: gBlock.slice() };
  const first = trees[0].c;
  fellTree(first);
  const save = saveGame();
  newGame(1);
  loadGame(save);
  expect(gBlock[first]).toBe(CELL.free);
  newGame(1);
  expect(trees.length).toBe(fresh.trees);
  expect(gBlock).toEqual(fresh.block);
});

test('a sawmill raises one sawDry event when its wood runs out', () => {
  const s = sawAtForest();
  EV.clear();
  let dry = 0;
  for (let i = 0; i < 5000; i++) {
    sawDeplete();
    for (let k = 0; k < EV.n; k++) if (EV.kind[k] === E.sawDry && EV.id[k] === s.id) dry++;
    EV.clear();
  }
  expect(s.woodRate).toBe(0);
  expect(dry).toBe(1);
});
