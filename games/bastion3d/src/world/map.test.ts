// Map choice: every size and seed gives a playable map (clear camp, forest border, spawn sides, sleeping groups);
// the same spec gives the same map; biome and weather leave the game alone; a save brings its map back.
import { expect, test } from 'vitest';
import { DORMANT } from '../data/game.ts';
import { BASE_SIZE, DEFAULT_MAP, FOREST, MAP_SIZES, type MapSize, type MapSpec } from '../data/map.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { dormantGroups } from '../zombies/waves.ts';
import { Z } from '../zombies/zombies.ts';
import { blockedAt, HALF, MAP, N, trees } from './grid.ts';

const SIZES = Object.keys(MAP_SIZES) as MapSize[];
const steps = (n: number): void => {
  for (let i = 0; i < n; i++) simStep(1 / SIM_HZ);
  EV.clear();
};
const layout = (): string => trees.map((t) => t.c).join(',');

test.each(SIZES)('a %s map: grid size, clear camp, forest border, waves from all four sides', (size) => {
  newGame(1, 3, { ...DEFAULT_MAP, seed: 11, size });
  expect(N).toBe(MAP_SIZES[size]);
  expect(trees.some((t) => Math.hypot(t.x, t.z) < FOREST.clearR - 1)).toBe(false);
  for (let x = -HALF; x < HALF; x += 5) expect(blockedAt(x + 0.5, HALF - 0.5)).toBe(true);
  expect(Z.n).toBeGreaterThan(0);
  command({ t: 'callWave' });
  steps(2);
  expect(G.wave).toBe(1);
  for (const side of G.sideCells) expect(side.length).toBeGreaterThan(0);
});

test('sleeping groups scale with the ring between the camp and the map edge', () => {
  expect(dormantGroups(BASE_SIZE / 2)).toBe(DORMANT.groups);
  const [small, large] = [MAP_SIZES.small, MAP_SIZES.large].map((n) => dormantGroups(n / 2));
  expect(small).toBeLessThan(DORMANT.groups);
  expect(large).toBeGreaterThan(DORMANT.groups);
});

test('the same seed grows the same forest, another seed another one', () => {
  const at = (m: MapSpec): string => {
    newGame(1, 1, m);
    return layout();
  };
  const a = at({ ...DEFAULT_MAP, seed: 5, size: 'small' });
  const b = at({ ...DEFAULT_MAP, seed: 6, size: 'small' });
  expect(at({ ...DEFAULT_MAP, seed: 5, size: 'small' })).toBe(a);
  expect(b).not.toBe(a);
});

test('biome and weather change the look only: same forest, same game', () => {
  const run = (m: MapSpec): string => {
    newGame(1, 2, m);
    steps(40);
    G.wet = G.snow = 0; // snow wets the ground and piles up by design (wetness.ts)
    return `${layout()}|${stateHash()}`;
  };
  const plain = run({ ...DEFAULT_MAP, seed: 8, size: 'small' });
  expect(run({ ...DEFAULT_MAP, seed: 8, size: 'small', biome: 'snow', weather: 'snow' })).toBe(plain);
});

test('loading a save puts its map back on the grid', () => {
  const map: MapSpec = {
    seed: 77,
    size: 'large',
    spawn: 'random',
    trees: 'dense',
    water: 'sea',
    relief: 'highland',
    biome: 'snow',
    weather: 'rain',
    fog: 'on',
  };
  newGame(1, 4, map);
  steps(40);
  const s = saveGame();
  const hash = stateHash();
  const forest = layout();
  newGame(1, 4, { ...DEFAULT_MAP, seed: 1, size: 'small' });
  loadGame(s);
  expect(MAP).toEqual(map);
  expect(N).toBe(MAP_SIZES.large);
  expect(layout()).toBe(forest);
  expect(stateHash()).toBe(hash);
});
