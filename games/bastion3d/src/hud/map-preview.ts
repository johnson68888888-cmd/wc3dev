// Lobby map preview: asks the preview worker for a spec's layout (the latest ask wins) and paints it.
import type { MapSpec } from '../data/map.ts';
import type { PreviewAsk, PreviewMap } from '../preview-worker.ts';
import PreviewWorker from '../preview-worker.ts?worker&inline';
import { terrainImage } from '../terrain-image.ts';

let worker: Worker | null = null;
let asked = 0;

/** Lays `map` out in the worker, then calls `draw` with its picture and camp cell, unless another map was asked for. */
export function previewMap(map: MapSpec, draw: (img: ImageData, campX: number, campZ: number) => void): void {
  worker ??= new PreviewWorker();
  const id = ++asked;
  worker.onmessage = (e: MessageEvent<PreviewMap>) => {
    const p = e.data;
    if (p.id === asked) draw(terrainImage(p.block, p.level, p.n, map.biome === 'snow'), p.campX, p.campZ);
  };
  const ask: PreviewAsk = { id, map };
  worker.postMessage(ask);
}
