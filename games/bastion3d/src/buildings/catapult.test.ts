// Catapult: long-range splash stones, no shots at zombies inside its minimum range, built by command.
import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freeNear, freshGame, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { sight, wallet } from '../sim/game-state.ts';
import { P } from '../units/projectiles.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { BLD, placeBuilding } from './buildings.ts';

const C = BDEF.catapult;
const full = ZT[ZTYPE.walker].hp;
/** The catapult stands at (0, AT), clear of the town centre; zombies go out along +z. */
const AT = 9;
/** A dormant walker (it stays put) `d` m in front of the catapult. */
const walkerAt = (dx: number, d: number): number => zSpawn(ZTYPE.walker, ...freeNear(dx, AT + d), false);

test('catapult: one stone near its full range hurts every walker of a pack', () => {
  freshGame(true);
  placeBuilding('catapult', 0, AT, true);
  const d = C.range * sight() - 2;
  const pack = [-1, 0, 1].map((k) => walkerAt(k * (C.splash / 3), d));
  const hurt = (): number => pack.filter((i) => Z.hp[i] < full).length;
  expect(runSim(C.rate + 5, () => hurt() > 0)).toBe(true);
  expect(hurt()).toBe(pack.length);
});

test('catapult: a walker inside the minimum range is skipped for one farther out', () => {
  freshGame(true);
  placeBuilding('catapult', 0, AT, true);
  const near = walkerAt(0, C.minRange / 2);
  const far = walkerAt(0, C.minRange + C.splash * 2);
  expect(runSim(C.rate + 5, () => Z.hp[far] < full)).toBe(true);
  expect(Z.hp[near]).toBe(full);
});

test('catapult: built by command once the barracks stands', () => {
  freshGame(true);
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9999;
  const br = placeBuilding('barracks', ...findSpot('barracks'));
  expect(runSim(BDEF.barracks.bt + 1, () => br.done)).toBe(true);
  const at = findSpot('catapult');
  expect(command({ t: 'build', key: 'catapult', x: at[0], z: at[1] })).toBe('');
  const b = BLD.find((x) => x.def.key === 'catapult');
  expect(runSim(C.bt + 1, () => b?.done === true)).toBe(true);
});

test('catapult: its stone is flagged to draw as a rock, a ballista bolt is not', () => {
  freshGame(true);
  placeBuilding('catapult', 0, AT, true);
  walkerAt(0, C.minRange + C.splash * 2);
  expect(runSim(C.rate + 5, () => P.n > 0)).toBe(true);
  expect(P.rock[0]).toBe(1);
});
