// Lobby & loading-screen map preview: caches worker-rendered terrain previews and paints them with the camp beacon.
import type { MapSpec } from '../data/map.ts';
import { LOBBY } from '../data/view.ts';
import type { PreviewAsk, PreviewMap } from '../world/preview-worker.ts';
import PreviewWorker from '../world/preview-worker.ts?worker&inline';
import { terrainImage } from '../world/terrain-image.ts';

export interface CachedPreview {
  key: string;
  img: ImageData;
  cx: number;
  cz: number;
}

let worker: Worker | null = null;
let asked = 0;
let cached: CachedPreview | null = null;

/** Weather and fog only wash over the picture (FrontPins), so changing them keeps it. */
const keyOf = (m: MapSpec): string => JSON.stringify({ ...m, weather: 'clear', fog: 'on' } satisfies MapSpec);

/** Returns the cached preview image if it matches `map`, else null. */
export function getCachedPreview(map: MapSpec): CachedPreview | null {
  return cached && cached.key === keyOf(map) ? cached : null;
}

/** Paints `img` and the glowing camp beacon onto `cv` and stamps `data-n` with its grid size. */
export function paintMapPreview(
  cv: HTMLCanvasElement | null,
  img: ImageData,
  campX: number,
  campZ: number,
  n: number,
): void {
  if (!cv) return;
  cv.width = cv.height = img.width;
  // kept in main memory: a canvas on the GPU makes the page wait for it while the game loads (160 ms)
  const c = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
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
  cv.dataset.n = String(n);
}

/** Lays `map` out in the worker, caches it, then calls `draw` with its picture and camp cell (latest ask wins). */
export function previewMap(map: MapSpec, draw: (img: ImageData, campX: number, campZ: number) => void): void {
  const key = keyOf(map);
  if (cached && cached.key === key) {
    draw(cached.img, cached.cx, cached.cz);
    return;
  }
  if (worker && !cached) worker.terminate();
  if (!cached || !worker) worker = new PreviewWorker();
  cached = null;
  const id = ++asked;
  worker.onmessage = (e: MessageEvent<PreviewMap>) => {
    const p = e.data;
    if (p.id !== asked) return;
    const img = p.art ?? terrainImage(p.block, p.level, p.n, map, p.campX, p.campZ);
    const scale = img.width / p.n;
    cached = { key, img, cx: p.campX * scale, cz: p.campZ * scale };
    draw(img, cached.cx, cached.cz);
  };
  const ask: PreviewAsk = { id, map };
  worker.postMessage(ask);
}
