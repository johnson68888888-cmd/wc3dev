// Oil barrels (oil.ts): a burning barrel explodes after OIL.fuse s, hurting and burning zombies, hurting soldiers and
// lighting barrels in range; an unlit barrel just stands.
import { beforeEach, expect, test } from 'vitest';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { OIL } from '../data/oil.ts';
import { dummy, freeNearFp, freshGame, openGround, withHero } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { uSpawn } from '../units/units.ts';
import { cellIdx, gFire } from '../world/grid.ts';
import { zStatusLeft } from '../zombies/status.ts';
import { Z } from '../zombies/zombies.ts';
import { bBurning, igniteBuilding } from './building-fire.ts';
import { oilStep } from './oil.ts';

const DT = 0.05;
const X = 30;

beforeEach(() => {
  freshGame(true);
  EV.clear();
  openGround(X, 0, 3 * OIL.r + 4);
});

const barrel = (dx: number): Building => placeBuilding('oil', ...freeNearFp('oil', X + dx, 0), true);

/** Runs oilStep for `sec` s. */
function run(sec: number): void {
  for (let t = 0; t < sec; t += DT) oilStep(DT);
}

test('a lit barrel explodes after its fuse: zombies hurt and burning, soldiers spared, the barrel gone', () => {
  const b = barrel(0);
  const zi = dummy(b.x + 1, b.z);
  const s = uSpawn('ranger', b.x - 1, b.z);
  const [zh, sh] = [Z.hp[zi], s.hp];
  igniteBuilding(b);
  run(OIL.fuse - 3 * DT);
  expect(b.alive).toBe(true);
  expect(Z.hp[zi]).toBe(zh);
  run(5 * DT);
  expect(b.alive).toBe(false);
  expect(Z.hp[zi]).toBeLessThan(zh);
  expect(zStatusLeft(zi, 'burn')).toBeGreaterThan(0);
  expect(s.hp).toBe(sh);
  expect(gFire[cellIdx(b.x + 1, b.z + 1)]).toBeGreaterThan(0);
  let splash = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.splash) splash++;
  expect(splash).toBe(1);
});

test('an unlit barrel does not explode', () => {
  const b = barrel(0);
  const zi = dummy(b.x + 1, b.z);
  const zh = Z.hp[zi];
  run(3 * OIL.fuse);
  expect(b.alive).toBe(true);
  expect(Z.hp[zi]).toBe(zh);
});

test('a barrel in range catches fire and blows up a fuse later; one beyond the radius stays unlit', () => {
  const a = barrel(0);
  const near = barrel(OIL.r - 1);
  const far = barrel(-(OIL.r + 3));
  igniteBuilding(a);
  run(OIL.fuse + 2 * DT);
  expect(a.alive).toBe(false);
  expect(bBurning(near)).toBe(true);
  expect(bBurning(far)).toBe(false);
  run(OIL.fuse + 2 * DT);
  expect(near.alive).toBe(false);
  expect(far.alive).toBe(true);
});

test('a barrel put out before its fuse ends stays alive and can relight with a fresh fuse', () => {
  const b = barrel(0);
  igniteBuilding(b);
  run(OIL.fuse / 2);
  for (const c of b.cells) gFire[c] = 0;
  run(OIL.fuse);
  expect(b.alive).toBe(true);
  expect(b.cd).toBe(0);
  let splash = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.splash) splash++;
  expect(splash).toBe(0);
  igniteBuilding(b);
  run(OIL.fuse - 3 * DT);
  expect(b.alive).toBe(true);
});

test('a barrel blast kill is not credited to the hero, and the zombie still burns', () => {
  const { hero } = withHero();
  EV.clear();
  openGround(X, 0, 3 * OIL.r + 4);
  const b = barrel(0);
  const near = dummy(b.x + 1, b.z);
  const weak = dummy(b.x - (OIL.r - 0.5), b.z);
  Z.hp[weak] = Z.mhp[weak] = 1;
  const kills = hero.kills;
  igniteBuilding(b);
  run(OIL.fuse + 2 * DT);
  expect(b.alive).toBe(false);
  expect(Z.hp[weak]).toBeLessThanOrEqual(0);
  expect(zStatusLeft(near, 'burn')).toBeGreaterThan(0);
  expect(hero.kills).toBe(kills);
});
