// Radiant heat (heat-hurt.ts): soldiers beside burning trees take damage on fire ticks; flare patches don't count.
import { beforeEach, expect, test } from 'vitest';
import { dmgMul } from './data/damage.ts';
import { FIRE } from './data/fire.ts';
import { HEAT_HURT } from './data/heat-hurt.ts';
import { G } from './game-state.ts';
import { CELL, cellX, cellZ, gBlock, gFire, N, NN } from './grid.ts';
import { heatHurtStep } from './heat-hurt.ts';
import { freshGame } from './test-fixtures.ts';
import { armorTake, uSpawn } from './units.ts';

/** A tree cell with only trees / free cells within 4 cells (so 3 cells away is plain ground or forest, not fire). */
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

/** Puts the clock just over a fire tick and runs one heat step. */
function tick(): void {
  const dt = 0.05;
  G.time = Math.ceil(G.time / FIRE.tick + 1) * FIRE.tick + dt / 2;
  heatHurtStep(dt);
}

let tree = 0;
beforeEach(() => {
  freshGame(true);
  tree = treeCell();
});

function soldierAt(x: number, z: number) {
  const s = uSpawn('ranger', x, z);
  s.hp = s.def.hp;
  return s;
}

test('a soldier beside a burning tree loses dps × tick hp, one 3 cells away loses none', () => {
  gFire[tree] = 10;
  const near = soldierAt(cellX(tree) + 1, cellZ(tree));
  const far = soldierAt(cellX(tree) + 3, cellZ(tree));
  const hp = near.hp;
  tick();
  expect(near.hp).toBeCloseTo(
    hp - HEAT_HURT.dps * FIRE.tick * dmgMul(HEAT_HURT.atk, near.def.armorType) * armorTake(near.def),
    5,
  );
  expect(near.hp).toBeLessThan(hp);
  expect(far.hp).toBe(far.def.hp);
});

test('a tree that is not burning does no harm', () => {
  const s = soldierAt(cellX(tree) + 1, cellZ(tree));
  tick();
  expect(s.hp).toBe(s.def.hp);
});

test('a burning tree inside a hero flare patch does not count', () => {
  gFire[tree] = 10;
  G.hero.zones.push({ x: cellX(tree), z: cellZ(tree), r: 2, dmg: 0, left: 5, next: 1e6 });
  const s = soldierAt(cellX(tree) + 1, cellZ(tree));
  tick();
  expect(s.hp).toBe(s.def.hp);
});

test('no damage without a fire tick', () => {
  gFire[tree] = 10;
  const s = soldierAt(cellX(tree) + 1, cellZ(tree));
  G.time = FIRE.tick * 8.5;
  heatHurtStep(0.05);
  expect(s.hp).toBe(s.def.hp);
});
