// The live warning, queue, nest squads and the march around the base, including early calls and defense.
import { expect, test } from 'vitest';
import { BLD, bDamage, bDestroy } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { WAVE_DEF } from '../data/game.ts';
import { NESTS, TROOPS as T } from '../data/horde-buildings.ts';
import { HORDE_PLAN } from '../data/horde-plan.ts';
import { MAX_WAVES } from '../data/rules.ts';
import { freeNear, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { SQUADS } from '../zombies/squads.ts';
import { computeSideCells } from '../zombies/wave-sides.ts';
import { spawnFromQueue } from '../zombies/waves.ts';
import { Z } from '../zombies/zombies.ts';
import { sideOf } from './horde-sense.ts';
import { HORDE_F, horde } from './horde-state.ts';
import { surge } from './horde-troops.ts';

function muster() {
  newGame(HORDE.fullFrom, 7);
  Z.n = 0;
  wallet(HORDE_F).essence = 1e4;
  G.nextWave = WAVE_DEF.warnBefore;
  runSim(0.1);
  const h = horde();
  const s = h?.sq[SQUADS];
  if (!s || s.nest === undefined || !h) throw Error('missing squad');
  const i = Z.sq.indexOf(SQUADS + 1);
  expect(i).toBeGreaterThanOrEqual(0);
  expect(s.hold).toBe(true);
  expect(s.side).toBe(h.picks[0]);
  expect(G.spawnQ.every((q) => q.side === s.side)).toBe(true);
  expect(Math.hypot(Z.x[i] - cellX(s.rally), Z.z[i] - cellZ(s.rally))).toBeLessThan(T.rallyR);
  return { h, s, i, nest: BLD[s.nest] };
}

test('the largest supported game fits its squad ids in the zombie column', () => {
  expect(SQUADS + MAX_WAVES * NESTS.max * Math.ceil(T.max / T.group)).toBeLessThan(256);
});

test('one group leaves together at size and approaches the selected flank', () => {
  const { s, i } = muster();
  const id = Z.id[i];
  expect(runSim(T.wait, () => !s.hold)).toBe(true);
  expect(G.time - s.t).toBeLessThan(T.wait);
  expect(Array.from(Z.sq.subarray(0, Z.n)).filter((q) => q === SQUADS + 1)).toHaveLength(T.group);
  G.nextWave = 1e6;
  G.spawnQ.length = 0;
  expect(runSim(180, () => Z.sq[Z.id.indexOf(id)] === 0)).toBe(true);
  const j = Z.id.indexOf(id);
  expect(j).toBeLessThan(Z.n);
  expect(sideOf(Z.x[j], Z.z[j])).toBe(s.side);
}, 20000);

test('a group still on its way long after it left drops its march and goes by plain chase', () => {
  const { s, i } = muster();
  const id = Z.id[i];
  expect(runSim(T.wait, () => !s.hold)).toBe(true);
  G.nextWave = 1e6;
  G.spawnQ.length = 0;
  G.time = s.t + T.march + 1;
  runSim(0.2);
  expect(Z.sq[Z.id.indexOf(id)]).toBe(0);
});

test.each([false, true])(
  'once the horde is all in, a group drops its march at once unless its nest is under attack (%s)',
  (hit) => {
    const { s, i, h, nest } = muster();
    const id = Z.id[i];
    expect(runSim(T.wait, () => !s.hold)).toBe(true);
    G.nextWave = 1e6;
    G.spawnQ.length = 0;
    h.stage = HORDE_PLAN.findIndex((p) => 'allIn' in p);
    if (hit) nest.hitT = G.time;
    runSim(0.2);
    expect(Z.sq[Z.id.indexOf(id)] === 0).toBe(!hit);
  },
);

test('a short group waits from the first birth, then leaves on timeout', () => {
  const { s } = muster();
  G.spawnQ.length = 0;
  runSim(T.wait - 1);
  expect(s.hold).toBe(true);
  runSim(1);
  expect(s.hold).toBe(false);
});

test('an early wave releases even partial groups, preserving the plan and avoiding a second purchase', () => {
  const { s, h } = muster();
  const n = h.sq.length;
  wallet(HORDE_F).essence = 0; // no glut left over for a raid
  expect(command({ t: 'callWave' })).toBe('');
  runSim(0.1);
  expect(s.hold).toBe(false);
  expect(h.last).toBe(s.side);
  expect(h.sq).toHaveLength(n);
});

test('a nest under attack diverts gathered troops and losing it releases survivors', () => {
  const { s, i, nest } = muster();
  const enemy = uSpawn('ranger', ...freeNear(Z.x[i] + 1, Z.z[i]));
  bDamage(nest, 1, 'normal');
  runSim(0.1);
  expect(s.hold).toBe(true);
  expect(Z.tgt[i]).toBe(SOL.indexOf(enemy));
  bDestroy(nest);
  runSim(0.1);
  expect(s.hold).toBe(false);
});

test('a growing building can close a queued wave entry without trapping that side', () => {
  newGame(HORDE.fullFrom, 7);
  Z.n = 0;
  computeSideCells();
  const free = G.sideCells[0][0];
  const blocked = cellIdx(BLD[0].x, BLD[0].z);
  G.sideCells[0] = [blocked, free];
  for (let i = 0; i < 20; i++) G.spawnQ.push({ side: 0, type: 0, t: 0, elite: 0, wave: 1 });
  spawnFromQueue();
  expect(Z.n).toBe(20);
  for (let i = 0; i < Z.n; i++) expect(cellIdx(Z.x[i], Z.z[i])).toBe(free);
});

test('essence piled past the surge buys a raid by night that leaves its doors at once, and none by day', () => {
  newGame(HORDE.fullFrom, 7);
  Z.n = 0;
  G.nextWave = G.time + 500;
  const keep = T.keep + T.surge;
  wallet(HORDE_F).essence = keep + 200;
  G.night = false;
  surge();
  expect(G.spawnQ).toHaveLength(0);
  G.night = true;
  surge();
  expect(G.spawnQ.length).toBeGreaterThan(0);
  expect(wallet(HORDE_F).essence).toBeLessThan(keep);
  runSim(T.spread + 1);
  const h = horde();
  const raid = Z.sq.slice(0, Z.n).filter((q) => q > SQUADS);
  expect(raid.length).toBeGreaterThan(0);
  for (const q of raid) expect(h?.sq[q - 1].hold).toBe(false);
});
