// What the HUD tells of the player's machines: the grid's account, and why one of them stands still.
import { beforeEach, expect, test } from 'vitest';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { OVERLOAD, WARD } from '../data/sky-grid.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { mechRows, mechStatus, powerLines } from './mech-rows.ts';

beforeEach(() => {
  newGame(1, 1, { ...MAP_PRESETS.find((p) => p.id === 'endless_plains')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z);
  command({ t: 'deputy', on: false });
});
const put = (key: BuildingKey, dx: number, dz: number): Building =>
  placeBuilding(key, ...freeNearFp(key, CAMP.x + dx, CAMP.z + dz), true);
const states = (b: Building): string[] => mechStatus(b).map((s) => s.k);

test('a machine says why it stands still, and the grid says who was cut off', () => {
  put('steam-plant', 9, 0);
  const [guns, over] = [[-9, -5, 5].map((dz) => put('storm-gun', -9, dz)), put('overloader', 0, 11)];
  runSim(0.2);
  expect(guns.map(states)).toEqual([[], [], ['unpowered']]);
  expect(states(over)).toEqual(['unpowered']);
  expect(powerLines()).toContain('六管风暴机炮 ×3  -24（缺电 1）');
  expect(powerLines()).toContain('发电 20 · 耗电 39');
  command({ t: 'mechPower', ids: guns.map((b) => b.id), on: false });
  runSim(6);
  expect(guns.map(states)).toEqual([['switchedOff'], ['switchedOff'], ['switchedOff']]);
  expect(states(over)).toEqual([]);
  expect(command({ t: 'overload', id: over.id })).toBe('');
  const [rush] = mechStatus(over);
  expect([rush.k, rush.left]).toEqual(['overdrive', OVERLOAD.lasts]);
});
test('a shield shows what it still bears', () => {
  put('steam-plant', 9, 0);
  const spire = put('aegis-spire', -9, 0);
  runSim(0.2);
  expect(mechRows(spire).map((r) => r.value)).toEqual(['20', String(WARD.bears)]);
});
