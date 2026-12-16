// Wave foresight: the next wave's health over our sustained fire. A bare start is under-armed; enough rangers fix it.
import { expect, test } from 'vitest';
import { ARMY } from '../data/army.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { waveSize } from '../zombies/waves.ts';
import { waveHp } from '../zombies/zombie-power.ts';
import { killSeconds, ownFire, underArmed } from './forecast.ts';

test('kill time is the next wave of walkers over our damage per second; soldiers add their fire', () => {
  freshGame();
  const before = ownFire();
  const r = uSpawn('ranger', 0, 6).def;
  expect(ownFire()).toBeCloseTo(before + r.dmg / r.rate);
  const k = G.wave + 1;
  expect(killSeconds()).toBeCloseTo((waveSize(k) * ZT[ZTYPE.walker].hp * waveHp(k)) / ownFire());
});

test('a thin start is under-armed until enough rangers stand to cut the next wave down in time', () => {
  freshGame();
  G.wave = 6;
  expect(underArmed()).toBe(true);
  const need = (waveSize(7) * ZT[ZTYPE.walker].hp * waveHp(7)) / ARMY.forecast;
  while (ownFire() <= need) uSpawn('ranger', 0, 6);
  expect(killSeconds()).toBeLessThanOrEqual(ARMY.forecast);
  expect(underArmed()).toBe(false);
});
