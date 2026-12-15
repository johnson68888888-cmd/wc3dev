// Territory mask: the cells within reach of finished buildings that extend it (scaled by G.rules.terrMul; 0 = full
// map), one bit per faction whose row claims a ring (terr: 'ring'); spreading ground's bits are rot.ts's.
import { eachDiscCell } from '@wc3dev/rts/sim';
import { FACTIONS } from '../data/factions.ts';
import { TERR_RING, terrBit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { HALF, LAYOUT, N, terrData } from '../world/grid.ts';
import type { Building } from './buildings.ts';

let claimBit = 0;
const claimTerritory = (c: number): void => {
  terrData[c] |= claimBit;
};

/** Recomputes the territory mask from the finished buildings in `blds`. */
export function territoryUpdate(blds: readonly Building[]): void {
  const mul = G.rules.terrMul;
  for (let c = 0; c < terrData.length; c++) terrData[c] = mul <= 0 ? terrData[c] | TERR_RING : terrData[c] & ~TERR_RING;
  if (mul <= 0) {
    LAYOUT.terrVer++;
    return;
  }
  for (const b of blds) {
    if (!b.alive || !b.done || !b.def.terr || FACTIONS[b.f].terr !== 'ring') continue;
    claimBit = terrBit(b.f);
    eachDiscCell(N, Math.floor(b.x + HALF), Math.floor(b.z + HALF), b.def.terr * mul + b.def.w / 2, claimTerritory);
  }
  LAYOUT.terrVer++;
}
