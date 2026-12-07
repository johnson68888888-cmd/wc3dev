// WC3 orders: move ignores zombies, attack-move fights, hold never walks, stop stands, patrol turns, attack one target.
import type { PointOrder } from '@wc3dev/rts/sim';
import { expect, test } from 'vitest';
import { command } from './commands.ts';
import { UDEF } from './data/units.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import type { ZombieId } from './ids.ts';
import { freeNear, freshGame, runSim } from './test-fixtures.ts';
import { SOL, type Soldier, uSpawn } from './units.ts';
import { Z, ZSTATE, zRowOf, zSpawn } from './zombies.ts';

const WALKER_HP = ZT[ZTYPE.walker].hp;
const RANGE = UDEF.ranger.range;
const near = (s: Soldier, [x, z]: [number, number], r = 1.2): boolean => Math.hypot(s.x - x, s.z - z) < r;
/** A sleeping walker (it stands still) at (x, z); returns its id. */
const sleeper = (x: number, z: number): ZombieId => Z.id[zSpawn(ZTYPE.walker, ...freeNear(x, z), false)] as ZombieId;
const hp = (id: ZombieId): number => {
  const i = zRowOf(id, -1);
  return i < 0 || Z.state[i] === ZSTATE.dying ? 0 : Z.hp[i];
};

/** One ranger at the camp's edge with a sleeping walker well inside its range. */
function ranger(): { s: Soldier; zid: ZombieId; start: [number, number] } {
  freshGame(true);
  const start = freeNear(0, 7);
  const s = uSpawn('ranger', ...start);
  return { s, zid: sleeper(start[0] + RANGE / 2, start[1]), start };
}
const order = (s: Soldier, kind: PointOrder, [x, z]: [number, number]): string =>
  command({ t: 'order', kind, ids: [s.id], x, z });

test('move: walks past a zombie in range without firing, then stands (stop)', () => {
  const { s, zid } = ranger();
  const goal = freeNear(-RANGE * 1.5, 7);
  expect(order(s, 'move', goal)).toBe('');
  expect(runSim(20, () => near(s, goal))).toBe(true);
  expect([hp(zid), s.kills]).toEqual([WALKER_HP, 0]);
  runSim(1);
  expect(s.order.kind).toBe('stop');
});

test('attack-move: stops to shoot the zombie in range on the way, and the kill counts for the ranger', () => {
  const { s, zid } = ranger();
  order(s, 'attack', freeNear(-RANGE * 1.5, 7));
  expect(runSim(20, () => hp(zid) === 0)).toBe(true);
  expect(s.kills).toBe(1);
});

test('hold position: fires at what is in range but never walks', () => {
  const { s, zid, start } = ranger();
  command({ t: 'halt', kind: 'hold', ids: [s.id] });
  expect(runSim(20, () => hp(zid) === 0)).toBe(true);
  expect(near(s, start, 0.3)).toBe(true);
  expect(s.order.kind).toBe('hold');
});

test('stop: a walking soldier stands where it is', () => {
  const { s } = ranger();
  order(s, 'move', freeNear(-RANGE * 1.5, 7));
  runSim(1);
  command({ t: 'halt', kind: 'stop', ids: [s.id] });
  const at: [number, number] = [s.x, s.z];
  runSim(2);
  expect(near(s, at, 0.3)).toBe(true);
  expect(s.path).toBe(null);
});

test('patrol: walks to the point and back to where it started, again and again', () => {
  freshGame(true);
  const start = freeNear(0, 7);
  const s = uSpawn('ranger', ...start);
  const end = freeNear(-8, 7);
  order(s, 'patrol', end);
  for (let leg = 0; leg < 2; leg++) {
    expect(runSim(15, () => near(s, end))).toBe(true);
    expect(runSim(15, () => near(s, start))).toBe(true);
  }
  expect(s.order.kind).toBe('patrol');
});

test('attack one zombie: walks into range and kills only it; then stops', () => {
  const { s, zid: nearId, start } = ranger();
  const far = sleeper(start[0] - RANGE * 1.6, start[1]);
  expect(command({ t: 'attack', ids: [s.id], zid: far })).toBe('');
  expect(runSim(30, () => hp(far) === 0)).toBe(true);
  expect(hp(nearId)).toBe(WALKER_HP);
  runSim(1);
  expect(s.order.kind).toBe('stop');
});

test('attack: refused without soldiers or when the zombie is gone', () => {
  const { s, zid } = ranger();
  expect(command({ t: 'attack', ids: [s.id], zid: 99999 as ZombieId })).toBe('目标已消失');
  s.alive = false;
  expect(command({ t: 'attack', ids: [s.id], zid })).toBe('没有士兵');
  expect(SOL.some((u) => u.alive)).toBe(false);
});
