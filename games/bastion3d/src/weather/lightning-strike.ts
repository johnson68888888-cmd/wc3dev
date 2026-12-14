// Lightning strikes: in rain, now and then a bolt hits the highest of a few sampled trees, or a tower / ballista (it
// then burns and spreads as usual).
import { crossed } from '@wc3dev/core';
import { BLD, type Building } from '../buildings/buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { LIGHTNING, LIGHTNING_RODS } from '../data/lightning.ts';
import { burnTicks, lightTree } from '../fire/fire-spread.ts';
import { WX } from '../scenario/scn-state.ts';
import { E, EV } from '../sim/events.ts';
import { DEV, G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { CELL, cellX, cellZ, gBlock, gFire, N, NN } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { noiseAt } from '../zombies/noise.ts';

const isRod = (b: Building): boolean => LIGHTNING_RODS.some((k) => BDEF[k] === b.def);

/** The highest (ground + building height) finished rod building, or null. */
function tallestRod(): Building | null {
  let best: Building | null = null;
  let top = Number.NEGATIVE_INFINITY;
  for (const b of BLD) {
    if (!b.alive || !b.done || !isRod(b)) continue;
    const y = groundY(b.x, b.z) + b.def.h;
    if (y > top) {
      top = y;
      best = b;
    }
  }
  return best;
}

/** Lights the standing trees in the ring of cells around b's footprint. */
function lightRing(b: Building): void {
  const w = b.def.w;
  const x0 = (b.cells[0] % N) - 1;
  const z0 = Math.floor(b.cells[0] / N) - 1;
  const ticks = burnTicks();
  for (let k = 0; k < (w + 2) * (w + 2); k++) {
    const dx = k % (w + 2);
    const dz = Math.floor(k / (w + 2));
    if (dx > 0 && dx <= w && dz > 0 && dz <= w) continue;
    const x = x0 + dx;
    const z = z0 + dz;
    if (x < 0 || z < 0 || x >= N || z >= N) continue;
    const c = z * N + x;
    if (gBlock[c] === CELL.tree && gFire[c] === 0) lightTree(c, ticks);
  }
}

function strikeRod(b: Building): void {
  const dmg = Math.min(b.hp - b.mhp * BLD_RULES.ignite, LIGHTNING.rodDmg);
  if (dmg > 0 && !DEV.god) {
    b.hp -= dmg;
    b.hitT = G.time;
    EV.emit(E.bldHit, b.x, 0, b.z, dmg, b.id);
  }
  EV.emit(E.lightning, b.x, 0, b.z);
  noiseAt(b.x, b.z, LIGHTNING.loud);
  lightRing(b);
}

/** Lights the highest standing unlit tree among `tries` random cells. */
function strikeTree(): void {
  let best = -1;
  let top = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < LIGHTNING.tries; i++) {
    const c = Math.floor(SR.fire() * NN);
    if (gBlock[c] !== CELL.tree || gFire[c] !== 0) continue;
    const y = groundY(cellX(c), cellZ(c));
    if (y > top) {
      top = y;
      best = c;
    }
  }
  if (best < 0) return;
  EV.emit(E.lightning, cellX(best), 0, cellZ(best));
  noiseAt(cellX(best), cellZ(best), LIGHTNING.loud);
  lightTree(best, burnTicks());
}

/** Per step: each time the clock crosses a multiple of LIGHTNING.period (rain, or a map's storm), maybe strike a
 *  rod or a tree. */
export function lightningStep(dt: number): void {
  if (G.map.weather !== 'rain' && G.scn.wx !== WX.storm) return;
  if (!crossed(G.time, dt, LIGHTNING.period)) return;
  if (SR.fire() >= LIGHTNING.odds) return;
  const rod = tallestRod();
  if (rod && SR.fire() < LIGHTNING.rodOdds) strikeRod(rod);
  else strikeTree();
}
