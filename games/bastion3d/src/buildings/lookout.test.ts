// Lookout: cheap weaponless tower built by command; it reveals the fog out to its sight radius, never shoots on its
// own, and holds a garrison that shoots from it.
import { expect, test } from 'vitest';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { VISION } from '../data/game.ts';
import { GARRISON, UDEF } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freeNear, freeNearFp, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, sight, wallet } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { type Soldier, uSpawn } from '../units/units.ts';
import { HALF } from '../world/grid.ts';
import { inSight, visionUpdate } from '../world/vision.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { BLD, type Building, placeBuilding } from './buildings.ts';

const L = BDEF.lookout;
const C = VISION.cell;
const full = ZT[ZTYPE.walker].hp;

/** A finished lookout alone on open ground east of the camp. */
function lonely(): Building {
  freshGame(true);
  const x = Math.min(50, HALF - L.sight - 4 * C);
  openGround(x, 0, L.sight + 3 * C);
  return placeBuilding('lookout', ...freeNearFp('lookout', x, 0), true);
}
/** A dormant walker `d` m east of b. */
const walkerAt = (b: Building, d: number): number => zSpawn(ZTYPE.walker, ...freeNear(b.x + d, b.z), false);

test('lookout: built by command for wood alone, no weapon, sees farther than every armed building', () => {
  expect([L.gold, (L as BuildingDef).range, L.garrison]).toEqual([0, undefined, 2]);
  for (const k of ['tower', 'ballista', 'catapult'] as const) expect(L.sight).toBeGreaterThan(BDEF[k].sight);
  freshGame(true);
  wallet(HUMAN).gold = 0;
  wallet(HUMAN).wood = L.wood;
  const at = findSpot('lookout');
  expect(command({ t: 'build', key: 'lookout', x: at[0], z: at[1] })).toBe('');
  expect(wallet(HUMAN).wood).toBe(0);
  const b = BLD.find((x) => x.def.key === 'lookout');
  expect(runSim(L.bt + 1, () => b?.done === true)).toBe(true);
});

test('lookout: a finished one reveals the fog out to its sight radius', () => {
  const b = lonely();
  G.night = false;
  visionUpdate();
  expect(sight()).toBe(1);
  const edge = Math.floor(L.sight / C) - 1;
  expect(inSight(b.x + edge * C, b.z)).toBe(true);
  expect(inSight(b.x, b.z - edge * C)).toBe(true);
  expect(inSight(b.x + L.sight + 2 * C, b.z)).toBe(false);
});

test('lookout: never shoots a zombie next to it on its own', () => {
  const b = lonely();
  const w = walkerAt(b, L.w + 2);
  runSim(5);
  expect(Z.hp[w]).toBe(full);
});

test('lookout: holds its garrison, whose soldiers shoot from it', () => {
  const b = lonely();
  const list: Soldier[] = [0, 1, 2].map((i) => uSpawn('ranger', ...freeNear(b.x - 4 + i, b.z + 4)));
  const ids = list.map((s) => s.id);
  expect(command({ t: 'garrison', ids: ids.slice(0, 2), id: b.id })).toBe('');
  expect(runSim(20, () => b.garN === 2)).toBe(true);
  expect(command({ t: 'garrison', ids: ids.slice(2), id: b.id })).toBe(why('garrisonFull'));
  const w = walkerAt(b, UDEF.ranger.range + GARRISON.shotRange - 2);
  expect(runSim(5, () => Z.hp[w] < full)).toBe(true);
  expect(command({ t: 'unload', id: b.id })).toBe('');
  expect(b.garN).toBe(0);
});
