// Bloaters (ZRANK.bloat, data/bloat.ts): a dead one bursts, hurting the soldiers around it (one it kills rises as a
// walker through the usual fallen-soldier path) and, if it was burning, lighting the trees around it.
import { eachDiscCell } from '@wc3dev/rts/sim';
import { BURST } from './bloat-state.ts';
import { BLOAT } from './data/bloat.ts';
import { E, EV } from './events.ts';
import { burnTicks, lightTree } from './fire-spread.ts';
import { CELL, cellIdx, gBlock, gFire, N } from './grid.ts';
import { SOL, uDamage } from './units.ts';

const { r: R, dmg: DMG, atk: ATK } = BLOAT;
const RR = R * R;
let ticks = 0;
function lightCell(c: number): void {
  if (gBlock[c] === CELL.tree && gFire[c] === 0) lightTree(c, ticks);
}

/** Every living soldier within BLOAT.r of (x, z) takes the burst; `burning` also lights the trees there. */
function burst(x: number, z: number, burning: boolean): void {
  EV.emit(E.bloatBurst, x, 0, z, R, +burning);
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    const dx = s.x - x;
    const dz = s.z - z;
    if (s.alive && dx * dx + dz * dz <= RR) uDamage(s, DMG, ATK);
  }
  if (!burning) return;
  const c = cellIdx(x, z);
  if (c < 0) return;
  ticks = burnTicks();
  eachDiscCell(N, c % N, (c / N) | 0, R, lightCell);
}

/** Bursts every bloater queued since the last call (zKill queues them). */
export function bloatStep(): void {
  for (let k = 0; k < BURST.n; k++) burst(BURST.x[k], BURST.z[k], BURST.burn[k] === 1);
  BURST.n = 0;
}
