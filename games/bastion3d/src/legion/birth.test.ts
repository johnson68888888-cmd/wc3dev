// All four temple routes: a held exit, one stage per order, and the hand-over to the unit's own body.
import { Quaternion, Vector3 } from 'three/webgpu';
import { beforeEach, expect, test, vi } from 'vitest';
import { freshHorde } from '../ai/faction-state.ts';
import { doorCell, industryStep, standCell } from '../ai/horde-orders.ts';
import { HORDE_F } from '../ai/horde-state.ts';
import { placeBuilding } from '../buildings/buildings.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { HOST } from '../data/legion.ts';
import { RISE, type RiseId, WAKE } from '../data/rise.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { fDist } from '../world/flow.ts';
import { CELL, cellX, cellZ, gBlock, N } from '../world/grid.ts';
import { Z, ZSTATE, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { handOver, performing, releaseAge, releaseBoss, setStage, stoodAt } from './birth.ts';
import { productionPose } from './production.ts';

vi.mock('../render/in-view.ts', () => ({ inView: () => true }));

function temple(key: (typeof BRANCHES)[number]['temple']) {
  const h = freshHorde(true);
  G.factions[HORDE_F].horde = h;
  const b = placeBuilding(key, -14, 20, true, HORDE_F);
  b.seen = true;
  // open ground before the doorway
  const door = doorCell(b);
  const ahead = Math.round((cellX(door) - b.x) / b.def.w) + N * Math.round((cellZ(door) - b.z) / b.def.w);
  for (let k = 0; k <= 7; k++)
    for (const side of [0, ahead % N === 0 ? 1 : N, ahead % N === 0 ? -1 : -N]) {
      gBlock[door + ahead * k + side] = CELL.free;
      fDist[door + ahead * k + side] = 1;
    }
  const job = { site: b.id, product: key, start: G.time - 10, end: G.time, serial: 1, retry: 0 };
  h.industry.jobs.push(job);
  return { b, r: h.industry, job, door, ahead };
}
const stage = (seconds: number) => {
  const pose = { turns: [new Quaternion()], at: new Vector3() };
  return {
    seconds,
    end: 9,
    step: vi.fn(),
    dispose: vi.fn(),
    where: () => new Vector3(1, 0, 2),
    hand: vi.fn(() => pose),
  };
};
beforeEach(() => freshGame(true, 'off'));

test.each(BRANCHES)('$temple waits for a clear spot and releases its boss facing outwards', ({ temple: key, prop }) => {
  const { b, r, job } = temple(key);
  const c = standCell(b);
  fDist[c] = 1;
  gBlock[doorCell(b)] = CELL.building;
  industryStep(0);
  expect(productionPose(b)).toMatchObject({ attachmentId: prop || undefined, state: 'blocked', progress: 1 });
  gBlock[doorCell(b)] = CELL.free;
  G.time = job.retry + 0.01;
  industryStep(0);
  const row = zRowOf(r.live.find(Boolean) ?? 0, -1);
  expect(row).toBeGreaterThanOrEqual(0);
  expect([Z.x[row], Z.z[row]]).toEqual([cellX(c), cellZ(c)]);
  const out = Math.sin(Z.yaw[row]) * (cellX(c) - b.x) + Math.cos(Z.yaw[row]) * (cellZ(c) - b.z);
  expect(out).toBeGreaterThan(b.def.w / 2);
});

test('a boss stands clear of its stage, but never past an obstacle', () => {
  const { b, door, ahead } = temple('F07');
  expect(standCell(b)).toBe(door + ahead * RISE.F08.apron);
  gBlock[door + ahead * 3] = CELL.cliff;
  expect(standCell(b)).toBe(door + ahead * 2);
});

test('a boss throws aside whoever stands or sleeps on its spot', () => {
  const { b, r } = temple('F05');
  const c = standCell(b);
  const at = [ZSTATE.dormant, ZSTATE.active].map((state) => {
    const i = zSpawn(ZTYPE.walker, cellX(c) + 0.2 * state, cellZ(c), true, 1);
    Z.state[i] = state;
    return i;
  });
  zIndex();
  industryStep(0);
  expect(r.live.some(Boolean)).toBe(true);
  for (const i of at) {
    expect(Z.state[i]).toBe(ZSTATE.active);
    expect(Math.hypot(Z.x[i] - cellX(c), Z.z[i] - cellZ(c))).toBeGreaterThan(1);
  }
});

test('the stage stands for the unit until its entrance is over, then hands over its pose', () => {
  const { b, r } = temple('F01');
  const s = stage(3.6);
  setStage(b, s);
  industryStep(0);
  const id = r.live.find(Boolean) ?? 0;
  const row = zRowOf(id, -1);
  const state = G.cohorts[id];
  releaseBoss(Z.x[row], id, Z.z[row], 1, b.id);
  expect(performing(state, row)).toMatchObject({ x: 1, z: 2 });
  G.time += 3;
  // a second notice of the same order does not start it over
  releaseBoss(Z.x[row], id, Z.z[row], 1, b.id);
  expect(releaseAge(b, 1)).toBeCloseTo(3);
  expect(releaseAge(b, 2)).toBe(-1);
  expect(handOver(state)).toBeUndefined();
  G.time += 0.7;
  expect(performing(state, row)).toBeUndefined();
  expect(s.hand).toHaveBeenCalledOnce();
  expect(handOver(state)?.carry).toBe(1);
  expect(stoodAt(state)).toBe(G.time);
  G.time += 5;
  expect(handOver(state)).toBeUndefined();
});

test('a fight cuts the entrance short', () => {
  const { b, r } = temple('F03');
  const s = stage(3.8);
  setStage(b, s);
  industryStep(0);
  const id = r.live.find(Boolean) ?? 0;
  const row = zRowOf(id, -1);
  releaseBoss(Z.x[row], id, Z.z[row], 1, b.id);
  G.time += 0.5;
  G.cohorts[id].move = 0;
  expect(performing(G.cohorts[id], row)).toBeUndefined();
  expect(handOver(G.cohorts[id])?.carry).toBe(1);
});

test('every boss has a stage whose beats fall inside its clips', () => {
  expect(Object.keys(RISE).sort()).toEqual(
    HOST.filter((u) => u.boss)
      .map((u) => u.id)
      .sort(),
  );
  for (const id of Object.keys(RISE) as RiseId[]) {
    const span = { Wake: WAKE, Hold: RISE[id].hold, Exit: RISE[id].exit };
    for (const [clip, at] of RISE[id].beats) expect(at, `${id} ${clip}`).toBeLessThan(span[clip]);
  }
});
