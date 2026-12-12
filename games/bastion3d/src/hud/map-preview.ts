// Lobby & loading-screen map preview: caches worker-rendered terrain previews and paints them with the camp beacon.
import type { MapSpec } from '../data/map.ts';
import { LOBBY } from '../data/view.ts';
import type { PreviewAsk, PreviewMap, PreviewReady } from '../preview-worker.ts';
import PreviewWorker from '../preview-worker.ts?worker&inline';
import { terrainImage } from '../terrain-image.ts';

export interface CachedPreview {
  key: string;
  img: ImageData;
  cx: number;
  cz: number;
}

let worker: Worker | null = null;
let ready = false;
let pending: PreviewAsk | null = null;
let asked = 0;
let cached: CachedPreview | null = null;

/** Returns the cached preview image if it matches `map`, else null. */
export function getCachedPreview(map: MapSpec): CachedPreview | null {
  return cached && cached.key === JSON.stringify(map) ? cached : null;
}

/** Paints `img` and the glowing camp beacon onto `cv` and stamps `data-n` with its grid size. */
export function paintMapPreview(cv: HTMLCanvasElement | null, img: ImageData, campX: number, campZ: number): void {
  if (!cv) return;
  cv.width = cv.height = img.width;
  const c = cv.getContext('2d') as CanvasRenderingContext2D;
  c.putImageData(img, 0, 0);
  if (campX >= 0 && campZ >= 0) {
    const r = Math.max(3, LOBBY.campDot * img.width);
    const cs = getComputedStyle(cv);
    c.strokeStyle = 'rgba(0,0,0,0.85)';
    c.lineWidth = Math.max(2, img.width * 0.012);
    c.strokeRect(campX - r - 1, campZ - r - 1, (r + 1) * 2, (r + 1) * 2);
    c.fillStyle = cs.getPropertyValue('--ember');
    c.fillRect(campX - r, campZ - r, r * 2, r * 2);
  }
  cv.dataset.n = String(img.width);
}

/** Lays `map` out in the worker, caches it, then calls `draw` with its picture and camp cell (latest ask wins). */
export function previewMap(map: MapSpec, draw: (img: ImageData, campX: number, campZ: number) => void): void {
  const key = JSON.stringify(map);
  if (cached && cached.key === key) {
    draw(cached.img, cached.cx, cached.cz);
    return;
  }
  worker ??= new PreviewWorker();
  const w = worker;
  const id = ++asked;
  w.onmessage = (e: MessageEvent<PreviewMap | PreviewReady>) => {
    const p = e.data;
    if (p === 'ready') {
      ready = true;
      if (pending) w.postMessage(pending);
      pending = null;
      return;
    }
    if (p.id !== asked) return;
    const img = terrainImage(p.block, p.level, p.n, map.biome === 'snow');
    cached = { key, img, cx: p.campX, cz: p.campZ };
    draw(img, p.campX, p.campZ);
  };
  const ask: PreviewAsk = { id, map };
  if (ready) w.postMessage(ask);
  else pending = ask;
}
