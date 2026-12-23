// Every skill of the sunken court in a running match: what it strikes, how often, and what it leaves alone.
import { beforeEach, expect, test } from 'vitest';
import { COURT_KEY } from '../data/court-wild.ts';
import { beat, COURT, type CourtId, TIDE } from '../data/tide.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { emptyShore, SHORE_MAP, SHORE as SPOT } from '../dev/tide/shore-fixture.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { CRACKED } from '../units/guest.ts';
import { uAttack, uOrder } from '../units/unit-orders.ts';
import { SOL, type Soldier, uDamage, uSpawn } from '../units/units.ts';
import { Z, ZSTATE, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { clearTides, join, type Member, type Move, TIDES } from './court.ts';
import { spawnRival } from './rival.ts';
import { begin } from './step.ts';

beforeEach(() => {
  newGame(1, 1, SHORE_MAP);
  emptyShore();
  clearTides();
  CRACKED.clear();
});
function enlist(id: CourtId, x: number = SPOT.x, z: number = SPOT.z): Member {
  const s = uSpawn(COURT_KEY[id], x, z, HUMAN);
  s.yaw = 0;
  return join(s, id);
}
/** A dummy `far` metres ahead and `side` to the right (its left is +x); it stands and cannot die. */
function dummy(far: number, side = 0, hp = 1e5): number {
  const i = zSpawn(ZTYPE.walker, SPOT.x - side, SPOT.z + far);
  Z.hp[i] = Z.mhp[i] = hp;
  Z.stun[i] = 60;
  zIndex();
  return Z.id[i];
}
const left = (id: number): number => Z.hp[zRowOf(id, -1)] ?? 0;
const lost = (id: number): number => 1e5 - left(id);
const spot = (id: number): [number, number] => {
  const i = zRowOf(id, -1);
  return [Z.x[i] - SPOT.x, Z.z[i] - SPOT.z];
};
const run = (sec: number): void => void runSim(sec);
function use(m: Member, move: Move, id: number): void {
  TIDES.only = 'none';
  const i = zRowOf(id, -1);
  begin(m, move, id, Z.x[i], Z.z[i]);
}
const wounds = (): number => TIDES.splashes.filter((s) => s.kind === 'hit').length;

test('fighters walk up from out of reach and strike by themselves', () => {
  for (const id of ['T1', 'PB', 'HB', 'C2', 'JA'] as const) {
    emptyShore();
    clearTides();
    const m = enlist(id);
    const d = dummy(COURT[id].blow.range + 3);
    TIDES.only = 'blow';
    uAttack([m.s], d);
    run(9);
    expect(lost(d), id).toBeGreaterThan(0);
    expect(m.s.z - SPOT.z, id).toBeGreaterThan(0.5);
  }
});

test('a pearl counts when it arrives, not when it is let go', () => {
  const m = enlist('PB');
  const d = dummy(10);
  use(m, 'blow', d);
  run(beat('PB', 'Attack') + 0.1);
  expect(TIDES.casts.some((c) => c.kind === 'pearl')).toBe(true);
  expect(lost(d)).toBe(0);
  run(1.2);
  expect(lost(d)).toBeGreaterThan(0);
});

test('three marks, then one backflow that marks nobody', () => {
  const m = enlist('QE');
  const d = dummy(9);
  for (let k = 0; k < 4; k++) {
    use(m, 'blow', d);
    run(2.4);
  }
  expect(TIDES.casts.filter((c) => c.kind === 'backflow').length + 0).toBeLessThanOrEqual(1);
  expect(TIDES.splashes.filter((s) => s.kind === 'mark').map((s) => s.n)).toEqual([1, 2, 3]);
  expect(TIDES.splashes.filter((s) => s.kind === 'boom')).toHaveLength(1);
  expect(TIDES.marks.size).toBe(0);
});

test('the eddy drags the near in and leaves those beyond its edge', () => {
  const m = enlist('QE');
  const mid = dummy(9);
  const near = dummy(9, 4.5);
  const far = dummy(9, TIDE.eddy.r + 1.5);
  use(m, 'eddy', mid);
  run(3.4);
  expect(Math.abs(spot(near)[0])).toBeLessThan(2.5);
  expect(lost(near)).toBeGreaterThan(TIDE.eddy.dmg);
  expect(lost(far)).toBe(0);
});

test('the walls close on the middle and spare both open ends', () => {
  const m = enlist('QE');
  const mid = dummy(10);
  const side = dummy(10, 4);
  const past = dummy(10 + TIDE.walls.length / 2 + 1.5);
  use(m, 'walls', mid);
  run(2.6);
  expect(lost(mid)).toBeGreaterThan(0);
  expect(lost(side)).toBeGreaterThan(0);
  expect(Math.abs(spot(side)[0])).toBeLessThan(3);
  expect(lost(past)).toBe(0);
});

test('the veil drinks wounds until it breaks, then washes over whoever is near', () => {
  const m = enlist('QE');
  const d = dummy(3);
  use(m, 'veil', d);
  run(1);
  const { hp } = m.s;
  uDamage(m.s, 200, 'normal', 1, true);
  expect(m.s.hp).toBe(hp);
  uDamage(m.s, TIDE.veil.hp, 'normal', 1, true);
  expect(m.veil).toBe(0);
  expect(m.s.hp).toBeCloseTo(hp - 200, 0);
  run(0.6);
  expect(lost(d)).toBeGreaterThan(0);
});

test('the leviathan strikes each foe in its lane once with its jaws, once with its tail', () => {
  const m = enlist('QE');
  const lane = dummy(20, 1);
  const tail = dummy(12.2, -1);
  const out = dummy(20, TIDE.depths.half + 1.5);
  use(m, 'depths', lane);
  const struck = (id: number) => {
    const [x, z] = spot(id);
    return { x, z, hp: lost(id) };
  };
  run(beat('QE', 'Ultimate', 1) + 1);
  const gulped = struck(lane).hp;
  expect(gulped).toBeGreaterThan(0);
  expect(struck(out).hp).toBe(0);
  run(3);
  expect(struck(lane).hp).toBeLessThanOrEqual(gulped * (1 + TIDE.depths.slap / TIDE.depths.gulp) + 2);
  expect(wounds()).toBeLessThanOrEqual(4);
  expect(lost(tail)).toBeGreaterThan(0);
  expect(lost(out)).toBe(0);
});

test('the slam throws a fan and nobody behind him', () => {
  const m = enlist('T1');
  const core = dummy(2.6);
  const fan = dummy(8, 1.5);
  const back = dummy(-2);
  use(m, 'slam', core);
  run(2.9);
  expect(lost(core)).toBeGreaterThan(lost(fan));
  expect(lost(fan)).toBeGreaterThan(0);
  expect(spot(fan)[1]).toBeGreaterThan(8.5);
  expect(lost(back)).toBe(0);
});

test('a dazed guard drops the slam and its water never comes', () => {
  const m = enlist('T1');
  const d = dummy(2.6);
  use(m, 'slam', d);
  run(1);
  m.s.daze = 1;
  run(2);
  expect(lost(d)).toBe(0);
  expect(m.move).toBe('');
});

test('the guard is rooted once he has stood, and not while he walks', async () => {
  const { shoveSoldier } = await import('../units/ailments.ts');
  const m = enlist('T1');
  run(1);
  shoveSoldier(m.s, 1, 0, 3);
  expect(m.s.shove).toBe(0);
  m.still = 0;
  shoveSoldier(m.s, 1, 0, 3);
  expect(m.s.shove).toBeGreaterThan(0);
});

function friend(far: number, side: number, share: number): Soldier {
  const s = uSpawn('guardsman', SPOT.x - side, SPOT.z + far, HUMAN);
  s.hp = s.def.hp * share;
  return s;
}
test('healing water visits the worst first and wastes no leap on the whole or the dead', () => {
  const m = enlist('PB');
  const light = friend(5, 0, 0.8);
  const worst = friend(5, 3, 0.3);
  const whole = friend(5, 1.5, 1);
  const dead = friend(5, -2, 0.1);
  uDamage(dead, 1e6, 'normal', 1, true);
  begin(m, 'mend', 0, worst.x, worst.z);
  run(2.5);
  const heals = TIDES.splashes.filter((s) => s.kind === 'heal');
  expect(heals).toHaveLength(2);
  expect(Math.abs(heals[0].x - worst.x)).toBeLessThan(1.2);
  expect(worst.hp).toBeGreaterThan(worst.def.hp * 0.3 + 50);
  expect(light.hp).toBeGreaterThan(light.def.hp * 0.8);
  expect(whole.hp).toBe(whole.def.hp);
  expect(dead.alive).toBe(false);
});

test('the thrown spear leaves his hand and the pierce runs through the row', () => {
  const m = enlist('HB');
  const row = [6, 9, 12].map((z) => dummy(z));
  use(m, 'pierce', row[0]);
  run(beat('HB', 'Pierce') + 0.05);
  expect(m.thrown).toBe(1);
  run(1);
  expect(m.thrown).toBe(0);
  const [a, b, c] = row.map(lost);
  expect(a).toBeGreaterThan(b);
  expect(b).toBeGreaterThan(c);
  expect(c).toBeGreaterThan(0);
});

test('the pincers close the gap and crack armour for a while', () => {
  const m = enlist('C2');
  const d = dummy(5);
  use(m, 'shear', d);
  run(1.4);
  expect(m.s.z - SPOT.z).toBeGreaterThan(1.5);
  expect(CRACKED.has(d)).toBe(true);
  expect(lost(d)).toBeGreaterThan(0);
});

test('an arc leaps to neighbours, each once', () => {
  const m = enlist('JA');
  const ids = [dummy(7), dummy(8.5, 1), dummy(9, -2)];
  use(m, 'blow', ids[0]);
  run(2);
  for (const id of ids) expect(lost(id)).toBeGreaterThan(0);
  expect(wounds()).toBe(3);
});

test('mines set each other off once each and then it is over', () => {
  const m = enlist('JA');
  const d = dummy(8);
  use(m, 'mines', d);
  run(2.2);
  const mines = TIDES.casts.filter((c) => c.kind === 'mine');
  expect(mines).toHaveLength(TIDE.mines.count);
  run(3);
  expect(TIDES.splashes.filter((s) => s.kind === 'boom')).toHaveLength(TIDE.mines.count);
  run(3);
  expect(TIDES.casts).toHaveLength(0);
});

test('a target that dies early does not break the move, and a reset leaves nothing', () => {
  const m = enlist('HB');
  const d = dummy(8);
  use(m, 'pierce', d);
  run(0.5);
  Z.state[zRowOf(d, -1)] = ZSTATE.dying;
  run(3);
  expect(m.move).toBe('');
  clearTides();
  expect([TIDES.casts.length, TIDES.members.length, TIDES.marks.size]).toEqual([0, 0, 0]);
});

test('the hostile empress fights the army and falls to it', () => {
  const m = spawnRival(SPOT.x, SPOT.z);
  for (let k = 0; k < 6; k++) friend(9 + (k % 2), k * 1.4 - 3.5, 1);
  const hp = SOL.reduce((n, s) => n + (s === m.s ? 0 : s.hp), 0);
  uOrder(
    SOL.filter((s) => s !== m.s),
    'attack',
    SPOT.x,
    SPOT.z,
  );
  runSim(12);
  expect(SOL.reduce((n, s) => n + (s === m.s ? 0 : s.hp), 0)).toBeLessThan(hp);
  expect(m.s.hp).toBeLessThan(m.s.def.hp);
  m.s.hp = 1;
  runSim(8, () => !m.s.alive);
  expect(m.s.alive).toBe(false);
});
