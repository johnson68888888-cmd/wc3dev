// Construction noise: at night each 10 % of build progress knocks (BUILD_NOISE) and wakes nearby dormant camps; days are silent.
import { hypot } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { constructStep, placeBuilding } from './buildings.ts';
import { BUILD_NOISE, NOISE_CARRY } from './data/noise-carry.ts';
import { ZOMBIE } from './data/zombies.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { runSim } from './test-fixtures.ts';
import { Z, ZSTATE, zRemove } from './zombies.ts';

const rows = (): number[] => [...Array(Z.n).keys()];
const awake = (): boolean => rows().some((i) => Z.state[i] !== ZSTATE.dormant);

/** Builds a site `dist` m west of camp 0's nearest guard, then advances it past one progress step. */
function knock(night: boolean, dist: number): boolean {
  newGame(1);
  G.nextWave = 1e9;
  G.night = night;
  G.dawnAt = 1e9;
  for (let i = Z.n - 1; i >= 0; i--) if (Z.camp[i] !== 1) zRemove(i);
  const z = Z.z[0];
  let x = Math.min(...rows().map((i) => Z.x[i])) - dist;
  for (let k = 0; k < 3; k++) x -= dist - Math.min(...rows().map((i) => hypot(Z.x[i] - x, Z.z[i] - z)));
  const b = placeBuilding('wall', 0, 0);
  b.x = x;
  b.z = z;
  constructStep(b, (b.def.bt / BUILD_NOISE.steps) * 1.01);
  return runSim(3, awake);
}

const nightR = ZOMBIE.noiseR * BUILD_NOISE.loud * NOISE_CARRY.night;

test('a night construction knock wakes a camp in range; a farther site does not', () => {
  expect(knock(true, nightR - 0.5)).toBe(true);
  expect(knock(true, nightR + 2)).toBe(false);
});

test('a daytime construction site is silent', () => {
  expect(knock(false, nightR / NOISE_CARRY.night - 0.5)).toBe(false);
});
