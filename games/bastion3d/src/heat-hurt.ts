// Radiant heat: on each fire tick a soldier in or beside (8 neighbours) a burning tree or building cell takes
// HEAT_HURT.dps × FIRE.tick. The hero's flare patches and embers never count. Stateless.
import { FIRE } from './data/fire.ts';
import { HEAT_HURT } from './data/heat-hurt.ts';
import { crossesFireTick } from './fire-spread.ts';
import { G } from './game-state.ts';
import { CELL, cellIdx, gBlock, gFire, HALF, N } from './grid.ts';
import { SOL, uDamage } from './units.ts';

const { tree: TREE, building: BUILDING } = CELL;
const HIT = HEAT_HURT.dps * FIRE.tick;

/** Whether cell c's centre lies in a flare patch or ember patch that is still burning. */
function inPatch(c: number): boolean {
  const x = (c % N) - HALF + 0.5;
  const z = Math.floor(c / N) - HALF + 0.5;
  const h = G.hero;
  for (let k = 0; k < h.zones.length; k++) {
    const p = h.zones[k];
    if (p.left > 0 && (x - p.x) ** 2 + (z - p.z) ** 2 <= p.r * p.r) return true;
  }
  for (let k = 0; k < h.embers.length; k++) {
    const p = h.embers[k];
    if (p.left > 0 && (x - p.x) ** 2 + (z - p.z) ** 2 <= p.r * p.r) return true;
  }
  return false;
}

function heatAt(nc: number): boolean {
  const b = gBlock[nc];
  return gFire[nc] > 0 && (b === TREE || b === BUILDING) && !inPatch(nc);
}

/** Whether a burning tree / building cell lies in the 3x3 cells around cell c. */
function heated(c: number): boolean {
  const cx = c % N;
  const cz = (c - cx) / N;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx >= 0 && nz >= 0 && nx < N && nz < N && heatAt(nz * N + nx)) return true;
    }
  }
  return false;
}

/** Per step: on a fire tick, hurts every alive soldier next to burning trees / buildings. */
export function heatHurtStep(dt: number): void {
  if (!crossesFireTick(dt)) return;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive) continue;
    const c = cellIdx(s.x, s.z);
    if (c >= 0 && heated(c)) uDamage(s, HIT, HEAT_HURT.atk);
  }
}
