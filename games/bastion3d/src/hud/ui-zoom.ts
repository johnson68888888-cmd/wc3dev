// HUD zoom: on desktop windows the HUD is laid out 1080 CSS px tall and scaled to the window height, times the
// 界面缩放 pref; phone-sized windows keep the pref alone. Also picks 1× or 2× art from the real pixel density.
import { signal } from '@preact/signals';
import { UI_ZOOM } from '../data/view.ts';
import { PREFS } from '../prefs.ts';

/** Device px per HUD layout px is above UI_ZOOM.hiDpi: icons and pictures use their 2× art. */
export const hiDpi = signal(false);
let zoom = 1;

/** The HUD's zoom for a window `w` × `h` CSS px and the 界面缩放 pref `pref`. CSS px already include Windows
 *  scaling (4K at 200 % is 1920 × 1080 CSS px, zoom 1), so it is never applied twice. */
export function zoomFor(w: number, h: number, pref: number): number {
  if (w <= UI_ZOOM.phoneW) return pref;
  return Math.max(UI_ZOOM.min, h / UI_ZOOM.baseH) * pref;
}

/** Whether a HUD px covers enough device px (`dpr` × `zoom`) that 1× art would look soft. */
export const denseArt = (dpr: number, zoom: number): boolean => dpr * zoom > UI_ZOOM.hiDpi;

/** The current HUD zoom: elements placed at viewport px divide their insets by it. */
export const uiZoom = (): number => zoom;

/** Sets `--ui-scale` (zooms #hud, style/base.css) and the 2× art switch for the window as it is now. */
export function applyZoom(): void {
  zoom = zoomFor(innerWidth, innerHeight, PREFS.uiScale);
  document.documentElement.style.setProperty('--ui-scale', String(zoom));
  hiDpi.value = denseArt(devicePixelRatio, zoom);
}

let queued = false;
let watching = false;
/** Applies the zoom, then again once per frame at most while the window is resized or moved to another screen. */
export function watchZoom(): void {
  applyZoom();
  if (watching) return;
  watching = true;
  addEventListener('resize', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      applyZoom();
    });
  });
}
