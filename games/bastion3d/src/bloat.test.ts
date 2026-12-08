// Bloaters: the death burst hurts soldiers within BLOAT.r only, a soldier it kills rises as a walker, a burning one
// lights the trees in reach, and the spawn roll is a pure function of type, wave and id.
import { expect, test } from 'vitest';
import { BURST } from './bloat-state.ts';
import { BLOAT } from './data/bloat.ts';
import { SOLDIER } from './data/units.ts';
import { SHADE, ZRANK, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { CELL, cellX, cellZ, gBlock, gFire, trees } from './grid.ts';
import { SIM_HZ } from './sim.ts';
import { zStatusLeft } from './status.ts';
import { freeNear, freshGame, openGround, runSim } from './test-fixtures.ts';
import { type Soldier, uSpawn } from './units.ts';
import { bloatRoll, shadeRoll } from './waves.ts';
import { Z, ZSTATE, zDamage, zSpawn } from './zombies.ts';

const STEP = 1 / SIM_HZ;

let seen: number[][] = [];
/** The bloatBurst events of the last dieAt as [x, z, v, id] (runSim clears the queue after each step). */
const bursts = (): number[][] => seen;
function collect(): void {
  for (let k = 0; k < EV.n; k++) if (EV.kind[k] === E.bloatBurst) seen.push([EV.x[k], EV.z[k], EV.v[k], EV.id[k]]);
}

/** Kills a fresh walker of `rank` at (x, z), burning or not, and runs one step so its burst goes off. */
function dieAt(x: number, z: number, rank: number, burning = false): number {
  const i = zSpawn(ZTYPE.walker, x, z, true);
  Z.rank[i] = rank;
  Z.burn[i] = burning ? 1 : 0;
  zDamage(i, 1e9, 'chaos');
  expect(Z.state[i]).toBe(ZSTATE.dying);
  seen = [];
  runSim(STEP, undefined, collect);
  expect(BURST.n).toBe(0);
  return i;
}

/** Open ground away from the camp, and two rangers on +x from it: one just inside BLOAT.r, one just outside. */
function pair(): [Soldier, Soldier, number, number] {
  freshGame(true);
  const [cx, cz] = freeNear(30, 30);
  openGround(cx, cz, 6);
  return [uSpawn('ranger', cx + BLOAT.r - 0.2, cz), uSpawn('ranger', cx + BLOAT.r + 0.3, cz), cx, cz];
}

test('a dying bloater hurts the soldiers within BLOAT.r only; a plain walker hurts none', () => {
  let [inner, outer, cx, cz] = pair();
  const hp0 = inner.def.hp;
  dieAt(cx, cz, ZRANK.bloat);
  expect(inner.hp).toBeLessThan(hp0);
  expect(outer.hp).toBe(outer.def.hp);
  [inner, outer, cx, cz] = pair();
  dieAt(cx, cz, ZRANK.none);
  expect([inner.hp, outer.hp]).toEqual([inner.def.hp, outer.def.hp]);
});

test('a bloater death emits one bloatBurst (radius, burning flag); a plain walker emits none', () => {
  const [, , cx, cz] = pair();
  dieAt(cx, cz, ZRANK.none);
  expect(bursts()).toEqual([]);
  dieAt(cx, cz, ZRANK.bloat);
  expect(bursts()).toEqual([[cx, cz, BLOAT.r, 0]]);
  dieAt(cx, cz, ZRANK.bloat, true);
  expect(bursts()).toEqual([[cx, cz, BLOAT.r, 1]]);
});

test('a soldier the burst kills rises as a walker through the infection path', () => {
  const [inner, , cx, cz] = pair();
  inner.hp = 1;
  dieAt(cx, cz, ZRANK.bloat);
  expect([inner.alive, inner.dying]).toEqual([false, true]);
  const walkers = (): number => {
    let n = 0;
    for (let i = 0; i < Z.n; i++) n += +(Z.type[i] === ZTYPE.walker && Z.state[i] !== ZSTATE.dying);
    return n;
  };
  expect(walkers()).toBe(0);
  expect(runSim(SOLDIER.riseT + 1, () => G.infected >= 1)).toBe(true);
  expect(walkers()).toBe(1);
});

test('a burning bloater lights the standing trees within BLOAT.r; an unlit one lights none', () => {
  freshGame(true);
  G.map = { ...G.map, weather: 'clear' };
  const t = trees[0];
  const x = cellX(t.c);
  const z = cellZ(t.c);
  const inReach = trees.filter((tr) => Math.hypot(cellX(tr.c) - x, cellZ(tr.c) - z) <= BLOAT.r);
  dieAt(x, z, ZRANK.bloat);
  expect(inReach.every((tr) => gFire[tr.c] === 0)).toBe(true);
  dieAt(x, z, ZRANK.bloat, true);
  expect(inReach.every((tr) => gBlock[tr.c] !== CELL.tree || gFire[tr.c] > 0)).toBe(true);
  const far = trees.filter((tr) => Math.hypot(cellX(tr.c) - x, cellZ(tr.c) - z) > BLOAT.r + 3);
  expect(far.every((tr) => gFire[tr.c] === 0)).toBe(true);
});

/** The tree with the most trees within BLOAT.r of it (itself included; every 16th tree is tried): its position and those trees. */
function densest(): [number, number, typeof trees] {
  let best: typeof trees = [];
  let at = trees[0];
  for (let k = 0; k < trees.length; k += 16) {
    const t = trees[k];
    const x = cellX(t.c);
    const z = cellZ(t.c);
    const near = trees.filter((tr) => Math.hypot(cellX(tr.c) - x, cellZ(tr.c) - z) <= BLOAT.r);
    if (near.length > best.length) [best, at] = [near, t];
  }
  return [cellX(at.c), cellZ(at.c), best];
}

test('in rain a burning bloater lights fewer of the trees in reach than in clear weather', () => {
  const lit = (weather: 'clear' | 'rain'): [number, number] => {
    freshGame(true);
    G.map = { ...G.map, weather };
    const [x, z, near] = densest();
    dieAt(x, z, ZRANK.bloat, true);
    return [near.filter((tr) => gFire[tr.c] > 0).length, near.length];
  };
  const [clear, n] = lit('clear');
  const [rain] = lit('rain');
  expect(n).toBeGreaterThan(10);
  expect(clear).toBe(n);
  expect(rain).toBeLessThan(clear);
});

test('a burning bloater sets the zombies within BLOAT.r alight, not the ones beyond it or after an unlit burst', () => {
  const [, , cx, cz] = pair();
  const inner = zSpawn(ZTYPE.walker, cx + BLOAT.r - 0.2, cz, true);
  const outer = zSpawn(ZTYPE.walker, cx + BLOAT.r + 0.5, cz, true);
  dieAt(cx, cz, ZRANK.bloat);
  expect([zStatusLeft(inner, 'burn'), zStatusLeft(outer, 'burn')]).toEqual([0, 0]);
  dieAt(cx, cz, ZRANK.bloat, true);
  expect(zStatusLeft(inner, 'burn')).toBeGreaterThan(0);
  expect(zStatusLeft(outer, 'burn')).toBe(0);
});

test('the bloat roll is a pure function of type, wave and id, at the data share, walkers from BLOAT.from', () => {
  let n = 0;
  let both = 0;
  const total = 20000;
  for (let id = 1; id <= total; id++) {
    const b = bloatRoll(ZTYPE.walker, BLOAT.from, id);
    expect(bloatRoll(ZTYPE.walker, BLOAT.from, id)).toBe(b);
    expect(bloatRoll(ZTYPE.walker, BLOAT.from - 1, id)).toBe(false);
    expect(bloatRoll(ZTYPE.runner, BLOAT.from, id)).toBe(false);
    n += +b;
    both += +(b && shadeRoll(ZTYPE.walker, Math.max(BLOAT.from, SHADE.from), id));
  }
  expect(Math.abs(n / total - BLOAT.share)).toBeLessThan(0.02);
  // its own hash: bloaters are not a slice of the shades
  expect(both / n).toBeLessThan(SHADE.share * 2);
});
