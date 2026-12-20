// Shared, derived one-hop routes to soldiers behind terrain. No per-zombie path objects or saved state.
import { pathHop } from '../world/flow.ts';
import { CELL, gBlock, LAYOUT, N } from '../world/grid.ts';

const SLOTS = 4096;
const versions = new Int32Array(SLOTS).fill(-1);
const starts = new Int32Array(SLOTS);
const goals = new Int32Array(SLOTS);
const hops = new Int32Array(SLOTS);
const DIRECT = -1;

/** Walk the centre line in grid coordinates, including both neighbours at a diagonal corner.
 * Leave destructible structures to the normal siege/contact code. */
function obstruction(from: number, to: number): number {
  const dx = (to % N) - (from % N);
  const dz = Math.floor(to / N) - Math.floor(from / N);
  const sx = Math.sign(dx);
  const sz = Math.sign(dz) * N;
  const ax = Math.abs(dx);
  const az = Math.abs(dz);
  let x = az;
  let z = ax;
  let c = from;
  while (c !== to) {
    if (x === z) {
      if (gBlock[c + sx]) return gBlock[c + sx];
      if (gBlock[c + sz]) return gBlock[c + sz];
    }
    const crossX = x <= z;
    if (z <= x) {
      c += sz;
      z += 2 * ax;
    }
    if (crossX) {
      c += sx;
      x += 2 * az;
    }
    if (gBlock[c]) return gBlock[c];
  }
  return CELL.free;
}

/** A direct-mapped cache shared by the horde. Recheck both endpoints on every hit, including after a row swap. */
export function chaseHop(from: number, to: number): number {
  if (from < 0 || to < 0 || from === to) return DIRECT;
  const slot = (Math.imul(from, 2654435761) ^ Math.imul(to, 2246822519)) >>> 20;
  if (versions[slot] !== LAYOUT.ver || starts[slot] !== from || goals[slot] !== to) {
    const b = obstruction(from, to);
    hops[slot] = b === CELL.free || b === CELL.building ? DIRECT : pathHop(from, to);
    starts[slot] = from;
    goals[slot] = to;
    versions[slot] = LAYOUT.ver;
  }
  return hops[slot];
}
