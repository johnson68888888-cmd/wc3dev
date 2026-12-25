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
  LAYOUT.terrVer++;
  // four cells at a time: every finished building clears the whole map's rings
  const words = new Int32Array(terrData.buffer, terrData.byteOffset, terrData.length >> 2);
  const ring = TERR_RING * 0x01010101;
  if (mul <= 0) {
    for (let w = 0; w < words.length; w++) words[w] |= ring;
    return;
  }
  for (let w = 0; w < words.length; w++) words[w] &= ~ring;
  for (const b of blds) {
    if (!b.alive || !b.done || !b.st.terr || FACTIONS[b.f].terr !== 'ring') continue;
    claimBit = terrBit(b.f);
    eachDiscCell(N, Math.floor(b.x + HALF), Math.floor(b.z + HALF), b.st.terr * mul + b.def.w / 2, claimTerritory);
  }
}
