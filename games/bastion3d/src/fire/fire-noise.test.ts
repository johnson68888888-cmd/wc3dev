// Fire crackle (FIRE_NOISE): a big burning patch beside a dormant camp wakes it; a map without fire does not.
import { expect, test } from 'vitest';
import { FIRE_NOISE } from '../data/fire-noise.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { freeNear, runSim } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE, zRemove } from '../zombies/zombies.ts';

const awake = (): boolean => [...Array(Z.n).keys()].some((i) => Z.camp[i] === 1 && Z.state[i] !== ZSTATE.dormant);

/** Camp 0 alone, asleep; a burning patch of radius 4 m sits at the nearest guard when `fire`. */
function watch(fire: boolean, sec: number): boolean {
  newGame(1);
  G.nextWave = 1e9;
  G.night = false;
  G.dawnAt = 1e9;
  G.map = { ...G.map, weather: 'clear' };
  for (let i = Z.n - 1; i >= 0; i--) if (Z.camp[i] !== 1) zRemove(i);
  expect(awake()).toBe(false);
  if (fire) {
    const [x, z] = freeNear(Z.x[0], Z.z[0]);
    G.hero.zones.push({ x, z, r: 4, dmg: 0, left: 1e6, next: 1e6 });
  }
  return runSim(sec, awake);
}

test('a big fire beside a dormant camp wakes it', () => {
  expect(FIRE_NOISE.loud * ZOMBIE.noiseR).toBeGreaterThan(4);
  expect(watch(true, 30)).toBe(true);
});

test('a map without fire stays asleep', () => {
  expect(watch(false, 30)).toBe(false);
});
