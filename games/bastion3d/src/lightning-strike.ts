// Lightning strikes: in rain, now and then a bolt lights a random standing tree (it then burns and spreads as usual).
import { LIGHTNING } from './data/lightning.ts';
import { burnTicks, lightTree } from './fire-spread.ts';
import { G } from './game-state.ts';
import { CELL, gBlock, gFire, NN } from './grid.ts';
import { SR } from './sim-rng.ts';

/** Per step: each time the clock crosses a multiple of LIGHTNING.period (rain only), maybe strike a tree. */
export function lightningStep(dt: number): void {
  if (G.map.weather !== 'rain') return;
  if (Math.floor(G.time / LIGHTNING.period) <= Math.floor((G.time - dt) / LIGHTNING.period)) return;
  if (SR.fire() >= LIGHTNING.odds) return;
  for (let i = 0; i < LIGHTNING.tries; i++) {
    const c = Math.floor(SR.fire() * NN);
    if (gBlock[c] !== CELL.tree || gFire[c] !== 0) continue;
    lightTree(c, burnTicks());
    return;
  }
}
