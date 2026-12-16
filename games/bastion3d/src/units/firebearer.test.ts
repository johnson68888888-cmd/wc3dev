// Firebearer (纵火兵): trained at the barracks; its lobbed pot (FIRE_POT.shot) burns the zombies in FIRE_POT.r and
// lights the ground under the burst. A ranger's arrow does neither.
import { beforeEach, expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { FIRE_POT } from '../data/firebearer.ts';
import { SOLDIER, UDEF } from '../data/units.ts';
import { dummy, findSpot, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { cellIdx, gFire } from '../world/grid.ts';
import { zStatusLeft } from '../zombies/status.ts';
import { Z } from '../zombies/zombies.ts';
import { fireProj, P, stepProjs } from './projectiles.ts';
import { SOL, uSpawn } from './units.ts';

const DT = 0.05;
const X = 30;

beforeEach(() => {
  freshGame(true);
  EV.clear();
  openGround(X, 0, 2 * FIRE_POT.r + 12);
});

/** Steps projectiles until none fly; returns the last splash position (NaN when none). */
function land(): [number, number] {
  let sx = Number.NaN;
  let sz = Number.NaN;
  for (let t = 0; t < 10 && P.n > 0; t += DT) {
    stepProjs(DT);
    for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.splash) [sx, sz] = [EV.x[i], EV.z[i]];
    EV.clear();
  }
  return [sx, sz];
}

test('a firebearer is a barracks unit with a ranged pot', () => {
  const FB = UDEF.firebearer;
  expect(BDEF.barracks.trains).toContain('firebearer');
  expect(FB.range).toBeLessThan(UDEF.ranger.range);
  expect(FB.dmg).toBeLessThan(UDEF.ranger.dmg);
  expect(FIRE_POT.shot.splash).toBe(FIRE_POT.r);
});

test('the barracks trains a firebearer', () => {
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'train', id: br.id, unit: 'firebearer' })).toBe('');
  runSim(UDEF.firebearer.bt + 0.5);
  expect(SOL.some((u) => u.alive && u.def.key === 'firebearer')).toBe(true);
});

test("a firebearer's pot burns zombies in FIRE_POT.r and lights the ground; one far off stays unlit", () => {
  const s = uSpawn('firebearer', X - 6, 0);
  const zi = dummy(X, 0);
  const far = dummy(X + 2 * FIRE_POT.r + 3, 0);
  const hp = Z.hp[zi];
  fireProj(s.x, SOLDIER.shotY, s.z, zi, s.def.dmg, s.def.atkType, FIRE_POT.shot, s.slot);
  const [sx, sz] = land();
  expect(Number.isNaN(sx)).toBe(false);
  expect(Z.hp[zi]).toBeLessThan(hp);
  expect(zStatusLeft(zi, 'burn')).toBeGreaterThan(0);
  expect(zStatusLeft(far, 'burn')).toBe(0);
  expect(gFire[cellIdx(sx, sz)]).toBeGreaterThan(0);
});

test("a ranger's arrow hurts but neither burns nor lights the ground", () => {
  const s = uSpawn('ranger', X - 6, 0);
  const zi = dummy(X, 0);
  const hp = Z.hp[zi];
  fireProj(s.x, SOLDIER.shotY, s.z, zi, s.def.dmg, s.def.atkType, SOLDIER.arrow, s.slot);
  land();
  expect(Z.hp[zi]).toBeLessThan(hp);
  expect(zStatusLeft(zi, 'burn')).toBe(0);
  expect(gFire[cellIdx(Z.x[zi], Z.z[zi])]).toBe(0);
});

test('a firebearer on an attack order lobs pots (splash of FIRE_POT.r)', () => {
  const s = uSpawn('firebearer', X - 6, 0);
  dummy(X, 0);
  command({ t: 'order', kind: 'attack', ids: [s.id], x: X, z: 0 });
  let r = 0;
  runSim(
    10,
    () => r > 0,
    () => {
      for (let i = 0; i < EV.n; i++)
        if (EV.kind[i] === E.splash) {
          r = EV.v[i];
          expect(EV.id[i]).toBe(1);
        }
    },
  );
  expect(r).toBeCloseTo(FIRE_POT.r, 5);
});
