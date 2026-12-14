// Territory mask: the cells within reach of finished buildings that extend it (scaled by G.rules.terrMul; 0 = full
// map).
import { eachDiscCell } from '@wc3dev/rts/sim';
import { G } from '../sim/game-state.ts';
import { HALF, LAYOUT, N, terrData } from '../world/grid.ts';
import type { Building } from './buildings.ts';

const claimTerritory = (c: number): void => {
  terrData[c] = 255;
};

/** Recomputes the territory mask from the finished buildings in `blds`. */
export function territoryUpdate(blds: readonly Building[]): void {
  const mul = G.rules.terrMul;
  if (mul <= 0) {
    terrData.fill(255);
    LAYOUT.terrVer++;
    return;
  }
  terrData.fill(0);
  for (const b of blds) {
    if (!b.alive || !b.done || !b.def.terr) continue;
    eachDiscCell(N, Math.floor(b.x + HALF), Math.floor(b.z + HALF), b.def.terr * mul + b.def.w / 2, claimTerritory);
  }
  LAYOUT.terrVer++;
}
