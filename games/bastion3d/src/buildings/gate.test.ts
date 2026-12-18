// Rectangular placement, conversion, faction movement and persistence.
import { expect, test } from 'vitest';
import { findSpot, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { CAMP_F, FLOW_F, HUMAN, isAlly, SUPPORT_F } from '../sim/faction.ts';
import { wallet } from '../sim/game-state.ts';
import { uOrder } from '../units/unit-orders.ts';
import { uSpawn } from '../units/units.ts';
import { flowEnter, groundRegion } from '../world/flow.ts';
import { bodyBlocked, cellIdx, gBld, N } from '../world/grid.ts';
import { BLD, bDestroy, placeBuilding } from './buildings.ts';
import { gateAxis } from './gate.ts';
import { upgradeCheck } from './upgrade.ts';

test.each([false, true])('gate cells, collision, save and rebuild, vertical %s', (vertical) => {
  freshGame(true);
  placeBuilding('barracks', ...findSpot('barracks'), true);
  const [x, z] = findSpot('gate', 10);
  const build = () => command({ t: 'build', key: 'gate', x, z, vertical });
  expect(build()).toBe('');
  const gate = BLD[BLD.length - 1];
  expect(gate.buildTime).toBe(18);
  const c = cellIdx(gate.x, gate.z);
  const step = vertical ? N : 1;
  expect(gate.cells).toEqual([c - step, c, c + step]);
  loadGame(saveGame());
  const restored = BLD[gate.id];
  expect(restored.def.w).toBe(vertical ? 1 : 3);
  expect(restored.cells).toEqual(gate.cells);
  for (const i of restored.cells) expect(gBld[i]).toBe(gate.id);
  for (const f of [HUMAN, SUPPORT_F, FLOW_F, CAMP_F])
    expect(bodyBlocked(gate.x, gate.z, isAlly(HUMAN, f))).toBe(f === FLOW_F || f === CAMP_F);
  bDestroy(restored, true);
  expect(bodyBlocked(gate.x, gate.z, isAlly(HUMAN, CAMP_F))).toBe(false);
  expect(build()).toBe('');
});

test('stone conversion requires intact neighbours and charges once', () => {
  freshGame(true);
  placeBuilding('barracks', -7, -7, true);
  const mid = placeBuilding('swall', 0, 9, true);
  const a = placeBuilding('swall', 0, 8, true);
  expect(upgradeCheck(mid)).toBeTruthy();
  placeBuilding('swall', 0, 10, true);
  a.hp--;
  expect(upgradeCheck(mid)).toBeTruthy();
  a.hp++;
  const w = wallet(HUMAN);
  const { gold, wood } = w;
  expect(command({ t: 'upgrade', id: mid.id })).toBe('');
  expect([w.gold, w.wood]).toEqual([gold - 70, wood - 40]);
  expect(BLD.filter((b) => b.alive && b.def.key === 'swall')).toHaveLength(0);
  const g = BLD[BLD.length - 1];
  expect([g.def.key, g.def.w, g.buildTime]).toEqual(['gate', 1, 10]);
  expect(runSim(11, () => g.done)).toBe(true);
  expect(g.hp).toBe(1500);
  expect(flowEnter(g.cells[0])).toBeCloseTo(6 + 1500 / 45);
});

test('a closed ring admits friendly soldiers through the aligned gate only', () => {
  freshGame(true);
  openGround(20, 20, 10);
  for (let j = -3; j <= 3; j++) {
    for (const k of [-3, 3]) {
      placeBuilding('swall', 20 + k, 20 + j, true);
      if (Math.abs(j) < 3 && (k < 0 || Math.abs(j) > 1)) placeBuilding('swall', 20 + j, 20 + k, true);
    }
  }
  expect(gateAxis(20.5, 23.5, null)).toBe(false);
  placeBuilding('gate', 20, 23, true);
  const inside = cellIdx(20.5, 20.5);
  const outside = cellIdx(20.5, 26.5);
  for (const f of [HUMAN, SUPPORT_F]) expect(groundRegion(inside, f)).toBe(groundRegion(outside, f));
  for (const f of [CAMP_F, FLOW_F]) expect(groundRegion(inside, f)).not.toBe(groundRegion(outside, f));
  const s = uSpawn('ranger', 20.5, 20.5);
  uOrder([s], 'move', 20.5, 26.5);
  expect(runSim(4, () => s.z > 25)).toBe(true);
});
