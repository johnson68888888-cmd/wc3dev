// Frost impact timing, slow refresh and winter prerequisites.
import { expect, test } from 'vitest';
import { dmgMul } from '../data/damage.ts';
import { freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { P } from '../units/projectiles.ts';
import { slowSpeed, zStatusAdd } from '../zombies/status.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { placeBuilding } from './buildings.ts';
import { upgradeCheck } from './upgrade.ts';

test('frost splash slows only on impact and refreshes without stacking', () => {
  freshGame(true);
  openGround(0, 14, 7);
  const tower = placeBuilding('frost', 0, 9, true);
  const [a, b, c] = [0, 0.45, 4].map((dx) => zSpawn(2, dx, 15, false));
  expect(dmgMul(tower.st.atkType ?? 'normal', 'heavy')).toBe(2);
  expect(runSim(3, () => P.n > 0)).toBe(true);
  expect(Z.slow[a]).toBe(0);
  expect(runSim(2, () => Z.slow[a] > 0)).toBe(true);
  expect(Z.slow[b]).toBeGreaterThan(1.8);
  expect(Z.slow[c]).toBe(0);
  expect(slowSpeed(a)).toBeCloseTo(0.7);
  runSim(0.4);
  zStatusAdd(a, 'slow', 2, 0.7);
  expect(Z.slow[a]).toBe(2);
  expect(slowSpeed(a)).toBeCloseTo(0.7);
});

test('winter requires an altar and applies level two after twelve seconds', () => {
  freshGame(true);
  const b = placeBuilding('frost', 0, 9, true);
  expect(upgradeCheck(b)).toBeTruthy();
  placeBuilding('altar', -7, 0, true);
  expect(command({ t: 'upgrade', id: b.id })).toBe('');
  expect(upgradeCheck(b)).toBeTruthy();
  runSim(11);
  expect(b.lv).toBe(1);
  runSim(1.2);
  expect([b.lv, b.mhp, b.st.range, b.st.dmg]).toEqual([2, 850, 18, 34]);
  const i = zSpawn(2, 0, 15, false);
  expect(runSim(4, () => Z.slow[i] > 0)).toBe(true);
  expect(slowSpeed(i)).toBeCloseTo(0.6);
});
