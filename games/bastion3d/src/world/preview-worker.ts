// Lobby preview worker: lays out a map spec off the main thread (its own copy of the grid, the live game is left
// alone) and sends back the cell kinds, cliff levels and camp spawn cell.
import type { MapSpec } from '../data/map.ts';
import { frontArt } from './front-art.ts';
import { CAMP, gBlock, gLevel, HALF, N } from './grid.ts';
import { genMap } from './map-gen.ts';

export interface PreviewAsk {
  readonly id: number;
  readonly map: MapSpec;
  readonly small?: boolean;
}
export interface PreviewMap {
  readonly id: number;
  readonly n: number;
  readonly art?: ImageData;
  readonly campX: number;
  readonly campZ: number;
  readonly block: Uint8Array;
  readonly level: Uint8Array;
}

self.onmessage = (e: MessageEvent<PreviewAsk>): void => {
  genMap(e.data.map);
  const out: PreviewMap = {
    id: e.data.id,
    n: N,
    art: frontArt(e.data.map, !!e.data.small),
    campX: CAMP.x + HALF,
    campZ: CAMP.z + HALF,
    block: gBlock,
    level: gLevel,
  };
  // the next genMap allocates fresh arrays, so these can move
  self.postMessage(out, { transfer: [gBlock.buffer, gLevel.buffer, ...(out.art ? [out.art.data.buffer] : [])] });
};
