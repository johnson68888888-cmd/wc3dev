// Measure terrain under the posed wings and tail separately, with a smooth approach to each obstacle.
import { WYRM_FLIGHT as F } from '../data/summon-fx.ts';
import { SOUL_LOOK, SUMMON_GROWTH } from '../data/summon-growth.ts';
import { CELL, gBlock, gHeight, HALF, N } from '../world/grid.ts';

const full = 1 + SUMMON_GROWTH.souls.max * SOUL_LOOK.size;
const look = Math.hypot(F.tailZ + F.pad + F.blend, F.tailX + F.pad + F.blend);

function rise(gap: number, height: number): number {
  if (gap >= F.blend + F.pad || height <= 0) return 0;
  const t = Math.max(0, (gap - F.pad) / F.blend);
  return height * (1 - t * t * (3 - 2 * t));
}

/** Minimum pivot height before the wingbeat bob. A tree beside the tip of the tail is clear of both wings. */
export function flightFloor(
  x: number,
  z: number,
  ground: number,
  yaw: number,
  bank: number,
  growth: number,
  crown: (cell: number) => number,
): number {
  const scale = growth / full;
  const lift = (F.body + F.rollLift * Math.abs(bank)) * scale;
  const tailGap = lift - F.tailLift * scale;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const cx = x + HALF - 0.5;
  const cz = z + HALF - 0.5;
  const left = Math.max(0, Math.ceil(cx - look));
  const right = Math.min(N - 1, Math.floor(cx + look));
  let extra = 0;
  const bottom = Math.min(N - 1, Math.floor(cz + look));
  for (let j = Math.max(0, Math.ceil(cz - look)); j <= bottom; j++) {
    const dz = j - cz;
    for (let i = left; i <= right; i++) {
      const c = j * N + i;
      if (gHeight[c] <= ground + extra && gBlock[c] !== CELL.tree) continue;
      const dx = i - cx;
      const side = Math.abs(dx * cos - dz * sin);
      const forward = dx * sin + dz * cos;
      const wing = Math.max(side - F.wingX * scale, Math.abs(forward - F.shoulder * scale) - F.wingZ * scale);
      const tail = Math.max(side - F.tailX * scale, -forward - F.tailZ * scale, forward);
      if (Math.min(wing, tail) >= F.pad + F.blend) continue;
      const height = gHeight[c] - ground + (gBlock[c] === CELL.tree ? crown(c) : 0);
      extra = Math.max(extra, rise(wing, height), rise(tail, height - tailGap));
    }
  }
  return ground + lift + F.margin + extra;
}
