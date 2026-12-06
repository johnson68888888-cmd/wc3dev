// Benchmark scenario: the DESIGN.md scale target, 3000 active zombies closing in on a walled, defended camp.

import { rng, TAU } from '@wc3dev/core';
import { placeBuilding } from './buildings.ts';
import { ZTYPE } from './data/zombies.ts';
import { EV } from './events.ts';
import { computeFlow } from './flow.ts';
import { G } from './game-state.ts';
import { HALF } from './grid.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { freshGame, wallRing } from './test-fixtures.ts';
import { zSpawn } from './zombies.ts';

const SIEGE_ZOMBIES = 3000;

/** Fresh siege: towers and a ballista inside a palisade ring, SIEGE_ZOMBIES zombies on a ring 25-60 m out. */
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
    zSpawn(
      k % 10 === 0 ? ZTYPE.runner : k % 25 === 0 ? ZTYPE.fat : ZTYPE.walker,
      Math.cos(a) * d,
      Math.sin(a) * d,
      true,
      1,
    );
  }
  G.gold = 0;
}

/** One sim step with events drained, as the game loop does. */
export function siegeStep(): void {
  simStep(1 / SIM_HZ);
  EV.clear();
}
