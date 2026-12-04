// Benchmark scenario: the DESIGN.md scale target, 3000 active zombies closing in on a walled, defended camp.
import { placeBuilding } from './buildings.ts';
import { computeFlow } from './flow.ts';
import { G } from './game.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { EV } from './events.ts';
import { freshGame, wallRing } from './test-fixtures.ts';
import { HALF } from './grid.ts';
import { type ZType, zSpawn } from './zombies.ts';
import { rng, TAU } from '@wc3dev/core';

export const SIEGE_ZOMBIES = 3000;

/** Fresh siege: towers and a mortar inside a palisade ring, SIEGE_ZOMBIES zombies on a ring 25-60 m out. */
export function siege(): void {
  freshGame();
  for (const [x, z] of [
    [6, 6],
    [-6, 6],
    [6, -6],
    [-6, -6],
  ])
    placeBuilding('tower', x, z, true);
  placeBuilding('ballista', 0, -9, true);
  wallRing('wall', HALF - 14, HALF - 14, HALF + 13, HALF + 13);
  computeFlow();
  const r = rng(11);
  for (let k = 0; k < SIEGE_ZOMBIES; k++) {
    const a = r() * TAU;
    const d = 25 + r() * 35;
    zSpawn((k % 10 === 0 ? 1 : k % 25 === 0 ? 2 : 0) as ZType, Math.cos(a) * d, Math.sin(a) * d, true, 1);
  }
  G.gold = 0;
}

/** One 60 Hz step with events drained, as the game loop does. */
export function siegeStep(): void {
  simStep(1 / SIM_HZ);
  EV.clear();
}
