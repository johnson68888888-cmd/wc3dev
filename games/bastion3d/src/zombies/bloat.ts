// Bloaters (ZRANK.bloat, data/bloat.ts): a dead one bursts, hurting the soldiers around it (one it kills rises as a
// walker through the usual fallen-soldier path) and, if it was burning, lighting the trees (at the weather's fire
// spread odds) and the zombies around it.
import { eachDiscCell } from '@wc3dev/rts/sim';
import { BLOAT } from '../data/bloat.ts';
import { BURN } from '../data/status.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { burnTicks, lightTree } from '../fire/fire-spread.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { SOL, uDamage } from '../units/units.ts';
import { CELL, cellIdx, gBlock, gFire, N } from '../world/grid.ts';
import { BURST } from './bloat-state.ts';
import { zStatusAdd } from './status.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

const { r: R, dmg: DMG, atk: ATK } = BLOAT;
const RR = R * R;
let ticks = 0;
let odds = 1;
function lightCell(c: number): void {
  if (gBlock[c] === CELL.tree && gFire[c] === 0 && SR.burn() < odds) lightTree(c, ticks);
}
function igniteZombie(i: number): void {
  if (Z.state[i] !== ZSTATE.dying && Z.burn[i] === 0) zStatusAdd(i, 'burn', BURN.dur);
}

/** Every living soldier within BLOAT.r of (x, z) takes the burst; `burning` also lights the trees and zombies there. */
function burst(x: number, z: number, burning: boolean, f: number): void {
  EV.emit(E.bloatBurst, x, 0, z, R, +burning);
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    const dx = s.x - x;
    const dz = s.z - z;
    if (s.alive && dx * dx + dz * dz <= RR) uDamage(s, DMG, ATK, f);
  }
  if (!burning) return;
  const c = cellIdx(x, z);
  if (c < 0) return;
  ticks = burnTicks();
  odds = WEATHER_SIM[G.map.weather].fireSpread;
  zEach(x, z, R, igniteZombie);
  eachDiscCell(N, c % N, (c / N) | 0, R, lightCell);
}

/** Bursts every bloater queued since the last call (zKill queues them). */
export function bloatStep(): void {
  for (let k = 0; k < BURST.n; k++) burst(BURST.x[k], BURST.z[k], BURST.burn[k] === 1, BURST.f[k]);
  BURST.n = 0;
}
