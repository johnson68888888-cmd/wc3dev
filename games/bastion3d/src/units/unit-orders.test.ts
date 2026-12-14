// WC3 orders: move ignores zombies, attack-move fights, hold never walks, stop stands, patrol turns, attack one target,
// Shift queues orders, a standing soldier guards its post (leash back after a chase, flee to a building when hurt).
import type { PointOrder, UnitOrder } from '@wc3dev/rts/sim';
import { expect, test } from 'vitest';
import { SOLDIER, UDEF } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freeNear, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import type { ZombieId } from '../sim/ids.ts';
import { Z, ZSTATE, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { SOL, type Soldier, TASK, uSpawn } from './units.ts';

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
  expect(command({ t: 'attack', ids: [s.id], zid: 99999 as ZombieId })).toBe('targetGone');
  s.alive = false;
  expect(command({ t: 'attack', ids: [s.id], zid })).toBe('noSoldier');
  expect(SOL.some((u) => u.alive)).toBe(false);
});

test('Shift queue: move, move, then attack one zombie run in order; the last order ends standing', () => {
  const { s, zid } = ranger();
  const a = freeNear(-RANGE * 1.5, 7);
  const b = freeNear(-RANGE * 1.5, 2);
  order(s, 'move', a);
  expect(command({ t: 'order', kind: 'move', ids: [s.id], x: b[0], z: b[1], queued: true })).toBe('');
  expect(command({ t: 'attack', ids: [s.id], zid, queued: true })).toBe('');
  expect(s.qn).toBe(2);
  expect(runSim(30, () => near(s, a))).toBe(true);
  expect([hp(zid), s.qn]).toEqual([WALKER_HP, 2]);
  expect(runSim(30, () => near(s, b))).toBe(true);
  expect([hp(zid), s.qn]).toEqual([WALKER_HP, 1]);
  expect(runSim(30, () => hp(zid) === 0)).toBe(true);
  runSim(1);
  expect([s.order.kind, s.qn]).toEqual(['stop', 0]);
});

test('Shift queue: a plain order or stop clears it; a queued order on a standing soldier starts now', () => {
  const { s } = ranger();
  const a = freeNear(-RANGE * 1.5, 7);
  const b = freeNear(-RANGE * 1.5, 2);
  command({ t: 'order', kind: 'move', ids: [s.id], x: a[0], z: a[1], queued: true });
  expect([s.order.kind, s.qn]).toEqual(['move', 0]);
  command({ t: 'order', kind: 'move', ids: [s.id], x: b[0], z: b[1], queued: true });
  expect(s.qn).toBe(1);
  order(s, 'attack', b);
  expect([s.order.kind, s.qn]).toEqual(['attack', 0]);
  command({ t: 'order', kind: 'move', ids: [s.id], x: a[0], z: a[1], queued: true });
  command({ t: 'halt', kind: 'stop', ids: [s.id] });
  expect([s.order.kind, s.qn]).toEqual(['stop', 0]);
});

test('Shift queue: a save round-trips it, and the state hash covers it', () => {
  const { s, zid } = ranger();
  order(s, 'move', freeNear(-RANGE * 1.5, 7));
  const b = freeNear(-RANGE * 1.5, 2);
  command({ t: 'order', kind: 'attack', ids: [s.id], x: b[0], z: b[1], queued: true });
  command({ t: 'attack', ids: [s.id], zid, queued: true });
  runSim(0.5);
  const h = stateHash();
  const save = saveGame();
  const queue = structuredClone(s.queue.slice(0, s.qn));
  loadGame(save);
  const t = SOL.find((u) => u.id === s.id) as Soldier;
  expect([t.qn, t.queue.slice(0, t.qn)]).toEqual([2, queue]);
  expect(stateHash()).toBe(h);
  (t.queue[1] as UnitOrder).target = -1;
  expect(stateHash()).not.toBe(h);
  loadGame(save);
  (SOL.find((u) => u.id === s.id) as Soldier).qn = 1;
  expect(stateHash()).not.toBe(h);
});

/** The iron guard (melee) alone, standing guard (stop) west of the camp. */
function ironGuard(): Soldier {
  const { hero } = withHero('iron');
  for (const u of SOL) if (u !== hero) u.alive = false;
  [hero.x, hero.z] = freeNear(-8, 7);
  command({ t: 'halt', kind: 'stop', ids: [hero.id] });
  return hero;
}
const fromPost = (s: Soldier): number => Math.hypot(s.x - s.postX, s.z - s.postZ);

test('stop: a melee soldier chases a zombie near its post, kills it, then walks back to its post', () => {
  const s = ironGuard();
  const post: [number, number] = [s.x, s.z];
  const zid = sleeper(post[0] - (UDEF.iron.range + SOLDIER.meleeAcquire) / 2, post[1]);
  expect(runSim(20, () => hp(zid) === 0)).toBe(true);
  expect(near(s, post, SOLDIER.postTol)).toBe(false);
  expect(runSim(10, () => s.task === TASK.post && near(s, post, SOLDIER.postTol))).toBe(true);
  expect(s.order.kind).toBe('stop');
});

test('stop: a chase past the leash radius is dropped; the soldier walks back to its post, ignoring the zombie', () => {
  const s = ironGuard();
  const zid = sleeper(s.x - SOLDIER.meleeAcquire / 2, s.z);
  const lead = (): void => {
    const i = zRowOf(zid, -1);
    if (s.task !== TASK.back) [Z.x[i], Z.z[i]] = [s.x - SOLDIER.meleeAcquire / 2, s.z];
  };
  expect(runSim(20, () => s.task === TASK.back, lead)).toBe(true);
  expect(fromPost(s)).toBeGreaterThan(SOLDIER.leash);
  expect(runSim(20, () => s.task === TASK.post && fromPost(s) <= SOLDIER.postTol)).toBe(true);
  expect(hp(zid)).toBeGreaterThan(0);
});

test('flee: a hurt ranger on stop rests by a building, heals, then walks back; on hold it stays', () => {
  const { s, start } = ranger();
  const def = UDEF.ranger;
  s.hp = (def.hp * (def.flee ?? 0)) / 2;
  expect(runSim(30, () => s.task === TASK.rest)).toBe(true);
  expect(near(s, start, SOLDIER.postTol)).toBe(false);
  expect(runSim(60, () => s.task === TASK.post && near(s, start, SOLDIER.postTol))).toBe(true);
  expect(s.hp).toBeGreaterThanOrEqual(def.hp * SOLDIER.restUntil);
  command({ t: 'halt', kind: 'hold', ids: [s.id] });
  s.hp = (def.hp * (def.flee ?? 0)) / 2;
  runSim(2);
  expect([s.task, near(s, [s.postX, s.postZ], 0.3)]).toEqual([TASK.post, true]);
});

test('guard post: a save round-trips it, and the state hash covers it', () => {
  const { s } = ranger();
  s.hp = 1;
  runSim(0.5);
  expect(s.task).toBe(TASK.flee);
  const h = stateHash();
  const post = [s.postX, s.postZ, s.task];
  loadGame(saveGame());
  const t = SOL.find((u) => u.id === s.id) as Soldier;
  expect([t.postX, t.postZ, t.task]).toEqual(post);
  expect(stateHash()).toBe(h);
  t.postX += 1;
  expect(stateHash()).not.toBe(h);
  t.postX -= 1;
  t.task = TASK.post;
  expect(stateHash()).not.toBe(h);
});
