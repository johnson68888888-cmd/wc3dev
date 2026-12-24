// The heaviest hour of a match for the benchmarks: five calamities at three scales storm a grown city with sixty men in
// it, three thousand of the horde round it. Nobody dies, so every window costs the same.
import { rng, TAU } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import { kindred } from '../calamity/war-mind.ts';
import { ZTYPE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { grownArmy, grownCity } from './calamity-trial-fixture.ts';
import { hasten, openGame, pass } from './seal-fixture.ts';
import { siegeStep } from './siege-fixture.ts';

const CROWD = 3000;
/** `five`: on their way into the city, or not there at all. */
export function calamitySiege(five = true): void {
  openGame();
  grownCity();
  grownArmy(CAMP.x, CAMP.z + 8, CAMP.x, CAMP.z + 40);
  if (five) {
    for (const c of G.unsealed.cradles) hasten(c, 7);
    if (!pass(240, () => G.unsealed.storms > 0)) throw Error('no assault');
  } else for (const c of G.unsealed.cradles) c.until = 1e9;
  const r = rng(11);
  for (let k = 0; k < CROWD; k++) {
    const [a, d] = [r() * TAU, 26 + r() * 35];
    zSpawn(k % 10 ? ZTYPE.walker : ZTYPE.runner, CAMP.x + Math.cos(a) * d, CAMP.z + Math.sin(a) * d, true, 1);
  }
}
/** Whoever fights is unhurt again. */
function keep(): void {
  for (const b of BLD) if (b.alive) b.hp = b.mhp;
  for (const s of SOL) if (s.alive) s.hp = s.def.hp;
  for (const m of kindred()) m.hp = m.full;
}
export function calamityStep(): void {
  keep();
  siegeStep();
}
