// Catapult: long-range splash stones, no shots at zombies inside its minimum range, built by command.
import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { CATAPULT_DRAW, catapultMount, COAST_GUN as gun, SHOTS } from '../data/shots.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freeNear, freshGame, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, sight, wallet } from '../sim/game-state.ts';
import { P } from '../units/projectiles.ts';
import { groundY } from '../world/heights.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { BLD, placeBuilding } from './buildings.ts';
import { setLevel } from './upgrade.ts';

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
test('catapult aims before releasing one stone from the raised arm', () => {
  freshGame(true);
  const b = placeBuilding('catapult', 0, AT, true);
  const i = walkerAt(6, 10);
  expect(runSim(0.5, () => b.castAt !== undefined)).toBe(true);
  expect(P.n).toBe(0);
  const release = b.castAt ?? 0;
  expect(release - G.time).toBeGreaterThan(CATAPULT_DRAW - 0.1);
  expect(b.aimYaw).toBeCloseTo(Math.atan2(Z.x[i] - b.x, Z.z[i] - b.z));
  expect(runSim(1, () => P.n === 1)).toBe(true);
  expect(b.shotT).toBeCloseTo(release, 1);
  expect(b.castAt).toBeUndefined();
  const m = catapultMount(false);
  expect(P.sx[0]).toBeCloseTo(b.x + Math.sin(b.aimYaw) * m.z);
  expect(P.sz[0]).toBeCloseTo(b.z + Math.cos(b.aimYaw) * m.z);
});

test('coastal battery traverses before firing from the elevated muzzle, then damages its target', () => {
  freshGame(true);
  const b = placeBuilding('dock', 0, AT, true);
  setLevel(b, 2);
  const i = walkerAt(6, 8);
  expect(runSim(0.5, () => P.n > 0)).toBe(false);
  setLevel(b, 3);
  expect(runSim(1, () => b.castAt !== undefined)).toBe(true);
  const release = b.castAt ?? 0;
  expect(P.n).toBe(0);
  expect(runSim(1, () => P.n === 1)).toBe(true);
  expect(b.shotT).toBeCloseTo(release, 1);
  expect(P.arc[0]).toBeCloseTo(SHOTS.shoreArc);
  const yaw = Math.atan2(Z.x[i] - b.x - gun.x, Z.z[i] - b.z - gun.z);
  expect(b.aimYaw).toBeCloseTo(yaw);
  expect(P.sx[0]).toBeCloseTo(b.x + gun.x + gun.out * Math.sin(yaw));
  expect(P.sz[0]).toBeCloseTo(b.z + gun.z + gun.out * Math.cos(yaw));
  expect(P.sy[0]).toBeCloseTo(groundY(P.sx[0], P.sz[0]) + gun.deck + gun.bore);
  expect(Z.hp[i]).toBe(full);
  expect(runSim(2, () => Z.hp[i] < full)).toBe(true);
});
