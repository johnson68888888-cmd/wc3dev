// Lobby preview worker: lays out a map spec off the main thread (its own copy of the grid, the live game is left
// alone) and sends back the cell kinds, cliff levels and camp spawn cell. Posts `'ready'` once its modules (the
// WebAssembly kernels use top-level await) have loaded: messages sent before that can be dropped.
import type { MapSpec } from './data/map.ts';
import { CAMP, gBlock, gLevel, HALF, N } from './grid.ts';
import { genMap } from './map-gen.ts';

export interface PreviewAsk {
  readonly id: number;
  readonly map: MapSpec;
}
/** First message, sent once the worker can take asks. */
export type PreviewReady = 'ready';
export interface PreviewMap {
  readonly id: number;
  readonly n: number;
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
    campX: CAMP.x + HALF,
    campZ: CAMP.z + HALF,
    block: gBlock,
    level: gLevel,
  };
  // the next genMap allocates fresh arrays, so these can move
  self.postMessage(out, { transfer: [gBlock.buffer, gLevel.buffer] });
};
const ready: PreviewReady = 'ready';
self.postMessage(ready);
