// Territory mask: the cells within reach of finished buildings that extend it. Sim only.
import { eachDiscCell } from '@wc3dev/rts/sim';
import type { Building } from './buildings.ts';
import { HALF, LAYOUT, N, terrData } from './grid.ts';

const claimTerritory = (c: number): void => {
  terrData[c] = 255;
};

/** Recomputes the territory mask from the finished buildings in `blds`. */
export function territoryUpdate(blds: readonly Building[]): void {
  terrData.fill(0);
  for (const b of blds) {
    if (!b.alive || !b.done || !b.def.terr) continue;
    eachDiscCell(N, Math.floor(b.x + HALF), Math.floor(b.z + HALF), b.def.terr + b.def.w / 2, claimTerritory);
  }
  LAYOUT.terrVer++;
}
