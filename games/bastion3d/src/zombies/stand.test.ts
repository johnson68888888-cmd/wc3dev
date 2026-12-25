// Attackers keep the length of their blow between the bodies, however hard the crowd behind them pushes.
import { beforeEach, expect, test } from 'vitest';
import { BODY, SOLDIER_BODY, STAND, sizeOfHost } from '../data/girth.ts';
import { HOST } from '../data/legion.ts';
import type { UnitKey } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { emptyField, LAB_MAP, SPOT } from '../dev/drill-fixture.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { leapEnd } from '../legion/skills.ts';
import sockets from '../legion/sockets.json';
import { enlist } from '../legion/wave.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { uHalt } from '../units/unit-orders.ts';
import { type Soldier, uClear, uSpawn } from '../units/units.ts';
import { standOff } from './stand.ts';
import { Z, type ZType, zIndex, zSpawn } from './zombies.ts';

beforeEach(() => {
  freshGame(false, 'off', LAB_MAP);
  emptyField();
});
function post(key: UnitKey): Soldier {
  uClear();
  const s = uSpawn(key, SPOT.x, SPOT.z);
  s.hp = 1e7;
  uHalt([s], 'hold');
  return s;
}
function mob(type: ZType, n: number): void {
  for (let k = 0; k < n; k++) {
    const i = zSpawn(type, SPOT.x + 3 + (k % 4), SPOT.z - 2 + Math.floor(k / 4) * 1.2, true);
    Z.hp[i] = Z.mhp[i] = 1e7;
  }
  zIndex();
}
const gap = (i: number, s: Soldier) => Math.hypot(Z.x[i] - s.x, Z.z[i] - s.z);

test.each([
  ['guardsman', ZTYPE.walker, 14, 0.75],
  ['iron', ZTYPE.walker, 14, 0.75],
  ['iron', ZTYPE.fat, 6, 1.25],
] as const)('%s is mobbed without anyone standing in his body', (key, type, n, least) => {
  const s = post(key);
  mob(type, n);
  runSim(6);
  let near = 9;
  let blows = 0;
  runSim(4, undefined, () => {
    for (let i = 0; i < Z.n; i++) {
      near = Math.min(near, gap(i, s));
      blows += +(Z.mode[i] === ANIM.attack);
    }
  });
  expect(near).toBeGreaterThan(least);
  expect(blows).toBeGreaterThan(100);
});

test('a friendly giant is struck at the hide, not at the heart', () => {
  const s = post('caldera');
  mob(ZTYPE.walker, 1);
  s.ai = false;
  expect(runSim(8, () => Z.mode[0] === ANIM.attack)).toBe(true);
  expect(gap(0, s)).toBeGreaterThan(SOLDIER_BODY.caldera);
});

test('every legion fighter has a body, and stops before it enters its victim', () => {
  HOST.forEach((h, k) => {
    expect(BODY[sizeOfHost(k + 1)], h.id).toBeGreaterThan(0.3);
    const s = post('guardsman');
    const i = zSpawn(ZTYPE.fat, SPOT.x + 5, SPOT.z, true);
    enlist(i, k + 1);
    expect(standOff(i, s), h.id).toBeGreaterThanOrEqual(BODY[sizeOfHost(k + 1)] + SOLDIER_BODY.guardsman - 1e-9);
  });
});

test('the horde bites and strikes at the skin of its victim, not through it', () => {
  const tracks = sockets as unknown as Record<string, Record<number, Record<string, number[]>>>;
  HOST.forEach((h, k) => {
    if (h.boss || h.range >= STAND.ranged) return;
    const s = post('guardsman');
    const i = zSpawn(ZTYPE.fat, SPOT.x + 5, SPOT.z, true);
    enlist(i, k + 1);
    // how far ahead of its middle the jaws or the fist ever get in the plain blow
    const tip = Math.max(...tracks[h.id][2].Focus.filter((_, j) => j % 3 === 0));
    const bites = ['S04', 'U04', 'E04'].includes(h.id);
    expect(standOff(i, s) - tip, h.id).toBeGreaterThan(bites ? 0.2 : 0);
  });
});

test('a leap comes down no nearer than the plain blow is struck from', () => {
  const s = post('guardsman');
  const leapers = HOST.filter((h) => h.moves.some((m) => m.rush));
  expect(leapers.length).toBeGreaterThan(2);
  for (const h of leapers) {
    const i = zSpawn(ZTYPE.fat, SPOT.x + 5, SPOT.z, true);
    enlist(i, HOST.indexOf(h) + 1);
    expect(leapEnd(h, s), h.id).toBeGreaterThanOrEqual(standOff(i, s) - 1e-9);
  }
});
