// Flight envelope of the animated wyrm, including the low wing on a bank, long tail and soul growth.
import { CELL, gBlock, gHeight, HALF, N } from '../world/grid.ts';

// At full growth the lowest vertex is 5.9 m below the pivot during a turn. Include bob and clearance.
// The outer 9 m ease the climb before the trees reach the 14 m swept radius.
const LIFT = 6.6;
const SWEEP = 14;
const BLEND = 9;
const LOOK = SWEEP + BLEND;

export function flightFloor(x: number, z: number, ground: number, treeTop: number): number {
  const cx = x + HALF - 0.5;
  const cz = z + HALF - 0.5;
  const left = Math.max(0, Math.ceil(cx - LOOK));
  const right = Math.min(N - 1, Math.floor(cx + LOOK));
  let floor = ground;
  for (let j = Math.max(0, Math.ceil(cz - LOOK)); j < N && j <= cz + LOOK; j++) {
    const dz2 = (j - cz) ** 2;
    for (let i = left; i <= right; i++) {
      const c = j * N + i;
      const top = gHeight[c] + (gBlock[c] === CELL.tree ? treeTop : 0);
      if (top <= floor) continue;
      const d = Math.sqrt((i - cx) ** 2 + dz2);
      if (d >= LOOK) continue;
      const t = Math.min(1, (LOOK - d) / BLEND);
      floor = Math.max(floor, ground + (top - ground) * t * t * (3 - 2 * t));
    }
  }
  return floor + LIFT;
}
