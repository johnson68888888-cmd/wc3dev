// Boss tramples trees (tree-crush.ts): trees near its feet fall away from it and crush what lies under them.
import { beforeEach, expect, test } from 'vitest';
import { BOSS_DEF as D, FELL, ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { CELL, cellX, cellZ, fellTree, gBlock, type Tree, trees } from '../world/grid.ts';
import { Z, zId, zIndex, zSpawn } from '../zombies/zombies.ts';
import { BOSS, bossSpawned } from './boss-state.ts';
import { crushSave, crushStep, trampleTrees } from './tree-crush.ts';

beforeEach(() => {
  freshGame(true);
  EV.clear();
});

/** The tree's cell centre (trees keep a jittered position; the sim fells by cell). */
const cellOf = (t: Tree): Tree => ({ ...t, x: cellX(t.c), z: cellZ(t.c) });
/**
 * Fells every other tree within 12 m, so only `t` falls when the boss steps up (other falls would crush the dummies).
 */
function clearAround(t: Tree): void {
  for (const o of [...trees]) if (o.c !== t.c && Math.hypot(cellX(o.c) - t.x, cellZ(o.c) - t.z) < 12) fellTree(o.c);
  EV.clear();
}
const fellEvents = (): number[] => {
  const out: number[] = [];
  for (let k = 0; k < EV.n; k++) if (EV.kind[k] === E.treeFelled) out.push(k);
  return out;
};

test('tree crush stores the direction without an angle round trip', () => {
  const t = cellOf(trees[trees.length >> 1]);
  clearAround(t);
  trampleTrees(t.x - 0.75, t.z - 1);
  expect(crushSave()[0]).toMatchObject({ dx: 0.6, dz: 0.8 });
});

test('trampleTrees: trees within trampleR fall away from the boss, trees beyond stay', () => {
  const t = cellOf(trees[trees.length >> 1]);
  const bx = t.x - 1.5;
  const bz = t.z;
  const far = trees.find((o) => Math.hypot(cellX(o.c) - bx, cellZ(o.c) - bz) > D.trampleR + 1);
  expect(far).toBeDefined();
  const before = trees.length;
  trampleTrees(bx, bz);
  expect(gBlock[t.c]).toBe(CELL.free);
  expect(gBlock[(far ?? t).c]).toBe(CELL.tree);
  expect(trees.length).toBeLessThan(before);
  const k = fellEvents().find((e) => EV.id[e] === t.c) as number;
  expect(Math.cos(EV.v[k])).toBeCloseTo(1, 5);
  expect(Math.sin(EV.v[k])).toBeCloseTo(0, 5);
});

test('a landing tree crushes zombies and soldiers on its fall line only, never the boss', () => {
  const t = cellOf(trees[trees.length >> 1]);
  clearAround(t);
  const bx = t.x - 1.5;
  const bz = t.z;
  const boss = zSpawn(ZTYPE.boss, bx, bz, true);
  G.bossId = zId(boss);
  bossSpawned();
  const hp = Z.hp[boss];
  const under = zSpawn(ZTYPE.walker, t.x + FELL.reach * 0.5, t.z, true);
  const aside = zSpawn(ZTYPE.walker, t.x + FELL.reach * 0.5, t.z + D.crushW + 3, true);
  const s = uSpawn('ranger', t.x + FELL.reach * 0.3, t.z);
  const sHp = s.hp;
  zIndex();
  trampleTrees(bx, bz);
  crushStep(FELL.dur / 2);
  expect(Z.hp[under]).toBe(ZT[ZTYPE.walker].hp);
  crushStep(FELL.dur);
  expect(Z.hp[under]).toBeLessThan(ZT[ZTYPE.walker].hp);
  expect(Z.hp[aside]).toBe(ZT[ZTYPE.walker].hp);
  expect(s.hp).toBeLessThan(sHp);
  expect(Z.hp[boss]).toBe(hp);
  crushStep(FELL.dur);
  expect(Z.hp[under]).toBeLessThan(ZT[ZTYPE.walker].hp);
});

test('the walking boss fells trees in its path through the sim', () => {
  const t = cellOf(trees[trees.length >> 1]);
  const boss = zSpawn(ZTYPE.boss, t.x - 1.5, t.z, true);
  G.bossId = zId(boss);
  bossSpawned();
  BOSS.roarT = -1e9;
  BOSS.act = 'walk';
  BOSS.t = 0;
  runSim(0.5);
  expect(gBlock[t.c]).not.toBe(CELL.tree);
});

test('pending falls ride in the save: loading replaces other falls; the saved one lands as in the unsaved run', () => {
  const t = cellOf(trees[trees.length >> 1]);
  clearAround(t);
  const bx = t.x - 1.5;
  const mkWalker = (): number => {
    const w = zSpawn(ZTYPE.walker, t.x + FELL.reach * 0.5, t.z, true);
    zIndex();
    return w;
  };
  trampleTrees(bx, t.z);
  crushStep(FELL.dur / 2);
  const save = saveGame();
  const hashSaved = stateHash();
  // unsaved run: the saved fall lands on a walker under the line
  let w = mkWalker();
  const hpBefore = Z.hp[w];
  crushStep(FELL.dur);
  const hpLanded = Z.hp[w];
  expect(hpLanded).toBeLessThan(hpBefore);
  const hashLanded = stateHash();
  // loaded game after a different fall started elsewhere: only the saved fall remains
  freshGame(true);
  const other = cellOf(trees[0]);
  trampleTrees(other.x - 1.5, other.z);
  loadGame(save);
  expect(stateHash()).toBe(hashSaved);
  w = mkWalker();
  expect(Z.hp[w]).toBe(hpBefore);
  crushStep(FELL.dur);
  expect(Z.hp[w]).toBe(hpLanded);
  expect(stateHash()).toBe(hashLanded);
});
