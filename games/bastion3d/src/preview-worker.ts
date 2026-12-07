// Lobby preview worker: lays out a map spec off the main thread (its own copy of the grid, the live game is left
// alone) and sends back the cell kinds and cliff levels.
import type { MapSpec } from './data/map.ts';
import { gBlock, gLevel, N } from './grid.ts';
import { genMap } from './map-gen.ts';

export interface PreviewAsk {
  readonly id: number;
  readonly map: MapSpec;
}
export interface PreviewMap {
  readonly id: number;
  readonly n: number;
  readonly block: Uint8Array;
  readonly level: Uint8Array;
}

self.onmessage = (e: MessageEvent<PreviewAsk>): void => {
  genMap(e.data.map);
  const out: PreviewMap = { id: e.data.id, n: N, block: gBlock, level: gLevel };
  // the next genMap allocates fresh arrays, so these can move
  self.postMessage(out, { transfer: [gBlock.buffer, gLevel.buffer] });
};
