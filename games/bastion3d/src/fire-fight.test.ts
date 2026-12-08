// Firefighting (fire-fight.ts): idle soldiers beside a burning tree shorten its fire; far, moving soldiers and the hero
// don't.
import { beforeEach, expect, test } from 'vitest';
import { ANIM } from './anim-mode.ts';
import { FIRE } from './data/fire.ts';
import { FIGHT } from './data/fire-fight.ts';
import { E, EV } from './events.ts';
import { fireFightStep } from './fire-fight.ts';
import { G } from './game-state.ts';
import { CELL, cellX, cellZ, gBlock, gFire, N, NN } from './grid.ts';
import { freshGame } from './test-fixtures.ts';
import { uSpawn } from './units.ts';

/** A tree cell with free / tree cells only within 4 cells of it. */
function treeCell(): number {
  const mid = (N / 2) | 0;
  let best = -1;
  let bestD = Number.POSITIVE_INFINITY;
  for (let c = 4 * N + 4; c < NN - 4 * N - 4; c++) {
    if (gBlock[c] !== CELL.tree) continue;
    const d = Math.hypot((c % N) - mid, Math.floor(c / N) - mid);
    if (d < bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

/** Puts the clock just over a fire tick and runs one firefighting step. */
function tick(): void {
  const dt = 0.05;
  G.time = Math.ceil(G.time / FIRE.tick + 1) * FIRE.tick + dt / 2;
  fireFightStep(dt);
}

const BURN = FIGHT.cut * 5;
let tree = 0;
beforeEach(() => {
  freshGame(true);
  EV.clear();
  tree = treeCell();
  gFire[tree] = BURN;
});

function soldierAt(x: number, z: number, unit: 'ranger' | 'hero' = 'ranger') {
  const s = uSpawn(unit, x, z);
  s.mode = ANIM.idle;
  return s;
}

test('an idle soldier beside a burning tree takes FIGHT.cut ticks off it, one 3 cells away does not', () => {
  soldierAt(cellX(tree) + FIGHT.reach, cellZ(tree));
  tick();
  expect(gFire[tree]).toBe(BURN - FIGHT.cut);
  freshGame(true);
  tree = treeCell();
  gFire[tree] = BURN;
  soldierAt(cellX(tree) + FIGHT.reach + 2, cellZ(tree));
  tick();
  expect(gFire[tree]).toBe(BURN);
});

test('a moving soldier and the hero do not fight fire', () => {
  soldierAt(cellX(tree) + 1, cellZ(tree)).mode = ANIM.move;
  soldierAt(cellX(tree), cellZ(tree) + 1, 'hero');
  tick();
  expect(gFire[tree]).toBe(BURN);
});

test('a tree beaten out stands unburnt and tells the view; a soldier works on at most perSoldier cells', () => {
  gFire[tree] = FIGHT.cut;
  const first = soldierAt(cellX(tree), cellZ(tree) + 1);
  tick();
  expect(gFire[tree]).toBe(0);
  expect(gBlock[tree]).toBe(CELL.tree);
  let doused = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.treeDoused && EV.id[i] === tree) doused++;
  expect(doused).toBe(1);

  const ring = [tree - 1, tree + 1, tree - N, tree + N];
  first.alive = false;
  for (const c of ring) {
    gBlock[c] = CELL.free;
    gFire[c] = BURN;
  }
  soldierAt(cellX(tree), cellZ(tree));
  tick();
  expect(ring.filter((c) => gFire[c] < BURN).length).toBe(FIGHT.perSoldier);
});
