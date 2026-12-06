// Benchmark scenario: a round in play with the player walking between corners, for sim.bench.ts and alloc:sim.
import { GAME } from './data/game.ts';
import { createSim, type Sim } from './sim.ts';

let sim: Sim = createSim(1);
let steps = 0;
let walks = 0;

/** A fresh sim with a round started. */
export function benchSetup(): void {
  sim = createSim(1);
  sim.cmds.push({ t: 'start' });
  sim.steps(1);
  steps = 0;
  walks = 0;
}

/** One step; a new walk target every second, a new round when one ends. */
export function benchStep(): void {
  if (sim.world.phase !== 'play') sim.cmds.push({ t: 'start' });
  else if (steps++ % GAME.hz === 0) {
    walks++;
    sim.cmds.push({ t: 'move', x: walks & 1 ? GAME.arena : -GAME.arena, z: walks & 2 ? 5 : -5 });
  }
  sim.steps(1);
}
