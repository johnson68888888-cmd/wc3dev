// Long deputy tests share an exact step limit and drain presentation events.
import { EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';

export function until(step: number): void {
  while (!G.over && G.step < step) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
}
